import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

function makeErr(statusCode: number, code: string, message: string) {
  return Object.assign(new Error(message), { statusCode, code });
}

export class SuppliersService {
  async listSuppliers(query: { page?: number; pageSize?: number; search?: string; status?: string }) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 25));
    const where: Prisma.SupplierWhereInput = {};
    if (query.status) where.status = query.status;
    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { supplierCode: { contains: s, mode: 'insensitive' } },
        { name: { contains: s, mode: 'insensitive' } },
        { contactName: { contains: s, mode: 'insensitive' } },
        { categoriesSupplied: { contains: s, mode: 'insensitive' } },
      ];
    }
    const [items, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        orderBy: { supplierCode: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          _count: { select: { pos: true, materials: true, invoices: true } },
        },
      }),
      prisma.supplier.count({ where }),
    ]);

    return {
      items: items.map((s) => ({
        ...s,
        poCount: s._count.pos,
        materialCount: s._count.materials,
        invoiceCount: s._count.invoices,
      })),
      total,
      page,
      pageSize,
    };
  }

  async getSupplier(id: string, includePricing: boolean) {
    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: {
        materials: {
          include: { material: { select: { id: true, materialCode: true, name: true, category: true, uom: true } } },
        },
        pos: {
          orderBy: { orderDate: 'desc' },
          take: 20,
          include: { items: true },
        },
        invoices: {
          orderBy: { invoiceDate: 'desc' },
          take: 20,
          include: { payments: true },
        },
      },
    });
    if (!supplier) throw makeErr(404, 'SUPPLIER_NOT_FOUND', 'Supplier not found.');

    let totalAccepted = 0;
    let totalRejected = 0;
    for (const po of supplier.pos) {
      for (const it of po.items) {
        totalAccepted += Number(it.acceptedQuantity);
        totalRejected += Number(it.rejectedQuantity);
      }
    }
    const inspectedTotal = totalAccepted + totalRejected;
    const acceptanceRate = inspectedTotal > 0 ? Math.round((totalAccepted / inspectedTotal) * 10000) / 100 : null;

    const totalInvoicedPaise = supplier.invoices.reduce((s, inv) => s + Number(inv.totalAmountPaise), 0);
    const totalPaidPaise = supplier.invoices.reduce((s, inv) => s + Number(inv.paidAmountPaise), 0);
    const mismatchCount = supplier.invoices.filter((inv) => inv.threeWayMatchStatus === 'MISMATCH').length;

    return {
      ...supplier,
      materials: supplier.materials.map((m) => ({
        ...m,
        quotedUnitPricePaise: includePricing ? m.quotedUnitPricePaise : null,
        minOrderQuantity: Number(m.minOrderQuantity),
        conversionFactor: Number(m.conversionFactor),
        orderMultiple: Number(m.orderMultiple),
      })),
      pos: supplier.pos.map((po) => ({
        ...po,
        totalAmountPaise: includePricing ? Number(po.totalAmountPaise) : null,
        deliveryChargePaise: includePricing ? Number(po.deliveryChargePaise) : null,
        taxAmountPaise: includePricing ? Number(po.taxAmountPaise) : null,
        discountAmountPaise: includePricing ? Number(po.discountAmountPaise) : null,
      })),
      invoices: includePricing
        ? supplier.invoices.map((inv) => ({
            ...inv,
            totalAmountPaise: Number(inv.totalAmountPaise),
            paidAmountPaise: Number(inv.paidAmountPaise),
            subtotalPaise: Number(inv.subtotalPaise),
            taxAmountPaise: Number(inv.taxAmountPaise),
            discountAmountPaise: Number(inv.discountAmountPaise),
            deliveryChargePaise: Number(inv.deliveryChargePaise),
            payments: inv.payments.map((p) => ({ ...p, amountPaise: Number(p.amountPaise) })),
          }))
        : [],
      performance: {
        poCount: supplier.pos.length,
        inspectedQuantity: inspectedTotal,
        acceptanceRatePercent: acceptanceRate,
        invoiceMismatchCount: mismatchCount,
        totalInvoicedPaise: includePricing ? totalInvoicedPaise : null,
        totalPaidPaise: includePricing ? totalPaidPaise : null,
        outstandingPayablePaise: includePricing ? Math.max(0, totalInvoicedPaise - totalPaidPaise) : null,
      },
    };
  }

  async createSupplier(data: {
    supplierCode: string;
    name: string;
    contactName: string;
    email: string;
    phone: string;
    address: string;
    billingAddress?: string | null;
    dispatchAddress?: string | null;
    taxIdentifier?: string | null;
    categoriesSupplied: string;
    leadTimeDays: number;
    paymentTerms: string;
    notes?: string | null;
  }) {
    try {
      return await prisma.supplier.create({ data });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeErr(409, 'DUPLICATE_SUPPLIER', 'Supplier code or email already exists.');
      }
      throw err;
    }
  }

  async updateSupplier(id: string, data: Record<string, unknown>) {
    const existing = await prisma.supplier.findUnique({ where: { id } });
    if (!existing) throw makeErr(404, 'SUPPLIER_NOT_FOUND', 'Supplier not found.');
    try {
      return await prisma.supplier.update({ where: { id }, data });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeErr(409, 'DUPLICATE_SUPPLIER', 'Supplier code or email already exists.');
      }
      throw err;
    }
  }

  async deleteSupplier(id: string) {
    const supplier = await prisma.supplier.findUnique({
      where: { id },
      include: { _count: { select: { pos: true, invoices: true, batches: true } } },
    });
    if (!supplier) throw makeErr(404, 'SUPPLIER_NOT_FOUND', 'Supplier not found.');
    if (supplier._count.pos > 0 || supplier._count.invoices > 0 || supplier._count.batches > 0) {
      throw makeErr(
        409,
        'SUPPLIER_REFERENCED',
        'Cannot delete a supplier referenced by purchase orders, invoices, or material batches. Deactivate or archive instead.'
      );
    }
    await prisma.supplier.delete({ where: { id } });
    return { deleted: true };
  }

  async upsertSupplierMaterial(
    supplierId: string,
    data: {
      materialId: string;
      supplierSku?: string | null;
      quotedUnitPricePaise: number;
      purchaseUnit?: any;
      conversionFactor: number;
      minOrderQuantity: number;
      orderMultiple: number;
      leadTimeDays: number;
      isPreferred: boolean;
      validUntil?: string | null;
    }
  ) {
    const [sup, mat] = await Promise.all([
      prisma.supplier.findUnique({ where: { id: supplierId } }),
      prisma.rawMaterial.findUnique({ where: { id: data.materialId } }),
    ]);
    if (!sup) throw makeErr(404, 'SUPPLIER_NOT_FOUND', 'Supplier not found.');
    if (!mat) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');

    return prisma.supplierMaterial.upsert({
      where: { supplierId_materialId: { supplierId, materialId: data.materialId } },
      create: {
        supplierId,
        materialId: data.materialId,
        supplierSku: data.supplierSku ?? null,
        quotedUnitPricePaise: data.quotedUnitPricePaise,
        purchaseUnit: data.purchaseUnit ?? mat.uom,
        conversionFactor: data.conversionFactor,
        minOrderQuantity: data.minOrderQuantity,
        orderMultiple: data.orderMultiple,
        leadTimeDays: data.leadTimeDays,
        isPreferred: data.isPreferred,
        validUntil: data.validUntil ? new Date(data.validUntil) : null,
      },
      update: {
        supplierSku: data.supplierSku ?? null,
        quotedUnitPricePaise: data.quotedUnitPricePaise,
        purchaseUnit: data.purchaseUnit ?? mat.uom,
        conversionFactor: data.conversionFactor,
        minOrderQuantity: data.minOrderQuantity,
        orderMultiple: data.orderMultiple,
        leadTimeDays: data.leadTimeDays,
        isPreferred: data.isPreferred,
        validUntil: data.validUntil ? new Date(data.validUntil) : null,
      },
    });
  }
}

export const suppliersService = new SuppliersService();
