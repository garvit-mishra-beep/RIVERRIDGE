import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import {
  calculateDateRange,
  safePercentageChange,
  formatInr,
} from './dashboard.metrics';
import {
  DashboardSummaryDTO,
  SalesPerformancePointDTO,
  InventoryAllocationDTO,
  ProductionOverviewDTO,
  DashboardOrderRowDTO,
  OperationalAlertDTO,
  GlobalSearchResultDTO,
  PoolStockDTO,
} from '@riverridge/shared-types';

export interface AuthenticatedWorkerPrincipal {
  id: string;
  email: string;
  fullName: string;
  department: string;
  roles: Array<{ id: string; name: string }>;
  permissions: string[];
}

export class DashboardService {
  private hasPermission(worker: AuthenticatedWorkerPrincipal, code: string): boolean {
    if (worker.roles.some((r) => r.name === 'OWNER')) return true;
    return worker.permissions.includes(code);
  }

  /**
   * Retrieves unified dashboard summary with strict widget-level permission checks.
   * If a domain is not permitted for the worker, its corresponding metrics object is set to null.
   */
  async getDashboardSummary(
    worker: AuthenticatedWorkerPrincipal,
    query: { period?: string; startDate?: string; endDate?: string }
  ): Promise<DashboardSummaryDTO> {
    const range = calculateDateRange(query.period, query.startDate, query.endDate);
    const now = new Date();

    const canSales = this.hasPermission(worker, 'FINANCE_READ');
    const canInventory = this.hasPermission(worker, 'INVENTORY_READ');
    const canProduction = this.hasPermission(worker, 'MANUFACTURING_READ');
    const canProcurement = this.hasPermission(worker, 'PROCUREMENT_READ');
    const canQuality = this.hasPermission(worker, 'QUALITY_READ');
    const canAfterSales = this.hasPermission(worker, 'ORDERS_READ');

    // 1. Sales Summary (if permitted)
    let salesData = null;
    if (canSales) {
      const [
        retailCurrent,
        wholesaleCurrent,
        retailPrev,
        wholesalePrev,
      ] = await Promise.all([
        prisma.retailOrder.aggregate({
          where: {
            createdAt: { gte: range.startDate, lte: range.endDate },
            orderStatus: { not: 'CANCELLED' },
          },
          _sum: { totalAmountPaise: true },
          _count: { id: true },
        }),
        prisma.wholesaleOrder.aggregate({
          where: {
            createdAt: { gte: range.startDate, lte: range.endDate },
            orderStatus: { not: 'CANCELLED' },
          },
          _sum: { totalAmountPaise: true },
          _count: { id: true },
        }),
        prisma.retailOrder.aggregate({
          where: {
            createdAt: { gte: range.previousStartDate, lte: range.previousEndDate },
            orderStatus: { not: 'CANCELLED' },
          },
          _sum: { totalAmountPaise: true },
          _count: { id: true },
        }),
        prisma.wholesaleOrder.aggregate({
          where: {
            createdAt: { gte: range.previousStartDate, lte: range.previousEndDate },
            orderStatus: { not: 'CANCELLED' },
          },
          _sum: { totalAmountPaise: true },
          _count: { id: true },
        }),
      ]);

      const retailSalesPaise = Number(retailCurrent._sum.totalAmountPaise || 0n);
      const wholesaleSalesPaise = Number(wholesaleCurrent._sum.totalAmountPaise || 0n);
      const totalSalesPaise = retailSalesPaise + wholesaleSalesPaise;

      const prevRetailSalesPaise = Number(retailPrev._sum.totalAmountPaise || 0n);
      const prevWholesaleSalesPaise = Number(wholesalePrev._sum.totalAmountPaise || 0n);
      const prevTotalSalesPaise = prevRetailSalesPaise + prevWholesaleSalesPaise;

      const retailOrdersCount = retailCurrent._count.id;
      const wholesaleOrdersCount = wholesaleCurrent._count.id;
      const totalOrdersCount = retailOrdersCount + wholesaleOrdersCount;

      const prevOrdersCount = retailPrev._count.id + wholesalePrev._count.id;

      salesData = {
        retailSalesPaise,
        retailSalesInr: formatInr(retailSalesPaise),
        wholesaleSalesPaise,
        wholesaleSalesInr: formatInr(wholesaleSalesPaise),
        totalSalesPaise,
        totalSalesInr: formatInr(totalSalesPaise),
        retailOrdersCount,
        wholesaleOrdersCount,
        totalOrdersCount,
        previousPeriodSalesPaise: prevTotalSalesPaise,
        salesChangePercent: safePercentageChange(totalSalesPaise, prevTotalSalesPaise),
        previousPeriodOrdersCount: prevOrdersCount,
        ordersChangePercent: safePercentageChange(totalOrdersCount, prevOrdersCount),
      };
    }

    // 2. Inventory Summary (if permitted)
    let inventoryData = null;
    if (canInventory) {
      const [stockTotals, lowStockCount, outOfStockCount] = await Promise.all([
        prisma.stockPosition.aggregate({
          _sum: {
            saleableOnHand: true,
            available: true,
            reserved: true,
            committed: true,
          },
        }),
        prisma.stockPosition.count({
          where: { available: { gt: 0, lte: 10 } },
        }),
        prisma.stockPosition.count({
          where: { available: 0 },
        }),
      ]);

      inventoryData = {
        totalPhysicalStock: stockTotals._sum.saleableOnHand || 0,
        totalAvailableStock: stockTotals._sum.available || 0,
        totalReservedStock: stockTotals._sum.reserved || 0,
        totalCommittedStock: stockTotals._sum.committed || 0,
        lowStockSkuCount: lowStockCount,
        outOfStockSkuCount: outOfStockCount,
      };
    }

    // 3. Production Summary (if permitted)
    let productionData = null;
    if (canProduction) {
      const [activeBatches, batchTotals, delayedCount] = await Promise.all([
        prisma.manufacturingBatch.count({
          where: { status: { notIn: ['COMPLETED', 'CANCELLED'] } },
        }),
        prisma.manufacturingBatch.aggregate({
          where: { status: { notIn: ['COMPLETED', 'CANCELLED'] } },
          _sum: {
            plannedQuantity: true,
            completedQuantity: true,
            inputQuantity: true,
          },
        }),
        prisma.manufacturingBatch.count({
          where: {
            status: { notIn: ['COMPLETED', 'CANCELLED'] },
            productionOrder: { scheduledCompletionDate: { lt: now } },
          },
        }),
      ]);

      const planned = batchTotals._sum.plannedQuantity || 0;
      const completed = batchTotals._sum.completedQuantity || 0;
      const input = batchTotals._sum.inputQuantity || 0;
      const wip = Math.max(0, input - completed);

      productionData = {
        activeBatchesCount: activeBatches,
        totalPlannedQuantity: planned,
        totalCompletedQuantity: completed,
        totalWipQuantity: wip,
        delayedBatchesCount: delayedCount,
      };
    }

    // 4. Procurement Summary (if permitted)
    let procurementData = null;
    if (canProcurement) {
      const [openPos, overduePos, draftPos] = await Promise.all([
        prisma.purchaseOrder.count({
          where: { status: { in: ['APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED'] } },
        }),
        prisma.purchaseOrder.count({
          where: {
            status: { in: ['APPROVED', 'ISSUED', 'PARTIALLY_RECEIVED'] },
            expectedDeliveryDate: { lt: now },
          },
        }),
        prisma.purchaseOrder.count({
          where: { status: { in: ['DRAFT', 'PENDING_APPROVAL'] } },
        }),
      ]);

      procurementData = {
        openPurchaseOrdersCount: openPos,
        overdueDeliveriesCount: overduePos,
        awaitingApprovalCount: draftPos,
      };
    }

    // 5. Quality Summary (if permitted)
    let qualityData = null;
    if (canQuality) {
      const [passed, failed, pending] = await Promise.all([
        prisma.qualityInspection.count({
          where: { result: { in: ['PASS', 'CONDITIONAL_PASS'] } },
        }),
        prisma.qualityInspection.count({
          where: { result: 'FAIL' },
        }),
        prisma.qualityInspection.count({
          where: { inspectedQuantity: 0 },
        }),
      ]);

      const totalCompleted = passed + failed;
      const passRate = totalCompleted > 0 ? Math.round((passed / totalCompleted) * 1000) / 10 : null;

      qualityData = {
        pendingInspectionsCount: pending,
        passedInspectionsCount: passed,
        failedInspectionsCount: failed,
        passRatePercent: passRate,
      };
    }

    // 6. After-Sales Summary (if permitted)
    let afterSalesData = null;
    if (canAfterSales) {
      const [returnsCount, exchangesCount, cancellationsCount] = await Promise.all([
        prisma.returnRequest.count({
          where: { returnType: 'RETURN_FOR_REFUND', status: 'REQUESTED' },
        }),
        prisma.returnRequest.count({
          where: { returnType: 'EXCHANGE', status: 'REQUESTED' },
        }),
        prisma.retailOrder.count({
          where: { notes: { contains: '[CANCELLATION_REQUEST_PENDING]' } },
        }),
      ]);

      afterSalesData = {
        pendingReturnsCount: returnsCount,
        pendingExchangesCount: exchangesCount,
        pendingCancellationsCount: cancellationsCount,
      };
    }

    return {
      period: range.period,
      startDate: range.startDate.toISOString(),
      endDate: range.endDate.toISOString(),
      sales: salesData,
      inventory: inventoryData,
      production: productionData,
      procurement: procurementData,
      quality: qualityData,
      afterSales: afterSalesData,
    };
  }

