import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma';
import { makeFinErr } from './finance-core.service';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export class FinanceValuationService {
  async createCostLayer(data: {
    inventoryType: 'RAW_MATERIAL' | 'WIP' | 'FINISHED_GOODS';
    materialId?: string | null;
    variantId?: string | null;
    warehouseId: string;
    sourceType: string;
    sourceId: string;
    quantity: number;
    unitCostPaise: number;
    valuationMethod: 'FIFO' | 'WEIGHTED_AVG';
    isEstimatedCost: boolean;
  }) {
    const qty = round2(data.quantity);
    const total = BigInt(Math.round(qty * data.unitCostPaise));
    const layer = await prisma.inventoryCostLayer.create({
      data: {
        layerNumber: `LYR-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        inventoryType: data.inventoryType,
        materialId: data.materialId ?? null,
        variantId: data.variantId ?? null,
        warehouseId: data.warehouseId,
        sourceType: data.sourceType,
        sourceId: data.sourceId,
        originalQuantity: qty,
        remainingQuantity: qty,
        unitCostPaise: data.unitCostPaise,
        originalTotalPaise: total,
        remainingTotalPaise: total,
        valuationMethod: data.valuationMethod,
        isEstimatedCost: data.isEstimatedCost,
      },
    });
    return { ...layer, originalTotalPaise: Number(layer.originalTotalPaise), remainingTotalPaise: Number(layer.remainingTotalPaise) };
  }

  async consumeCostLayers(data: {
    inventoryType: 'RAW_MATERIAL' | 'WIP' | 'FINISHED_GOODS';
    materialId?: string | null;
    variantId?: string | null;
    warehouseId?: string | null;
    quantity: number;
  }) {
    let remainingToConsume = round2(data.quantity);
    if (remainingToConsume <= 0) throw makeFinErr(400, 'INVALID_QUANTITY', 'Consumption quantity must be positive.');

    return prisma.$transaction(async (tx) => {
      const layers = await tx.$queryRaw<Array<any>>`
        SELECT id, remaining_quantity, unit_cost_paise, remaining_total_paise
        FROM inventory_cost_layers
        WHERE inventory_type = ${data.inventoryType}
          AND remaining_quantity > 0
          AND (${data.materialId ?? null}::text IS NULL OR material_id = ${data.materialId ?? null})
          AND (${data.variantId ?? null}::text IS NULL OR variant_id = ${data.variantId ?? null})
          AND (${data.warehouseId ?? null}::text IS NULL OR warehouse_id = ${data.warehouseId ?? null})
        ORDER BY received_at ASC
        FOR UPDATE
      `;

      const totalAvail = layers.reduce((s, l) => s + Number(l.remaining_quantity), 0);
      if (totalAvail < remainingToConsume) {
        throw makeFinErr(
          409,
          'INSUFFICIENT_COST_LAYER',
          `Available cost layer quantity (${totalAvail}) is less than requested (${remainingToConsume}).`
        );
      }

      let totalConsumedPaise = 0;
      for (const l of layers) {
        if (remainingToConsume <= 0) break;
        const avail = Number(l.remaining_quantity);
        const take = Math.min(avail, remainingToConsume);
        const nextQty = round2(avail - take);
        const takePaise = take === avail ? Number(l.remaining_total_paise) : Math.round(take * l.unit_cost_paise);
        const nextTotal = Math.max(0, Number(l.remaining_total_paise) - takePaise);

        await tx.inventoryCostLayer.update({
          where: { id: l.id },
          data: { remainingQuantity: nextQty, remainingTotalPaise: BigInt(nextTotal) },
        });
        totalConsumedPaise += takePaise;
        remainingToConsume = round2(remainingToConsume - take);
      }

      return { consumedQuantity: round2(data.quantity), consumedCostPaise: totalConsumedPaise };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async getInventoryValuation() {
    const [batches, mfgCosts, layers] = await Promise.all([
      prisma.materialBatch.findMany({ select: { remainingQuantity: true, unitCostPaise: true, inspectionStatus: true } }),
      prisma.manufacturingCost.aggregate({ _sum: { totalManufacturingCostPaise: true } }),
      prisma.inventoryCostLayer.groupBy({
        by: ['inventoryType'],
        where: { remainingQuantity: { gt: 0 } },
        _sum: { remainingTotalPaise: true, remainingQuantity: true },
      }),
    ]);

    const rawMaterialValuePaise = batches.reduce(
      (s, b) => s + Math.round(Number(b.remainingQuantity) * b.unitCostPaise),
      0
    );
    const layerMap = new Map(layers.map((l) => [l.inventoryType, { val: Number(l._sum.remainingTotalPaise ?? 0n), qty: Number(l._sum.remainingQuantity ?? 0) }]));

    return {
      rawMaterialValuationPaise: rawMaterialValuePaise,
      wipValuationPaise: layerMap.get('WIP')?.val ?? 0,
      finishedGoodsLayerValuationPaise: layerMap.get('FINISHED_GOODS')?.val ?? 0,
      totalRecordedMfgCostPaise: Number(mfgCosts._sum.totalManufacturingCostPaise ?? 0n),
      valuationMethod: 'FIFO',
      completenessNote: 'Raw material valuation derived from MaterialBatch cost layers; Finished Goods layers track Phase 16 receipts.',
    };
  }

  async getReceivablesAndAgeing() {
    const orders = await prisma.wholesaleOrder.findMany({
      where: { orderStatus: { notIn: ['DRAFT', 'CANCELLED'] }, paymentStatus: { not: 'PAID' } },
      include: { buyer: { select: { businessName: true, buyerCode: true, creditLimitPaise: true } } },
      take: 100,
    });

    const now = Date.now();
    const buckets = { notDuePaise: 0, days1To30Paise: 0, days31To60Paise: 0, days61To90Paise: 0, over90DaysPaise: 0 };
    const rows = orders.map((o) => {
      const due = o.requestedDeliveryDate ? o.requestedDeliveryDate.getTime() : o.createdAt.getTime() + 30 * 86400000;
      const daysOverdue = Math.floor((now - due) / 86400000);
      const amt = Number(o.totalAmountPaise);
      if (daysOverdue <= 0) buckets.notDuePaise += amt;
      else if (daysOverdue <= 30) buckets.days1To30Paise += amt;
      else if (daysOverdue <= 60) buckets.days31To60Paise += amt;
      else if (daysOverdue <= 90) buckets.days61To90Paise += amt;
      else buckets.over90DaysPaise += amt;

      return {
        orderId: o.id,
        orderNumber: o.orderNumber,
        buyerName: o.buyer.businessName,
        buyerCode: o.buyer.buyerCode,
        outstandingPaise: amt,
        daysOverdue: Math.max(0, daysOverdue),
      };
    });

    return { totalReceivablesPaise: rows.reduce((s, r) => s + r.outstandingPaise, 0), buckets, rows };
  }

  async getPayablesAndAgeing() {
    const invoices = await prisma.supplierInvoice.findMany({
      where: { status: { in: ['APPROVED', 'PARTIALLY_PAID'] } },
      include: { supplier: { select: { name: true, supplierCode: true } } },
      take: 100,
    });

    const now = Date.now();
    const buckets = { notDuePaise: 0, days1To30Paise: 0, days31To60Paise: 0, days61To90Paise: 0, over90DaysPaise: 0 };
    const rows = invoices.map((inv) => {
      const outstanding = Math.max(0, Number(inv.totalAmountPaise) - Number(inv.paidAmountPaise));
      const due = inv.dueDate ? inv.dueDate.getTime() : inv.invoiceDate.getTime() + 30 * 86400000;
      const daysOverdue = Math.floor((now - due) / 86400000);
      if (daysOverdue <= 0) buckets.notDuePaise += outstanding;
      else if (daysOverdue <= 30) buckets.days1To30Paise += outstanding;
      else if (daysOverdue <= 60) buckets.days31To60Paise += outstanding;
      else if (daysOverdue <= 90) buckets.days61To90Paise += outstanding;
      else buckets.over90DaysPaise += outstanding;

      return {
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        supplierName: inv.supplier.name,
        totalAmountPaise: Number(inv.totalAmountPaise),
        paidAmountPaise: Number(inv.paidAmountPaise),
        outstandingPaise: outstanding,
        daysOverdue: Math.max(0, daysOverdue),
      };
    });

    return { totalPayablesPaise: rows.reduce((s, r) => s + r.outstandingPaise, 0), buckets, rows };
  }

  async getChannelProfitability() {
    const [retailAgg, wholesaleAgg, cogsAcc] = await Promise.all([
      prisma.retailOrder.aggregate({
        where: { orderStatus: { in: ['SHIPPED', 'DELIVERED'] } },
        _sum: { subtotalPaise: true, discountPaise: true, taxPaise: true, totalAmountPaise: true },
        _count: { id: true },
      }),
      prisma.wholesaleOrder.aggregate({
        where: { orderStatus: { in: ['DISPATCHED', 'DELIVERED'] } },
        _sum: { subtotalPaise: true, discountPaise: true, taxPaise: true, totalAmountPaise: true },
        _count: { id: true },
      }),
      prisma.account.findUnique({ where: { accountCode: '5000' } }),
    ]);

    let ledgerCogsPaise = 0;
    if (cogsAcc) {
      const cogsSum = await prisma.journalLine.aggregate({
        where: { accountId: cogsAcc.id, journal: { status: 'POSTED' } },
        _sum: { debitPaise: true, creditPaise: true },
      });
      ledgerCogsPaise = Number(cogsSum._sum.debitPaise ?? 0n) - Number(cogsSum._sum.creditPaise ?? 0n);
    }

    const retailNetSales = Number(retailAgg._sum.subtotalPaise ?? 0n) - Number(retailAgg._sum.discountPaise ?? 0n);
    const wholesaleNetSales = Number(wholesaleAgg._sum.subtotalPaise ?? 0n) - Number(wholesaleAgg._sum.discountPaise ?? 0n);

    return {
      retail: {
        ordersCount: retailAgg._count.id,
        recognisedNetSalesPaise: retailNetSales,
        taxCollectedPaise: Number(retailAgg._sum.taxPaise ?? 0n),
      },
      wholesale: {
        ordersCount: wholesaleAgg._count.id,
        recognisedNetSalesPaise: wholesaleNetSales,
        taxCollectedPaise: Number(wholesaleAgg._sum.taxPaise ?? 0n),
      },
      ledgerCogsPaise,
      cogsCompleteness: ledgerCogsPaise > 0 ? 'LEDGER_BACKED' : 'INCOMPLETE_NO_POSTED_COGS',
    };
  }
}

export const financeValuationService = new FinanceValuationService();
