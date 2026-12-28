import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma';
import { materialCoreService, round2 } from '../raw-materials/material-core.service';
import { financeCoreService } from '../finance/finance-core.service';

function makeErr(statusCode: number, code: string, message: string) {
  return Object.assign(new Error(message), { statusCode, code });
}

export class ProcurementService {
  async getDashboardSummary(includeFinancials: boolean) {
    const now = new Date();
    const [
      activeSuppliers,
      openRequisitions,
      pendingQuotes,
      posAwaitingApproval,
      openPos,
      partialPos,
      overduePos,
      pendingInspections,
      rejectedPosSum,
      openInvoices,
      materials,
    ] = await Promise.all([
      prisma.supplier.count({ where: { status: 'ACTIVE' } }),
      prisma.purchaseRequirement.count({ where: { status: { in: ['PLANNED', 'DRAFT', 'SUBMITTED'] } } }),
      prisma.supplierQuotation.count({ where: { status: 'SUBMITTED' } }),
      prisma.purchaseOrder.count({ where: { status: 'PENDING_APPROVAL' } }),
      prisma.purchaseOrder.count({ where: { status: { in: ['APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED'] } } }),
      prisma.purchaseOrder.count({ where: { status: 'PARTIALLY_RECEIVED' } }),
      prisma.purchaseOrder.count({
        where: {
          status: { in: ['APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED'] },
          expectedDeliveryDate: { lt: now },
        },
      }),
      prisma.materialBatch.count({ where: { inspectionStatus: { in: ['PENDING', 'QUARANTINE'] } } }),
      prisma.materialStockPosition.aggregate({ _sum: { rejectedQuantity: true } }),
      prisma.supplierInvoice.findMany({ where: { status: { not: 'PAID' } } }),
      prisma.rawMaterial.findMany({
        where: { isActive: true },
        include: { stockPositions: { select: { availableQuantity: true } } },
      }),
    ]);

    const lowStockMaterials = materials
      .map((m) => {
        const avail = round2(m.stockPositions.reduce((s, p) => s + Number(p.availableQuantity), 0));
        return {
          id: m.id,
          materialCode: m.materialCode,
          name: m.name,
          uom: m.uom,
          availableQuantity: avail,
          reorderLevel: Number(m.reorderLevel),
        };
      })
      .filter((m) => m.availableQuantity <= m.reorderLevel);

    const outstandingPayablesPaise = openInvoices.reduce(
      (s, inv) => s + Math.max(0, Number(inv.totalAmountPaise) - Number(inv.paidAmountPaise)),
      0
    );

    return {
      activeSuppliers,
      openRequisitions,
      pendingQuotationComparisons: pendingQuotes,
      posAwaitingApproval,
      openPurchaseOrders: openPos,
      partiallyReceivedOrders: partialPos,
      overdueDeliveries: overduePos,
      incomingInspections: pendingInspections,
      rejectedMaterialQuantity: Number(rejectedPosSum._sum.rejectedQuantity ?? 0),
      outstandingInvoicesCount: openInvoices.length,
      outstandingPayablesPaise: includeFinancials ? outstandingPayablesPaise : null,
      shortageAlertsCount: lowStockMaterials.length,
      shortageAlerts: lowStockMaterials.slice(0, 20),
    };
  }