  /**
   * Retrieves time-series sales performance aggregated by day/week.
   */
  async getSalesPerformance(
    worker: AuthenticatedWorkerPrincipal,
    query: { period?: string; startDate?: string; endDate?: string }
  ): Promise<SalesPerformancePointDTO[]> {
    if (!this.hasPermission(worker, 'FINANCE_READ')) {
      throw new Error('FORBIDDEN_FINANCE_ACCESS');
    }

    const range = calculateDateRange(query.period, query.startDate, query.endDate);

    const [retailOrders, wholesaleOrders] = await Promise.all([
      prisma.retailOrder.findMany({
        where: {
          createdAt: { gte: range.startDate, lte: range.endDate },
          orderStatus: { not: 'CANCELLED' },
        },
        select: { createdAt: true, totalAmountPaise: true },
      }),
      prisma.wholesaleOrder.findMany({
        where: {
          createdAt: { gte: range.startDate, lte: range.endDate },
          orderStatus: { not: 'CANCELLED' },
        },
        select: { createdAt: true, totalAmountPaise: true },
      }),
    ]);

    // Aggregate by day
    const dayMap = new Map<string, { retailPaise: number; wholesalePaise: number; retailCount: number; wholesaleCount: number }>();

    for (const r of retailOrders) {
      const d = r.createdAt.toISOString().slice(0, 10);
      const curr = dayMap.get(d) || { retailPaise: 0, wholesalePaise: 0, retailCount: 0, wholesaleCount: 0 };
      curr.retailPaise += Number(r.totalAmountPaise);
      curr.retailCount += 1;
      dayMap.set(d, curr);
    }

    for (const w of wholesaleOrders) {
      const d = w.createdAt.toISOString().slice(0, 10);
      const curr = dayMap.get(d) || { retailPaise: 0, wholesalePaise: 0, retailCount: 0, wholesaleCount: 0 };
      curr.wholesalePaise += Number(w.totalAmountPaise);
      curr.wholesaleCount += 1;
      dayMap.set(d, curr);
    }

    // Sort chronologically
    const sortedDays = Array.from(dayMap.keys()).sort();
    return sortedDays.map((d) => {
      const data = dayMap.get(d)!;
      const totalPaise = data.retailPaise + data.wholesalePaise;
      return {
        date: d,
        retailSalesPaise: data.retailPaise,
        retailSalesInr: formatInr(data.retailPaise),
        wholesaleSalesPaise: data.wholesalePaise,
        wholesaleSalesInr: formatInr(data.wholesalePaise),
        totalSalesPaise: totalPaise,
        totalSalesInr: formatInr(totalPaise),
        retailOrders: data.retailCount,
        wholesaleOrders: data.wholesaleCount,
      };
    });
  }

