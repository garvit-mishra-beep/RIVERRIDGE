import { prisma } from '../../lib/prisma';
import { financeCoreService } from '../finance/finance-core.service';
import { financeValuationService } from '../finance/finance-valuation.service';

export const METRIC_REGISTRY = [
  {
    id: 'RECOGNISED_NET_REVENUE',
    name: 'Recognised Net Revenue',
    sourceTables: ['retail_orders', 'wholesale_orders'],
    includedStatuses: ['DISPATCHED', 'DELIVERED'],
    taxTreatment: 'EXCLUDES_TAX',
    formula: 'SUM(subtotal_paise - discount_paise)',
  },
  {
    id: 'GROSS_ORDER_VALUE',
    name: 'Gross Order Value (Incl. Tax)',
    sourceTables: ['retail_orders', 'wholesale_orders'],
    excludedStatuses: ['CANCELLED', 'DRAFT'],
    taxTreatment: 'INCLUDES_TAX',
    formula: 'SUM(total_amount_paise)',
  },
  {
    id: 'HYBRID_AVAILABLE_STOCK',
    name: 'Hybrid 3-Pool Physical Available Stock',
    sourceTables: ['stock_positions'],
    formula: 'SUM(available) across ONLINE + WHOLESALE + SHARED (SHARED counted once)',
  },
  {
    id: 'FIRST_PASS_YIELD',
    name: 'Manufacturing First-Pass Yield (%)',
    sourceTables: ['quality_inspections'],
    formula: 'SUM(approved_quantity) / SUM(inspected_quantity) * 100',
  },
];

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? '' : String(value);
  const needsFormulaNeutralization = /^[=+\-@\t\r]/.test(str);
  const safe = needsFormulaNeutralization ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export class AnalyticsService {
  async getExecutiveDashboard(includeFinance: boolean) {
    const [
      retailOrders,
      wholesaleOrders,
      stockAgg,
      lowStockCount,
      qcAgg,
      activeBatches,
      poCount,
      valuation,
      statements,
      receivables,
      payables,
    ] = await Promise.all([
      prisma.retailOrder.aggregate({
        where: { orderStatus: { not: 'CANCELLED' } },
        _sum: { totalAmountPaise: true, subtotalPaise: true, discountPaise: true },
        _count: { id: true },
      }),
      prisma.wholesaleOrder.aggregate({
        where: { orderStatus: { notIn: ['DRAFT', 'CANCELLED'] } },
        _sum: { totalAmountPaise: true, subtotalPaise: true, discountPaise: true },
        _count: { id: true },
      }),
      prisma.stockPosition.aggregate({ _sum: { saleableOnHand: true, available: true, reserved: true, committed: true } }),
      prisma.stockPosition.count({ where: { available: { lte: 5 } } }),
      prisma.qualityInspection.aggregate({
        where: { inspectionType: 'FINAL_FINISHED_GOODS' },
        _sum: { inspectedQuantity: true, approvedQuantity: true, rejectedQuantity: true, reworkQuantity: true },
      }),
      prisma.manufacturingBatch.count({ where: { status: 'IN_PROGRESS' } }),
      prisma.purchaseOrder.count({ where: { status: { in: ['APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED'] } } }),
      includeFinance ? financeValuationService.getInventoryValuation() : Promise.resolve(null),
      includeFinance ? financeCoreService.getFinancialStatements() : Promise.resolve(null),
      includeFinance ? financeValuationService.getReceivablesAndAgeing() : Promise.resolve(null),
      includeFinance ? financeValuationService.getPayablesAndAgeing() : Promise.resolve(null),
    ]);

    const qcInspected = qcAgg._sum.inspectedQuantity ?? 0;
    const qcApproved = qcAgg._sum.approvedQuantity ?? 0;
    const firstPassYield = qcInspected > 0 ? Math.round((qcApproved / qcInspected) * 10000) / 100 : 0;

    const insights: Array<{ id: string; severity: 'INFO' | 'WARN'; title: string; rule: string; detail: string }> = [];
    if (lowStockCount > 0) {
      insights.push({
        id: 'INS-LOW-STOCK',
        severity: 'WARN',
        title: `${lowStockCount} SKU-pool positions at or below 5 units`,
        rule: 'stock_positions.available <= 5',
        detail: 'Review MRP replenishment recommendations in /planning.',
      });
    }
    if (receivables && receivables.buckets.over90DaysPaise > 0) {
      insights.push({
        id: 'INS-AR-90',
        severity: 'WARN',
        title: 'Wholesale receivables overdue > 90 days',
        rule: 'wholesale_orders overdue > 90d',
        detail: `${receivables.buckets.over90DaysPaise} paise overdue > 90 days; review credit exposure.`,
      });
    }
    if (statements && statements.profitAndLoss.cogsPaise === 0) {
      insights.push({
        id: 'INS-COGS-COMPLETENESS',
        severity: 'INFO',
        title: 'General Ledger COGS is 0 paise',
        rule: 'Account 5000 posted balance == 0',
        detail: 'Historical seeded orders predate Phase 16 ledger postings; new dispatches post COGS.',
      });
    }

    return {
      metricRegistry: METRIC_REGISTRY,
      commercial: {
        retailOrdersCount: retailOrders._count.id,
        retailGrossOrderValuePaise: Number(retailOrders._sum.totalAmountPaise ?? 0n),
        wholesaleOrdersCount: wholesaleOrders._count.id,
        wholesaleGrossOrderValuePaise: Number(wholesaleOrders._sum.totalAmountPaise ?? 0n),
      },
      inventory: {
        totalPhysicalAvailableUnits: stockAgg._sum.available ?? 0,
        totalReservedUnits: stockAgg._sum.reserved ?? 0,
        totalCommittedUnits: stockAgg._sum.committed ?? 0,
        lowStockPositionsCount: lowStockCount,
      },
      manufacturingAndQuality: {
        activeBatches,
        openPurchaseOrders: poCount,
        finalInspectedUnits: qcInspected,
        finalApprovedUnits: qcApproved,
        firstPassYieldPercent: firstPassYield,
      },
      finance: includeFinance
        ? {
            profitAndLoss: statements?.profitAndLoss ?? null,
            balanceSheet: statements?.balanceSheet ?? null,
            valuation,
            totalReceivablesPaise: receivables?.totalReceivablesPaise ?? 0,
            totalPayablesPaise: payables?.totalPayablesPaise ?? 0,
          }
        : null,
      insights,
    };
  }

  async exportTrialBalanceCsv(): Promise<string> {
    const tb = await financeCoreService.getTrialBalance();
    const header = ['Account Code', 'Account Name', 'Category', 'Period Debit (Paise)', 'Period Credit (Paise)', 'Closing Debit (Paise)', 'Closing Credit (Paise)'];
    const lines = [header.map(escapeCsvCell).join(',')];
    for (const r of tb.rows) {
      lines.push(
        [
          r.accountCode,
          r.name,
          r.category,
          r.periodDebitPaise,
          r.periodCreditPaise,
          r.closingDebitPaise,
          r.closingCreditPaise,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
    }
    return lines.join('\n');
  }
}

export const analyticsService = new AnalyticsService();