  // --- Purchase Requisitions ---
  async listRequisitions() {
    const items = await prisma.purchaseRequirement.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { material: { select: { id: true, materialCode: true, name: true, uom: true } } },
    });
    return items.map((r) => ({ ...r, requiredQuantity: Number(r.requiredQuantity) }));
  }

  async createRequisition(data: any, workerId: string) {
    const mat = await prisma.rawMaterial.findUnique({ where: { id: data.materialId } });
    if (!mat) throw makeErr(404, 'MATERIAL_NOT_FOUND', 'Raw material not found.');
    return prisma.purchaseRequirement.create({
      data: {
        requisitionNumber: `PRQ-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        materialId: data.materialId,
        requiredQuantity: round2(data.requiredQuantity),
        uom: data.uom ?? mat.uom,
        requiredByDate: new Date(data.requiredByDate),
        department: data.department ?? null,
        reason: data.reason ?? null,
        sourceType: data.sourceType ?? 'MANUAL',
        requestedByWorkerId: workerId,
        status: 'DRAFT',
      },
    });
  }

  async submitRequisition(id: string) {
    const req = await prisma.purchaseRequirement.findUnique({ where: { id } });
    if (!req) throw makeErr(404, 'REQUISITION_NOT_FOUND', 'Purchase requisition not found.');
    if (req.status !== 'DRAFT' && req.status !== 'PLANNED') {
      throw makeErr(409, 'INVALID_REQUISITION_STATE', `Cannot submit requisition in status ${req.status}.`);
    }
    return prisma.purchaseRequirement.update({ where: { id }, data: { status: 'SUBMITTED' } });
  }

  async approveRequisition(id: string, workerId: string) {
    const req = await prisma.purchaseRequirement.findUnique({ where: { id } });
    if (!req) throw makeErr(404, 'REQUISITION_NOT_FOUND', 'Purchase requisition not found.');
    if (req.status === 'APPROVED') return req;
    if (req.status !== 'SUBMITTED' && req.status !== 'DRAFT' && req.status !== 'PLANNED') {
      throw makeErr(409, 'INVALID_REQUISITION_STATE', `Cannot approve requisition in status ${req.status}.`);
    }
    return prisma.purchaseRequirement.update({
      where: { id },
      data: { status: 'APPROVED', approvedByWorkerId: workerId, approvedAt: new Date() },
    });
  }

  async rejectRequisition(id: string, reason: string) {
    const req = await prisma.purchaseRequirement.findUnique({ where: { id } });
    if (!req) throw makeErr(404, 'REQUISITION_NOT_FOUND', 'Purchase requisition not found.');
    return prisma.purchaseRequirement.update({
      where: { id },
      data: { status: 'REJECTED', rejectedReason: reason },
    });
  }

  // --- RFQs & Quotations & Comparison ---
  async listRfqs() {
    return prisma.requestForQuotation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { _count: { select: { quotations: true } } },
    });
  }

  async createRfq(data: any, workerId: string) {
    return prisma.requestForQuotation.create({
      data: {
        rfqNumber: `RFQ-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        requisitionId: data.requisitionId ?? null,
        title: data.title,
        responseDeadline: new Date(data.responseDeadline),
        itemsJson: data.items,
        supplierIdsJson: data.supplierIds,
        notes: data.notes ?? null,
        createdByWorkerId: workerId,
      },
    });
  }

  async listQuotations(query: { rfqId?: string; materialId?: string }) {
    const where: Prisma.SupplierQuotationWhereInput = {};
    if (query.rfqId) where.rfqId = query.rfqId;
    if (query.materialId) where.materialId = query.materialId;
    const items = await prisma.supplierQuotation.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        supplier: { select: { id: true, supplierCode: true, name: true, rating: true } },
        material: { select: { id: true, materialCode: true, name: true, uom: true } },
      },
    });
    return items.map((q) => ({
      ...q,
      quotedQuantity: Number(q.quotedQuantity),
      minOrderQuantity: Number(q.minOrderQuantity),
      discountPaise: Number(q.discountPaise),
      taxPaise: Number(q.taxPaise),
      deliveryChargePaise: Number(q.deliveryChargePaise),
    }));
  }

  async createQuotation(data: any) {
    return prisma.supplierQuotation.create({
      data: {
        quotationNumber: `QT-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        rfqId: data.rfqId ?? null,
        supplierId: data.supplierId,
        materialId: data.materialId,
        quotedQuantity: round2(data.quotedQuantity),
        uom: data.uom,
        unitPricePaise: data.unitPricePaise,
        discountPaise: BigInt(data.discountPaise ?? 0),
        taxPaise: BigInt(data.taxPaise ?? 0),
        deliveryChargePaise: BigInt(data.deliveryChargePaise ?? 0),
        minOrderQuantity: round2(data.minOrderQuantity ?? 1),
        leadTimeDays: data.leadTimeDays ?? 14,
        estimatedDeliveryDate: data.estimatedDeliveryDate ? new Date(data.estimatedDeliveryDate) : null,
        paymentTerms: data.paymentTerms ?? 'NET_30',
        validUntil: new Date(data.validUntil),
        specsCompliant: data.specsCompliant ?? true,
        notes: data.notes ?? null,
      },
    });
  }

  async compareQuotations(query: { rfqId?: string; materialId?: string }) {
    const where: Prisma.SupplierQuotationWhereInput = { status: { in: ['SUBMITTED', 'ACCEPTED'] } };
    if (query.rfqId) where.rfqId = query.rfqId;
    if (query.materialId) where.materialId = query.materialId;

    const quotes = await prisma.supplierQuotation.findMany({
      where,
      include: {
        supplier: {
          include: {
            pos: { include: { items: true } },
          },
        },
        material: { select: { materialCode: true, name: true, uom: true } },
      },
    });

    const now = new Date();
    return quotes.map((q) => {
      const gross = Math.round(Number(q.quotedQuantity) * q.unitPricePaise);
      const totalLandedPaise = gross - Number(q.discountPaise) + Number(q.taxPaise) + Number(q.deliveryChargePaise);
      let acc = 0;
      let rej = 0;
      for (const po of q.supplier.pos) {
        for (const it of po.items) {
          acc += Number(it.acceptedQuantity);
          rej += Number(it.rejectedQuantity);
        }
      }
      const acceptanceRate = acc + rej > 0 ? Math.round((acc / (acc + rej)) * 10000) / 100 : null;
      const isExpired = q.validUntil < now;
      return {
        quotationId: q.id,
        quotationNumber: q.quotationNumber,
        supplierId: q.supplierId,
        supplierCode: q.supplier.supplierCode,
        supplierName: q.supplier.name,
        materialCode: q.material.materialCode,
        materialName: q.material.name,
        quotedQuantity: Number(q.quotedQuantity),
        uom: q.uom,
        unitPricePaise: q.unitPricePaise,
        totalLandedPaise,
        leadTimeDays: q.leadTimeDays,
        paymentTerms: q.paymentTerms,
        specsCompliant: q.specsCompliant,
        isExpired,
        historicalAcceptanceRate: acceptanceRate,
        status: q.status,
      };
    }).sort((a, b) => a.totalLandedPaise - b.totalLandedPaise);
  }

  // --- Purchase Orders ---
  async listPurchaseOrders(query: { page?: number; pageSize?: number; status?: string; search?: string; includeFinancials?: boolean }) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 25));
    const where: Prisma.PurchaseOrderWhereInput = {};
    if (query.status) where.status = query.status as any;
    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { poNumber: { contains: s, mode: 'insensitive' } },
        { supplier: { name: { contains: s, mode: 'insensitive' } } },
      ];
    }

    const [items, total] = await Promise.all([
      prisma.purchaseOrder.findMany({
        where,
        orderBy: { orderDate: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          supplier: { select: { id: true, supplierCode: true, name: true } },
          items: { include: { material: { select: { materialCode: true, name: true } } } },
          _count: { select: { receipts: true, invoices: true } },
        },
      }),
      prisma.purchaseOrder.count({ where }),
    ]);

    return {
      items: items.map((po) => ({
        ...po,
        totalAmountPaise: query.includeFinancials ? Number(po.totalAmountPaise) : null,
        deliveryChargePaise: query.includeFinancials ? Number(po.deliveryChargePaise) : null,
        taxAmountPaise: query.includeFinancials ? Number(po.taxAmountPaise) : null,
        discountAmountPaise: query.includeFinancials ? Number(po.discountAmountPaise) : null,
        items: po.items.map((it) => ({
          ...it,
          orderedQuantity: Number(it.orderedQuantity),
          receivedQuantity: Number(it.receivedQuantity),
          acceptedQuantity: Number(it.acceptedQuantity),
          rejectedQuantity: Number(it.rejectedQuantity),
          unitCostPaise: query.includeFinancials ? it.unitCostPaise : null,
          lineTotalPaise: query.includeFinancials ? Number(it.lineTotalPaise) : null,
        })),
      })),
      total,
      page,
      pageSize,
    };
  }

  async getPurchaseOrder(id: string, includeFinancials: boolean) {
    const po = await prisma.purchaseOrder.findUnique({
      where: { id },
      include: {
        supplier: true,
        items: { include: { material: true } },
        receipts: { orderBy: { receivedDate: 'desc' } },
        invoices: { include: { payments: true } },
      },
    });
    if (!po) throw makeErr(404, 'PO_NOT_FOUND', 'Purchase order not found.');
    return {
      ...po,
      totalAmountPaise: includeFinancials ? Number(po.totalAmountPaise) : null,
      deliveryChargePaise: includeFinancials ? Number(po.deliveryChargePaise) : null,
      taxAmountPaise: includeFinancials ? Number(po.taxAmountPaise) : null,
      discountAmountPaise: includeFinancials ? Number(po.discountAmountPaise) : null,
      items: po.items.map((it) => ({
        ...it,
        orderedQuantity: Number(it.orderedQuantity),
        receivedQuantity: Number(it.receivedQuantity),
        acceptedQuantity: Number(it.acceptedQuantity),
        rejectedQuantity: Number(it.rejectedQuantity),
        unitCostPaise: includeFinancials ? it.unitCostPaise : null,
        lineTotalPaise: includeFinancials ? Number(it.lineTotalPaise) : null,
      })),
      invoices: includeFinancials
        ? po.invoices.map((inv) => ({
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
    };
  }

  async createPurchaseOrder(data: any, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const sup = await tx.supplier.findUnique({ where: { id: data.supplierId } });
      if (!sup || sup.status !== 'ACTIVE') {
        throw makeErr(400, 'SUPPLIER_NOT_ACTIVE', 'Supplier must exist and be ACTIVE.');
      }

      if (data.quotationId) {
        const qRows = await tx.$queryRaw<Array<any>>`
          SELECT id, status, valid_until, converted_po_id FROM supplier_quotations WHERE id = ${data.quotationId} FOR UPDATE
        `;
        const q = qRows[0];
        if (!q) throw makeErr(404, 'QUOTATION_NOT_FOUND', 'Supplier quotation not found.');
        if (q.converted_po_id || q.status === 'CONVERTED') {
          throw makeErr(409, 'QUOTATION_ALREADY_CONVERTED', 'Quotation has already been converted to a purchase order.');
        }
        if (q.status === 'REJECTED' || new Date(q.valid_until) < new Date()) {
          throw makeErr(409, 'QUOTATION_EXPIRED_OR_REJECTED', 'Cannot convert an expired or rejected quotation.');
        }
      }

      let subtotal = 0n;
      const lineItems = [];
      for (const item of data.items) {
        const lineTotal = BigInt(Math.round(Number(item.orderedQuantity) * item.unitCostPaise));
        subtotal += lineTotal;
        lineItems.push({
          materialId: item.materialId,
          orderedQuantity: round2(item.orderedQuantity),
          unitCostPaise: item.unitCostPaise,
          uom: item.uom,
          lineTotalPaise: lineTotal,
        });
      }
      const totalAmount =
        subtotal +
        BigInt(data.taxAmountPaise ?? 0) +
        BigInt(data.deliveryChargePaise ?? 0) -
        BigInt(data.discountAmountPaise ?? 0);

      const po = await tx.purchaseOrder.create({
        data: {
          poNumber: `PO-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          supplierId: data.supplierId,
          createdByWorkerId: workerId,
          requisitionId: data.requisitionId ?? null,
          quotationId: data.quotationId ?? null,
          warehouseId: data.warehouseId ?? null,
          status: 'DRAFT',
          expectedDeliveryDate: data.expectedDeliveryDate ? new Date(data.expectedDeliveryDate) : null,
          paymentTerms: data.paymentTerms ?? sup.paymentTerms,
          deliveryChargePaise: BigInt(data.deliveryChargePaise ?? 0),
          taxAmountPaise: BigInt(data.taxAmountPaise ?? 0),
          discountAmountPaise: BigInt(data.discountAmountPaise ?? 0),
          totalAmountPaise: totalAmount > 0n ? totalAmount : 0n,
          notes: data.notes ?? null,
          items: { create: lineItems },
        },
        include: { items: true },
      });

      if (data.quotationId) {
        await tx.supplierQuotation.update({
          where: { id: data.quotationId },
          data: { status: 'CONVERTED', convertedPoId: po.id },
        });
      }

      return po;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async submitPurchaseOrder(id: string) {
    const po = await prisma.purchaseOrder.findUnique({ where: { id } });
    if (!po) throw makeErr(404, 'PO_NOT_FOUND', 'Purchase order not found.');
    if (po.status !== 'DRAFT') throw makeErr(409, 'INVALID_PO_TRANSITION', `Cannot submit PO in status ${po.status}.`);
    return prisma.purchaseOrder.update({ where: { id }, data: { status: 'PENDING_APPROVAL' } });
  }

  async approvePurchaseOrder(id: string, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT id, status FROM purchase_orders WHERE id = ${id} FOR UPDATE
      `;
      const po = rows[0];
      if (!po) throw makeErr(404, 'PO_NOT_FOUND', 'Purchase order not found.');
      if (po.status === 'ISSUED' || po.status === 'APPROVED') return po;
      if (po.status !== 'DRAFT' && po.status !== 'PENDING_APPROVAL') {
        throw makeErr(409, 'INVALID_PO_TRANSITION', `Cannot approve PO in status ${po.status}.`);
      }
      return tx.purchaseOrder.update({
        where: { id },
        data: { status: 'ISSUED', approvedByWorkerId: workerId, approvedAt: new Date() },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async amendPurchaseOrder(id: string, data: any) {
    return prisma.$transaction(async (tx) => {
      const po = await tx.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
      if (!po) throw makeErr(404, 'PO_NOT_FOUND', 'Purchase order not found.');
      if (po.status === 'CANCELLED' || po.status === 'RECEIVED') {
        throw makeErr(409, 'PO_LOCKED', `Cannot amend PO in status ${po.status}.`);
      }

      if (data.items) {
        for (const upd of data.items) {
          const existing = po.items.find((i) => i.id === upd.itemId);
          if (!existing) throw makeErr(404, 'PO_ITEM_NOT_FOUND', 'PO line item not found.');
          if (upd.orderedQuantity !== undefined && upd.orderedQuantity < Number(existing.receivedQuantity)) {
            throw makeErr(
              409,
              'AMEND_BELOW_RECEIVED',
              `Cannot reduce ordered quantity (${upd.orderedQuantity}) below already received quantity (${Number(existing.receivedQuantity)}).`
            );
          }
          const newQty = upd.orderedQuantity !== undefined ? round2(upd.orderedQuantity) : Number(existing.orderedQuantity);
          const newCost = upd.unitCostPaise !== undefined ? upd.unitCostPaise : existing.unitCostPaise;
          await tx.purchaseOrderItem.update({
            where: { id: existing.id },
            data: {
              orderedQuantity: newQty,
              unitCostPaise: newCost,
              lineTotalPaise: BigInt(Math.round(newQty * newCost)),
            },
          });
        }
      }

      const refreshedItems = await tx.purchaseOrderItem.findMany({ where: { purchaseOrderId: id } });
      const subtotal = refreshedItems.reduce((s, i) => s + i.lineTotalPaise, 0n);
      const deliveryCharge = data.deliveryChargePaise !== undefined ? BigInt(data.deliveryChargePaise) : po.deliveryChargePaise;
      const total = subtotal + po.taxAmountPaise + deliveryCharge - po.discountAmountPaise;

      return tx.purchaseOrder.update({
        where: { id },
        data: {
          expectedDeliveryDate: data.expectedDeliveryDate ? new Date(data.expectedDeliveryDate) : po.expectedDeliveryDate,
          deliveryChargePaise: deliveryCharge,
          totalAmountPaise: total > 0n ? total : 0n,
          notes: data.notes ?? po.notes,
          amendmentVersion: { increment: 1 },
        },
        include: { items: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async cancelPurchaseOrder(id: string) {
    const po = await prisma.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
    if (!po) throw makeErr(404, 'PO_NOT_FOUND', 'Purchase order not found.');
    const anyReceived = po.items.some((i) => Number(i.receivedQuantity) > 0);
    if (anyReceived) {
      throw makeErr(409, 'PO_HAS_RECEIPTS', 'Cannot cancel a purchase order that already has goods receipts.');
    }
    return prisma.purchaseOrder.update({
      where: { id },
      data: { status: 'CANCELLED', cancelledAt: new Date() },
    });
  }

  // --- Goods Receipts (GRN) ---
  async listGoodsReceipts() {
    return prisma.goodsReceipt.findMany({
      orderBy: { receivedDate: 'desc' },
      take: 100,
      include: {
        purchaseOrder: { select: { poNumber: true, supplier: { select: { supplierCode: true, name: true } } } },
        warehouse: { select: { code: true, name: true } },
      },
    });
  }

  async createGoodsReceipt(poId: string, data: any, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const existingIdem = await tx.goodsReceipt.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
      if (existingIdem) return existingIdem;

      const poRows = await tx.$queryRaw<Array<any>>`
        SELECT id, status, supplier_id FROM purchase_orders WHERE id = ${poId} FOR UPDATE
      `;
      const po = poRows[0];
      if (!po) throw makeErr(404, 'PO_NOT_FOUND', 'Purchase order not found.');
      if (!['APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED'].includes(po.status)) {
        throw makeErr(409, 'PO_NOT_RECEIVABLE', `Cannot receive goods against PO in status ${po.status}.`);
      }

      const grn = await tx.goodsReceipt.create({
        data: {
          receiptNumber: `GRN-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          purchaseOrderId: po.id,
          supplierDeliveryNote: data.supplierDeliveryNote,
          carrierRef: data.carrierRef ?? null,
          receivedByWorkerId: workerId,
          warehouseId: data.warehouseId,
          storageZoneId: data.storageZoneId ?? null,
          idempotencyKey: data.idempotencyKey,
          notes: data.notes ?? null,
          inspectionStatus: 'PENDING',
        },
      });

      for (const item of data.items) {
        const poItemRows = await tx.$queryRaw<Array<any>>`
          SELECT id, material_id, ordered_quantity, received_quantity, unit_cost_paise
          FROM purchase_order_items
          WHERE id = ${item.poItemId} AND purchase_order_id = ${po.id}
          FOR UPDATE
        `;
        const poItem = poItemRows[0];
        if (!poItem) throw makeErr(404, 'PO_ITEM_NOT_FOUND', `PO item ${item.poItemId} not found.`);

        const ordered = round2(poItem.ordered_quantity);
        const alreadyReceived = round2(poItem.received_quantity);
        const incoming = round2(item.receivedQuantity);
        if (alreadyReceived + incoming > ordered + 0.01) {
          throw makeErr(
            409,
            'EXCESS_RECEIPT',
            `Receiving ${incoming} exceeds remaining PO quantity (${round2(ordered - alreadyReceived)}).`
          );
        }

        const mat = await tx.rawMaterial.findUnique({ where: { id: poItem.material_id } });
        await materialCoreService.receiveMaterialTx(tx, {
          materialId: poItem.material_id,
          supplierId: po.supplier_id,
          purchaseOrderId: po.id,
          goodsReceiptId: grn.id,
          warehouseId: data.warehouseId,
          storageZoneId: data.storageZoneId ?? null,
          quantity: incoming,
          unitCostPaise: poItem.unit_cost_paise,
          supplierLotNumber: item.supplierLotNumber ?? null,
          dyeLot: item.dyeLot ?? null,
          requiresInspection: mat?.requiresInspection ?? true,
          actorWorkerId: workerId,
          correlationId: grn.id,
          rolls: item.rolls,
        });

        await tx.purchaseOrderItem.update({
          where: { id: poItem.id },
          data: { receivedQuantity: round2(alreadyReceived + incoming) },
        });
      }

      const allItems = await tx.purchaseOrderItem.findMany({ where: { purchaseOrderId: po.id } });
      const allReceived = allItems.every((i) => Number(i.receivedQuantity) >= Number(i.orderedQuantity) - 0.01);
      await tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: allReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED' },
      });

      return grn;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  // --- Incoming Quality Control ---
  async listPendingInspections() {
    const batches = await prisma.materialBatch.findMany({
      where: { inspectionStatus: { in: ['PENDING', 'QUARANTINE'] } },
      orderBy: { receivedDate: 'desc' },
      take: 100,
      include: {
        material: { select: { materialCode: true, name: true, category: true, uom: true } },
        supplier: { select: { supplierCode: true, name: true } },
        warehouse: { select: { code: true, name: true } },
        fabricRolls: true,
      },
    });
    return batches.map((b) => ({
      ...b,
      initialQuantity: Number(b.initialQuantity),
      remainingQuantity: Number(b.remainingQuantity),
      quarantinedQuantity: Number(b.quarantinedQuantity),
      rejectedQuantity: Number(b.rejectedQuantity),
    }));
  }

  async inspectBatch(batchId: string, data: any, workerId: string) {
    return prisma.$transaction(
      (tx) => materialCoreService.inspectBatchOutcomeTx(tx, { batchId, ...data, actorWorkerId: workerId }),
      { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }
    );
  }

  // --- Supplier Invoices & 3-Way Matching & Simulated Payments ---
  async listInvoices() {
    const items = await prisma.supplierInvoice.findMany({
      orderBy: { invoiceDate: 'desc' },
      take: 100,
      include: {
        supplier: { select: { supplierCode: true, name: true } },
        purchaseOrder: { select: { poNumber: true, totalAmountPaise: true } },
        payments: true,
      },
    });
    return items.map((inv) => ({
      ...inv,
      subtotalPaise: Number(inv.subtotalPaise),
      taxAmountPaise: Number(inv.taxAmountPaise),
      discountAmountPaise: Number(inv.discountAmountPaise),
      deliveryChargePaise: Number(inv.deliveryChargePaise),
      totalAmountPaise: Number(inv.totalAmountPaise),
      paidAmountPaise: Number(inv.paidAmountPaise),
      outstandingPaise: Math.max(0, Number(inv.totalAmountPaise) - Number(inv.paidAmountPaise)),
      purchaseOrder: inv.purchaseOrder
        ? { ...inv.purchaseOrder, totalAmountPaise: Number(inv.purchaseOrder.totalAmountPaise) }
        : null,
      payments: inv.payments.map((p) => ({ ...p, amountPaise: Number(p.amountPaise) })),
    }));
  }

  async createInvoice(data: any) {
    let threeWayMatchStatus = 'MATCHED';
    const discrepancies: string[] = [];

    if (data.purchaseOrderId) {
      const po = await prisma.purchaseOrder.findUnique({
        where: { id: data.purchaseOrderId },
        include: { items: true, invoices: true },
      });
      if (!po) throw makeErr(404, 'PO_NOT_FOUND', 'Purchase order not found.');

      const totalAccepted = po.items.reduce((s, i) => s + Number(i.acceptedQuantity), 0);
      const totalReceived = po.items.reduce((s, i) => s + Number(i.receivedQuantity), 0);
      const poTotal = Number(po.totalAmountPaise);
      const priorInvoiced = po.invoices.reduce((s, inv) => s + Number(inv.totalAmountPaise), 0);

      if (data.invoicedQuantity !== undefined && data.invoicedQuantity > totalAccepted && data.invoicedQuantity > totalReceived) {
        discrepancies.push(`Invoiced quantity (${data.invoicedQuantity}) exceeds received/accepted quantity (${totalReceived}).`);
      }
      if (priorInvoiced + data.totalAmountPaise > poTotal) {
        discrepancies.push(`Cumulative invoiced amount (${priorInvoiced + data.totalAmountPaise}) exceeds PO total (${poTotal}).`);
      }
      if (discrepancies.length > 0) {
        threeWayMatchStatus = 'MISMATCH';
      }
    }

    try {
      return await prisma.supplierInvoice.create({
        data: {
          invoiceNumber: data.invoiceNumber,
          supplierId: data.supplierId,
          purchaseOrderId: data.purchaseOrderId ?? null,
          goodsReceiptId: data.goodsReceiptId ?? null,
          invoiceDate: new Date(data.invoiceDate),
          dueDate: new Date(data.dueDate),
          subtotalPaise: BigInt(data.subtotalPaise),
          taxAmountPaise: BigInt(data.taxAmountPaise ?? 0),
          discountAmountPaise: BigInt(data.discountAmountPaise ?? 0),
          deliveryChargePaise: BigInt(data.deliveryChargePaise ?? 0),
          totalAmountPaise: BigInt(data.totalAmountPaise),
          threeWayMatchStatus,
          matchDiscrepancyNotes: discrepancies.length > 0 ? discrepancies.join(' ') : null,
          status: threeWayMatchStatus === 'MATCHED' ? 'APPROVED' : 'MISMATCH_HOLD',
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        throw makeErr(409, 'DUPLICATE_INVOICE_NUMBER', 'Supplier invoice number already exists.');
      }
      throw err;
    }
  }

  async approveInvoice(invoiceId: string, workerId: string) {
    const inv = await prisma.supplierInvoice.findUnique({ where: { id: invoiceId } });
    if (!inv) throw makeErr(404, 'INVOICE_NOT_FOUND', 'Supplier invoice not found.');
    return prisma.supplierInvoice.update({
      where: { id: invoiceId },
      data: {
        status: 'APPROVED',
        threeWayMatchStatus: inv.threeWayMatchStatus === 'MISMATCH' ? 'EXCEPTION_APPROVED' : 'MATCHED',
        approvedByWorkerId: workerId,
        approvedAt: new Date(),
      },
    });
  }

  async executePayment(invoiceId: string, data: any, workerId: string) {
    const paymentResult = await prisma.$transaction(async (tx) => {
      const existingIdem = await tx.supplierPayment.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
      if (existingIdem) return existingIdem;

      const rows = await tx.$queryRaw<Array<any>>`
        SELECT id, status, total_amount_paise, paid_amount_paise
        FROM supplier_invoices
        WHERE id = ${invoiceId}
        FOR UPDATE
      `;
      const inv = rows[0];
      if (!inv) throw makeErr(404, 'INVOICE_NOT_FOUND', 'Supplier invoice not found.');
      if (inv.status === 'MISMATCH_HOLD') {
        throw makeErr(409, 'INVOICE_NOT_APPROVED', 'Cannot pay an invoice held for 3-way match discrepancy until approved.');
      }

      const total = BigInt(inv.total_amount_paise);
      const paid = BigInt(inv.paid_amount_paise);
      const amount = BigInt(data.amountPaise);
      const remaining = total - paid;

      if (amount <= 0n) throw makeErr(400, 'INVALID_PAYMENT_AMOUNT', 'Payment amount must be positive.');
      if (amount > remaining) {
        throw makeErr(
          409,
          'OVERPAYMENT_BLOCKED',
          `Payment (${amount}) exceeds remaining payable balance (${remaining}).`
        );
      }

      const payment = await tx.supplierPayment.create({
        data: {
          paymentNumber: `SPAY-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          invoiceId: inv.id,
          amountPaise: amount,
          paymentMethod: data.paymentMethod,
          paymentType: data.paymentType,
          transactionReference: data.transactionReference,
          idempotencyKey: data.idempotencyKey,
          notes: data.notes ?? null,
          recordedByWorkerId: workerId,
        },
      });

      const newPaid = paid + amount;
      await tx.supplierInvoice.update({
        where: { id: inv.id },
        data: {
          paidAmountPaise: newPaid,
          status: newPaid >= total ? 'PAID' : 'PARTIALLY_PAID',
        },
      });

      return payment;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

    const paidPaise = Number(paymentResult.amountPaise ?? 0);
    if (paidPaise > 0) {
      await financeCoreService.postBusinessEvent({
        sourceEventKey: `SUP_PAY:${paymentResult.id}`,
        sourceType: 'SUPPLIER_PAYMENT',
        sourceId: paymentResult.id,
        eventType: 'SUPPLIER_PAYMENT_SETTLEMENT',
        description: `Supplier payment settlement ${paymentResult.paymentNumber}`,
        workerId,
        lines: [
          { accountCode: '2000', debitPaise: paidPaise, creditPaise: 0, description: 'Supplier Payables Settled' },
          { accountCode: '1010', debitPaise: 0, creditPaise: paidPaise, description: 'Bank Disbursement' },
        ],
      });
    }

    return paymentResult;
  }
}

export const procurementService = new ProcurementService();