  /**
   * Retrieves 3-pool inventory allocation and exception summaries without double counting.
   */
  async getInventoryAllocation(worker: AuthenticatedWorkerPrincipal): Promise<InventoryAllocationDTO> {
    if (!this.hasPermission(worker, 'INVENTORY_READ')) {
      throw new Error('FORBIDDEN_INVENTORY_ACCESS');
    }

    const [poolPositions, warehousePositions, lowStockSkus, outOfStockSkus] = await Promise.all([
      prisma.stockPosition.groupBy({
        by: ['pool'],
        _sum: {
          saleableOnHand: true,
          reserved: true,
          committed: true,
          available: true,
        },
      }),
      prisma.stockPosition.groupBy({
        by: ['warehouseId'],
        _sum: {
          saleableOnHand: true,
          available: true,
        },
      }),
      prisma.stockPosition.findMany({
        where: { available: { gt: 0, lte: 10 } },
        take: 5,
        orderBy: { available: 'asc' },
        include: {
          variant: {
            include: { product: true },
          },
        },
      }),
      prisma.stockPosition.findMany({
        where: { available: 0 },
        take: 5,
        include: {
          variant: {
            include: { product: true },
          },
        },
      }),
    ]);

    const emptyPool: PoolStockDTO = { onHand: 0, reserved: 0, committed: 0, available: 0 };
    const poolMap = new Map<string, PoolStockDTO>();

    for (const p of poolPositions) {
      poolMap.set(p.pool, {
        onHand: p._sum.saleableOnHand || 0,
        reserved: p._sum.reserved || 0,
        committed: p._sum.committed || 0,
        available: p._sum.available || 0,
      });
    }

    const online = poolMap.get('ONLINE') || emptyPool;
    const wholesale = poolMap.get('WHOLESALE') || emptyPool;
    const shared = poolMap.get('SHARED') || emptyPool;

    // Total physical stock is exact sum of the 3 segregated pools
    const totalPhysical = online.onHand + wholesale.onHand + shared.onHand;
    const totalAvail = online.available + wholesale.available + shared.available;
    const totalRes = online.reserved + wholesale.reserved + shared.reserved;
    const totalCom = online.committed + wholesale.committed + shared.committed;

    const warehouses = await prisma.warehouse.findMany();
    const whData = warehouses.map((wh) => {
      const match = warehousePositions.find((wp) => wp.warehouseId === wh.id);
      return {
        code: wh.code,
        name: wh.name,
        available: match?._sum?.available || 0,
        onHand: match?._sum?.saleableOnHand || 0,
      };
    });

    return {
      online,
      wholesale,
      shared,
      totalPhysicalStock: totalPhysical,
      totalAvailableStock: totalAvail,
      totalReservedStock: totalRes,
      totalCommittedStock: totalCom,
      warehouses: whData,
      exceptions: {
        lowStock: lowStockSkus.map((s) => ({
          sku: s.variant.sku,
          name: `${s.variant.product.name} (${s.variant.size})`,
          available: s.available,
        })),
        outOfStock: outOfStockSkus.map((s) => ({
          sku: s.variant.sku,
          name: `${s.variant.product.name} (${s.variant.size})`,
        })),
      },
    };
  }

  /**
   * Retrieves active production batches and stage completion.
   */
  async getProductionOverview(worker: AuthenticatedWorkerPrincipal): Promise<ProductionOverviewDTO> {
    if (!this.hasPermission(worker, 'MANUFACTURING_READ')) {
      throw new Error('FORBIDDEN_PRODUCTION_ACCESS');
    }

    const now = new Date();
    const batches = await prisma.manufacturingBatch.findMany({
      where: { status: { notIn: ['COMPLETED', 'CANCELLED'] } },
      take: 10,
      orderBy: { createdAt: 'desc' },
      include: {
        variant: {
          include: { product: true },
        },
        productionOrder: true,
        route: {
          include: {
            stages: {
              orderBy: { stageNumber: 'asc' },
            },
          },
        },
      },
    });

    const activeList = batches.map((b) => {
      const isDelayed = b.productionOrder.scheduledCompletionDate < now;
      const wip = Math.max(0, b.inputQuantity - b.completedQuantity);
      const stages = b.route?.stages || [];
      const currentIdx = stages.findIndex((s) => s.stageName === b.currentStage);

      return {
        id: b.id,
        batchNumber: b.batchNumber,
        productName: b.variant.product.name,
        sku: b.variant.sku,
        plannedQuantity: b.plannedQuantity,
        completedQuantity: b.completedQuantity,
        wipQuantity: wip,
        currentStage: b.currentStage,
        routeName: b.route?.name || 'Configured Route',
        routeStages: stages.map((s, idx) => ({
          stageNumber: s.stageNumber,
          stageName: s.stageName,
          isCompleted: currentIdx >= 0 ? idx < currentIdx : false,
          isCurrent: s.stageName === b.currentStage,
        })),
        targetDate: b.productionOrder.scheduledCompletionDate.toISOString().slice(0, 10),
        status: isDelayed ? ('DELAYED' as const) : ('ON_TRACK' as const),
      };
    });

    const totalPlanned = activeList.reduce((acc, curr) => acc + curr.plannedQuantity, 0);
    const totalCompleted = activeList.reduce((acc, curr) => acc + curr.completedQuantity, 0);
    const totalWip = activeList.reduce((acc, curr) => acc + curr.wipQuantity, 0);

    return {
      activeBatches: activeList,
      totalPlanned,
      totalCompleted,
      totalWip,
    };
  }

  /**
   * Retrieves recent orders across Retail and Wholesale channels.
   */
  async getRecentOrders(
    worker: AuthenticatedWorkerPrincipal,
    limit = 10
  ): Promise<DashboardOrderRowDTO[]> {
    if (!this.hasPermission(worker, 'ORDERS_READ') && !this.hasPermission(worker, 'DASHBOARD_VIEW')) {
      throw new Error('FORBIDDEN_ORDERS_ACCESS');
    }

    const half = Math.ceil(limit / 2);
    const canViewCustomerDetails = this.hasPermission(worker, 'CUSTOMER_READ');
    const canViewWholesaleDetails = this.hasPermission(worker, 'WHOLESALE_READ');

    const [retail, wholesale] = await Promise.all([
      prisma.retailOrder.findMany({
        take: half,
        orderBy: { createdAt: 'desc' },
        include: { customer: true },
      }),
      prisma.wholesaleOrder.findMany({
        take: half,
        orderBy: { createdAt: 'desc' },
        include: { buyer: true },
      }),
    ]);

    const rows: DashboardOrderRowDTO[] = [];

    for (const r of retail) {
      const paise = Number(r.totalAmountPaise);
      const custName = canViewCustomerDetails
        ? `${r.customer.firstName} ${r.customer.lastName}`
        : `Patron #${r.customer.id.slice(0, 6)}`;

      rows.push({
        id: r.id,
        orderNumber: r.orderNumber,
        orderType: 'RETAIL',
        date: r.createdAt.toISOString().slice(0, 10),
        customerOrBuyer: custName,
        amountPaise: paise,
        amountInr: formatInr(paise),
        status: r.orderStatus,
        paymentStatus: r.paymentStatus,
      });
    }

    for (const w of wholesale) {
      const paise = Number(w.totalAmountPaise);
      const buyerName = canViewWholesaleDetails ? w.buyer.businessName : 'Wholesale Partner';

      rows.push({
        id: w.id,
        orderNumber: w.orderNumber,
        orderType: 'WHOLESALE',
        date: w.createdAt.toISOString().slice(0, 10),
        customerOrBuyer: buyerName,
        amountPaise: paise,
        amountInr: formatInr(paise),
        status: w.orderStatus,
        paymentStatus: w.paymentStatus,
      });
    }

    return rows.sort((a, b) => b.date.localeCompare(a.date)).slice(0, limit);
  }

  /**
   * Retrieves unified operational alerts according to worker permissions.
   * Marks acknowledged alerts based on worker audit records without mutating underlying domain state.
   */
  async getOperationalAlerts(worker: AuthenticatedWorkerPrincipal): Promise<OperationalAlertDTO[]> {
    const alerts: OperationalAlertDTO[] = [];
    const now = new Date();
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const ackLogs = await prisma.auditLog.findMany({
      where: {
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'OPERATIONAL_ALERT_ACKNOWLEDGED',
        resourceType: 'OperationalAlert',
        timestamp: { gte: since },
      },
      select: { resourceId: true },
    });
    const acknowledgedIds = new Set(ackLogs.map((l) => l.resourceId));

    // Inventory Alerts
    if (this.hasPermission(worker, 'INVENTORY_READ')) {
      const oosCount = await prisma.stockPosition.count({ where: { available: 0 } });
      if (oosCount > 0) {
        alerts.push({
          id: 'ALERT-INV-OOS',
          domain: 'INVENTORY',
          severity: 'CRITICAL',
          title: 'Out of Stock Positions Detected',
          description: `${oosCount} finished goods SKU positions currently report zero available inventory.`,
          timestamp: now.toISOString(),
          actionUrl: '/inventory',
          acknowledged: acknowledgedIds.has('ALERT-INV-OOS'),
        });
      }
    }

    // Manufacturing Alerts
    if (this.hasPermission(worker, 'MANUFACTURING_READ')) {
      const delayedBatches = await prisma.manufacturingBatch.count({
        where: {
          status: { notIn: ['COMPLETED', 'CANCELLED'] },
          productionOrder: { scheduledCompletionDate: { lt: now } },
        },
      });
      if (delayedBatches > 0) {
        alerts.push({
          id: 'ALERT-MFG-DELAY',
          domain: 'PRODUCTION',
          severity: 'WARNING',
          title: 'Manufacturing Batches Behind Schedule',
          description: `${delayedBatches} active factory production batches have exceeded scheduled completion targets.`,
          timestamp: now.toISOString(),
          actionUrl: '/manufacturing',
          acknowledged: acknowledgedIds.has('ALERT-MFG-DELAY'),
        });
      }
    }

    // Quality Alerts
    if (this.hasPermission(worker, 'QUALITY_READ')) {
      const pendingQC = await prisma.qualityInspection.count({
        where: { inspectedQuantity: 0 },
      });
      if (pendingQC > 0) {
        alerts.push({
          id: 'ALERT-QC-PENDING',
          domain: 'QUALITY',
          severity: 'INFO',
          title: 'Pending Quality Inspections',
          description: `${pendingQC} lots or finished garment units are staged for quality inspection.`,
          timestamp: now.toISOString(),
          actionUrl: '/quality',
          acknowledged: acknowledgedIds.has('ALERT-QC-PENDING'),
        });
      }
    }

    // After-Sales Alerts
    if (this.hasPermission(worker, 'ORDERS_READ')) {
      const pendingReturns = await prisma.returnRequest.count({
        where: { status: 'REQUESTED' },
      });
      if (pendingReturns > 0) {
        alerts.push({
          id: 'ALERT-RET-PENDING',
          domain: 'AFTER_SALES',
          severity: 'WARNING',
          title: 'Customer After-Sales Requests Pending Review',
          description: `${pendingReturns} returns or exchanges require review and courier inspection disposition.`,
          timestamp: now.toISOString(),
          actionUrl: '/orders',
          acknowledged: acknowledgedIds.has('ALERT-RET-PENDING'),
        });
      }
    }

    return alerts;
  }

  /**
   * Performs permission-scoped global search across permitted models.
   */
  async searchWorkspace(
    worker: AuthenticatedWorkerPrincipal,
    query: string,
    limit = 10
  ): Promise<GlobalSearchResultDTO[]> {
    const q = query.trim();
    if (q.length < 2) return [];

    const results: GlobalSearchResultDTO[] = [];

    // 1. Products & SKUs (if CATALOG_READ)
    if (this.hasPermission(worker, 'CATALOG_READ')) {
      const products = await prisma.product.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { slug: { contains: q, mode: 'insensitive' } },
          ],
        },
        include: { category: true },
        take: limit,
      });
      for (const p of products) {
        results.push({
          domain: 'Catalog',
          id: p.id,
          title: p.name,
          subtitle: `Slug: ${p.slug} (${p.category.name})`,
          status: p.status,
          url: `/products`,
        });
      }
    }

    // 2. Retail Orders (if ORDERS_READ)
    if (this.hasPermission(worker, 'ORDERS_READ')) {
      const orders = await prisma.retailOrder.findMany({
        where: {
          orderNumber: { contains: q, mode: 'insensitive' },
        },
        take: limit,
      });
      for (const o of orders) {
        results.push({
          domain: 'Retail Order',
          id: o.id,
          title: o.orderNumber,
          subtitle: `Status: ${o.orderStatus} • Total: ${formatInr(o.totalAmountPaise)}`,
          status: o.orderStatus,
          url: `/orders`,
        });
      }
    }

    // 3. Manufacturing Batches (if MANUFACTURING_READ)
    if (this.hasPermission(worker, 'MANUFACTURING_READ')) {
      const batches = await prisma.manufacturingBatch.findMany({
        where: {
          batchNumber: { contains: q, mode: 'insensitive' },
        },
        take: limit,
        include: { variant: { include: { product: true } } },
      });
      for (const b of batches) {
        results.push({
          domain: 'Production',
          id: b.id,
          title: b.batchNumber,
          subtitle: `${b.variant.product.name} (Stage: ${b.currentStage})`,
          status: b.status,
          url: `/manufacturing`,
        });
      }
    }

    return results.slice(0, limit);
  }

  /**
   * Acknowledges an operational alert with permission enforcement, idempotency, and audit trail.
   * Explicitly preserves underlying operational state (stock/production/QC/returns remain intact).
   */
  async acknowledgeAlert(
    worker: AuthenticatedWorkerPrincipal,
    alertId: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<boolean> {
    const signalPermMap: Record<string, string> = {
      'ALERT-INV-OOS': 'INVENTORY_READ',
      'ALERT-MFG-DELAY': 'MANUFACTURING_READ',
      'ALERT-QC-PENDING': 'QUALITY_READ',
      'ALERT-RET-PENDING': 'ORDERS_READ',
    };

    const requiredPerm = signalPermMap[alertId];
    if (requiredPerm) {
      if (!this.hasPermission(worker, requiredPerm)) {
        throw new Error('FORBIDDEN_ALERT_ACCESS');
      }
    } else {
      // Check persisted operational_alerts table if UUID
      const dbAlert = await prisma.operationalAlert.findUnique({ where: { id: alertId } }).catch(() => null);
      if (!dbAlert) {
        throw new Error('ALERT_NOT_FOUND');
      }
      if (!dbAlert.isRead) {
        await prisma.operationalAlert.update({
          where: { id: alertId },
          data: { isRead: true, readAt: new Date() },
        });
      }
    }

    // Idempotent audit check within last 24h for this worker+alert
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const existingAck = await prisma.auditLog.findFirst({
      where: {
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'OPERATIONAL_ALERT_ACKNOWLEDGED',
        resourceType: 'OperationalAlert',
        resourceId: alertId,
        timestamp: { gte: since },
      },
    });

    if (!existingAck) {
      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: worker.id,
        action: 'OPERATIONAL_ALERT_ACKNOWLEDGED',
        resourceType: 'OperationalAlert',
        resourceId: alertId,
        details: {
          workerEmployeeCode: worker.email,
          underlyingStateMutated: false,
        },
        ipAddress,
        userAgent,
      });
    }

    return true;
  }
}
