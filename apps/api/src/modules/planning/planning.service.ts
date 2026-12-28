import { Prisma } from '@prisma/client';
import { randomUUID, createHash } from 'node:crypto';
import { prisma } from '../../lib/prisma';
import { engineeringService } from '../engineering/engineering.service';
import { materialCoreService } from '../raw-materials/material-core.service';

function makeErr(statusCode: number, code: string, message: string) {
  return Object.assign(new Error(message), { statusCode, code });
}

export class PlanningService {
  async getDashboard(includeCosts: boolean) {
    const [
      openProdOrders,
      releasedProdOrders,
      proposedRecs,
      awaitingApprovalRuns,
      approvedRuns,
      operationalMachines,
      shiftCalendars,
      unfulfilledRetailItems,
      unfulfilledWholesaleItems,
    ] = await Promise.all([
      prisma.productionOrder.count({ where: { status: { in: ['PLANNED', 'APPROVED', 'IN_PROGRESS'] } } }),
      prisma.productionOrder.count({ where: { status: 'APPROVED', releasedAt: { not: null } } }),
      prisma.productionRecommendation.findMany({ where: { status: { in: ['PROPOSED', 'OVERRIDDEN'] } } }),
      prisma.planningRun.count({ where: { status: 'CALCULATED', isScenario: false } }),
      prisma.planningRun.count({ where: { status: 'APPROVED', isScenario: false } }),
      prisma.machine.count({ where: { status: 'OPERATIONAL' } }),
      prisma.shiftCalendar.count({ where: { isActive: true } }),
      prisma.orderItem.aggregate({
        where: { order: { orderStatus: { in: ['CONFIRMED', 'PROCESSING'] }, fulfilmentStatus: { in: ['UNFULFILLED', 'PARTIALLY_FULFILLED'] } } },
        _sum: { quantity: true },
      }),
      prisma.wholesaleOrderItem.aggregate({
        where: { order: { orderStatus: { in: ['CONFIRMED', 'ALLOCATED', 'PROCESSING'] }, fulfilmentStatus: { in: ['UNFULFILLED', 'PARTIALLY_FULFILLED'] } } },
        _sum: { quantityOrdered: true, quantityFulfilled: true, quantityCancelled: true },
      }),
    ]);

    const recommendedQty = proposedRecs.reduce((s, r) => s + r.proposedQuantity, 0);
    const materialConstrained = proposedRecs.filter((r) => !r.materialFeasible).length;
    const capacityConstrained = proposedRecs.filter((r) => !r.capacityFeasible).length;
    const totalEstimatedCostPaise = proposedRecs.reduce((s, r) => s + Number(r.estimatedCostPaise), 0);

    return {
      unfulfilledRetailDemand: unfulfilledRetailItems._sum.quantity ?? 0,
      unfulfilledWholesaleDemand: Math.max(
        0,
        (unfulfilledWholesaleItems._sum?.quantityOrdered ?? 0) -
          (unfulfilledWholesaleItems._sum?.quantityFulfilled ?? 0) -
          (unfulfilledWholesaleItems._sum?.quantityCancelled ?? 0)
      ),
      openProductionOrders: openProdOrders,
      releasedProductionOrders: releasedProdOrders,
      recommendedProductionQuantity: recommendedQty,
      materialConstrainedCount: materialConstrained,
      capacityConstrainedCount: capacityConstrained,
      plansAwaitingApproval: awaitingApprovalRuns,
      approvedPlans: approvedRuns,
      operationalMachines,
      activeShiftCalendars: shiftCalendars,
      estimatedPlannedCostPaise: includeCosts ? totalEstimatedCostPaise : null,
    };
  }

  /**
   * Aggregates confirmed retail + wholesale demand, deduplicates against 3-pool finished goods
   * inventory (counting SHARED once) and firm open production orders, and computes 30-day velocity.
   */
  async getDemandAndNetting(horizonDays = 30) {
    const since30d = new Date(Date.now() - 30 * 86400000);
    const variants = await prisma.productVariant.findMany({
      where: { status: 'PUBLISHED' },
      take: 120,
      include: { product: { select: { id: true, name: true, slug: true } } },
    });
    const [retailDemand, wholesaleDemand, velocityItems, stockPositions, openProdOrders] = await Promise.all([
      prisma.orderItem.groupBy({
        by: ['variantId'],
        where: {
          order: {
            orderStatus: { in: ['CONFIRMED', 'PROCESSING'] },
            fulfilmentStatus: { in: ['UNFULFILLED', 'PARTIALLY_FULFILLED'] },
          },
        },
        _sum: { quantity: true },
      }),
      prisma.wholesaleOrderItem.groupBy({
        by: ['variantId'],
        where: { order: { orderStatus: { in: ['CONFIRMED', 'ALLOCATED', 'PROCESSING'] }, fulfilmentStatus: { in: ['UNFULFILLED', 'PARTIALLY_FULFILLED'] } } },
        _sum: { quantityOrdered: true, quantityFulfilled: true, quantityCancelled: true },
      }),
      prisma.orderItem.groupBy({
        by: ['variantId'],
        where: { order: { createdAt: { gte: since30d }, orderStatus: { not: 'CANCELLED' } } },
        _sum: { quantity: true },
      }),
      prisma.stockPosition.findMany({
        select: { variantId: true, pool: true, available: true, lowStockThreshold: true },
      }),
      prisma.productionOrder.groupBy({
        by: ['variantId'],
        where: { status: { in: ['PLANNED', 'APPROVED', 'IN_PROGRESS'] } },
        _sum: { plannedQuantity: true, completedQuantity: true },
      }),
    ]);

    const retailMap = new Map(retailDemand.map((r) => [r.variantId, r._sum.quantity ?? 0]));
    const wholesaleMap = new Map(
      wholesaleDemand.map((w) => [
        w.variantId,
        Math.max(0, (w._sum?.quantityOrdered ?? 0) - (w._sum?.quantityFulfilled ?? 0) - (w._sum?.quantityCancelled ?? 0)),
      ])
    );
    const velMap = new Map(velocityItems.map((v) => [v.variantId, v._sum.quantity ?? 0]));
    const openProdMap = new Map(
      openProdOrders.map((p) => [p.variantId, Math.max(0, (p._sum.plannedQuantity ?? 0) - (p._sum.completedQuantity ?? 0))])
    );

    const stockByVar = new Map<string, { online: number; wholesale: number; shared: number; threshold: number }>();
    for (const sp of stockPositions) {
      const cur = stockByVar.get(sp.variantId) ?? { online: 0, wholesale: 0, shared: 0, threshold: 10 };
      if (sp.pool === 'ONLINE') cur.online += sp.available;
      else if (sp.pool === 'WHOLESALE') cur.wholesale += sp.available;
      else if (sp.pool === 'SHARED') cur.shared += sp.available;
      cur.threshold = Math.max(cur.threshold, sp.lowStockThreshold);
      stockByVar.set(sp.variantId, cur);
    }

    return variants.map((v) => {
      const rDem = retailMap.get(v.id) ?? 0;
      const wDem = wholesaleMap.get(v.id) ?? 0;
      const st = stockByVar.get(v.id) ?? { online: 0, wholesale: 0, shared: 0, threshold: 10 };
      const firmProd = openProdMap.get(v.id) ?? 0;
      const vel30d = velMap.get(v.id) ?? 0;

      // Online-first shared pool allocation (shared counted exactly once!)
      const onlineCovered = Math.min(rDem, st.online + st.shared);
      const sharedUsedByOnline = Math.max(0, onlineCovered - st.online);
      const remainingShared = Math.max(0, st.shared - sharedUsedByOnline);
      const wholesaleCovered = Math.min(wDem, st.wholesale + remainingShared);

      const uncoveredOnline = Math.max(0, rDem - onlineCovered);
      const uncoveredWholesale = Math.max(0, wDem - wholesaleCovered);
      const replenishmentTarget = Math.max(st.threshold, Math.ceil((vel30d / 30) * horizonDays * 0.5));
      const totalCurrentSupply = st.online + st.wholesale + st.shared;
      const netRequirement = Math.max(0, uncoveredOnline + uncoveredWholesale + replenishmentTarget - firmProd - Math.max(0, totalCurrentSupply - onlineCovered - wholesaleCovered));

      return {
        variantId: v.id,
        sku: v.sku,
        productId: v.productId,
        productName: v.product.name,
        size: v.size,
        color: v.color,
        retailDemand: rDem,
        wholesaleDemand: wDem,
        onlineStock: st.online,
        wholesaleStock: st.wholesale,
        sharedStock: st.shared,
        firmOpenProduction: firmProd,
        velocity30d: vel30d,
        uncoveredDemand: uncoveredOnline + uncoveredWholesale,
        netRequirement,
      };
    });
  }

  /**
   * Executes an explainable planning run (or isolated what-if scenario) with BOM/MRP resolution
   * and capacity feasibility evaluation.
   */
  async executePlanningRun(
    data: {
      horizonDays: number;
      lotMultiple: number;
      isScenario: boolean;
      scenarioName?: string | null;
      scenarioOverrides?: { demandMultiplier?: number; capacityMultiplier?: number; includeDraftReplenishment?: boolean };
    },
    workerId: string
  ) {
    const demandList = await this.getDemandAndNetting(data.horizonDays);
    const demandMult = data.scenarioOverrides?.demandMultiplier ?? 1;
    const capMult = data.scenarioOverrides?.capacityMultiplier ?? 1;

    const capacityOverview = await this.getCapacityOverview();
    const totalAvailMinutes = Math.round(capacityOverview.totalAvailableMinutes * capMult);

    const startDate = new Date();
    const endDate = new Date(startDate.getTime() + data.horizonDays * 86400000);

    const candidates = demandList
      .map((d) => {
        const adjNet = Math.ceil(d.netRequirement * demandMult);
        return { ...d, adjustedNet: adjNet };
      })
      .filter((d) => d.adjustedNet > 0)
      .slice(0, 25);

    const recsPreview: any[] = [];
    let totalRecUnits = 0;
    let totalEstCost = 0;
    let remainingCapMinutes = totalAvailMinutes;

    for (const c of candidates) {
      const lotQty = Math.ceil(c.adjustedNet / data.lotMultiple) * data.lotMultiple;
      const bom = await prisma.bOM.findFirst({
        where: { productId: c.productId, versions: { some: { status: 'APPROVED' } } },
        include: { versions: { where: { status: 'APPROVED' }, orderBy: { versionNumber: 'desc' }, take: 1 } },
      });
      const bomVer = bom?.versions[0] ?? null;

      let materialFeasible = Boolean(bomVer);
      let estCostPaise = 0;
      const blockers: string[] = [];

      if (!bomVer) {
        blockers.push('Missing approved BOM version');
      } else {
        const [exp, cost] = await Promise.all([
          engineeringService.explodeBom(bomVer.id, lotQty, c.variantId),
          engineeringService.calculateCostSheet(bomVer.id, lotQty, false),
        ]);
        estCostPaise = cost.totalCostPaise;
        const shortages = exp.requirements.filter((r) => r.indicativeShortage > 0);
        if (shortages.length > 0) {
          materialFeasible = false;
          blockers.push(`Material shortage: ${shortages.map((s) => `${s.materialCode} (-${s.indicativeShortage} ${s.uom})`).join(', ')}`);
        }
      }

      const estMinutesNeeded = lotQty * 15; // 15 SAM baseline per garment if route not linked
      const capacityFeasible = remainingCapMinutes >= estMinutesNeeded;
      if (capacityFeasible) remainingCapMinutes -= estMinutesNeeded;
      else blockers.push(`Insufficient machine/shift capacity (needed ${estMinutesNeeded}m, remaining ${remainingCapMinutes}m)`);

      totalRecUnits += lotQty;
      totalEstCost += estCostPaise;

      recsPreview.push({
        variantId: c.variantId,
        sku: c.sku,
        productName: c.productName,
        bomVersionId: bomVer?.id ?? null,
        routeId: bom?.routeId ?? null,
        netRequirement: c.adjustedNet,
        lotRoundedQuantity: lotQty,
        currentStock: c.onlineStock + c.wholesaleStock + c.sharedStock,
        pendingWholesaleDemand: c.wholesaleDemand,
        materialFeasible,
        capacityFeasible,
        estimatedCostPaise: estCostPaise,
        blockers,
        explanation: {
          retailDemand: c.retailDemand,
          wholesaleDemand: c.wholesaleDemand,
          netRequirement: c.adjustedNet,
          lotMultiple: data.lotMultiple,
          recommendedQuantity: lotQty,
          demandMultiplier: demandMult,
        },
      });
    }

    const snapshotHash = createHash('sha256')
      .update(JSON.stringify({ horizonDays: data.horizonDays, totalRecUnits, count: recsPreview.length }))
      .digest('hex')
      .slice(0, 16);

    const run = await prisma.planningRun.create({
      data: {
        runNumber: `${data.isScenario ? 'SCN' : 'PLN'}-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        horizonDays: data.horizonDays,
        startDate,
        endDate,
        status: data.isScenario ? 'SCENARIO' : 'CALCULATED',
        isScenario: data.isScenario,
        scenarioName: data.scenarioName ?? null,
        scenarioOverridesJson: data.scenarioOverrides ?? undefined,
        snapshotHash,
        createdByWorkerId: workerId,
        summaryJson: {
          recommendationsCount: recsPreview.length,
          totalRecommendedUnits: totalRecUnits,
          totalEstimatedCostPaise: totalEstCost,
          materialConstrainedCount: recsPreview.filter((r) => !r.materialFeasible).length,
          capacityConstrainedCount: recsPreview.filter((r) => !r.capacityFeasible).length,
        },
      },
    });

    // Scenarios are isolated: do NOT persist live ProductionRecommendation rows for scenarios!
    if (!data.isScenario) {
      for (const r of recsPreview) {
        await prisma.productionRecommendation.create({
          data: {
            recommendationCode: `REC-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 5).toUpperCase()}`,
            planningRunId: run.id,
            variantId: r.variantId,
            bomVersionId: r.bomVersionId,
            routeId: r.routeId,
            allocationPool: r.pendingWholesaleDemand > 0 ? 'SHARED' : 'ONLINE',
            recommendationType: r.pendingWholesaleDemand > 0 ? 'DEMAND_DRIVEN' : 'REPLENISHMENT',
            demandPeriod: `${data.horizonDays}D`,
            currentStock: r.currentStock,
            pendingWholesaleDemand: r.pendingWholesaleDemand,
            netRequirement: r.netRequirement,
            lotRoundedQuantity: r.lotRoundedQuantity,
            proposedQuantity: r.lotRoundedQuantity,
            materialFeasible: r.materialFeasible,
            capacityFeasible: r.capacityFeasible,
            estimatedCostPaise: BigInt(r.estimatedCostPaise),
            explanationJson: r.explanation,
            blockingConstraintsJson: r.blockers,
            status: 'PROPOSED',
          },
        });
      }
    }

    return { run, recommendations: recsPreview };
  }

  async listPlanningRuns() {
    return prisma.planningRun.findMany({ orderBy: { createdAt: 'desc' }, take: 30 });
  }

  async listRecommendations() {
    const items = await prisma.productionRecommendation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        variant: { include: { product: { select: { name: true } } } },
      },
    });
    return items.map((r) => ({ ...r, estimatedCostPaise: Number(r.estimatedCostPaise) }));
  }

  async overrideRecommendation(id: string, data: { proposedQuantity: number; allocationPool?: string; decisionReason: string }, workerId: string) {
    const rec = await prisma.productionRecommendation.findUnique({ where: { id } });
    if (!rec) throw makeErr(404, 'RECOMMENDATION_NOT_FOUND', 'Production recommendation not found.');
    if (rec.planningRunId) {
      const pRun = await prisma.planningRun.findUnique({ where: { id: rec.planningRunId } });
      if (pRun?.status === 'STALE') {
        throw makeErr(409, 'PLAN_STALE', 'Cannot override a recommendation from a stale planning run.');
      }
    }
    if (rec.status === 'RELEASED' || rec.releasedOrderId) {
      throw makeErr(409, 'RECOMMENDATION_ALREADY_RELEASED', 'Cannot override an already released recommendation.');
    }
    return prisma.productionRecommendation.update({
      where: { id },
      data: {
        proposedQuantity: data.proposedQuantity,
        allocationPool: data.allocationPool ?? rec.allocationPool,
        status: 'OVERRIDDEN',
        decisionByWorkerId: workerId,
        decisionReason: data.decisionReason,
        decisionAt: new Date(),
      },
    });
  }

  async approvePlanningRun(runId: string, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT id, status, is_scenario, lock_version FROM planning_runs WHERE id = ${runId} FOR UPDATE
      `;
      const run = rows[0];
      if (!run) throw makeErr(404, 'PLANNING_RUN_NOT_FOUND', 'Planning run not found.');
      if (run.is_scenario) throw makeErr(400, 'SCENARIO_CANNOT_BE_APPROVED', 'What-if scenarios cannot be approved or released.');
      if (run.status === 'STALE') throw makeErr(409, 'PLAN_STALE', 'Planning run is stale and must be recalculated before approval.');
      if (run.status === 'APPROVED') return run;

      return tx.planningRun.update({
        where: { id: run.id },
        data: { status: 'APPROVED', approvedByWorkerId: workerId, approvedAt: new Date(), lockVersion: { increment: 1 } },
      });
    });
  }

  async getCapacityOverview() {
    const [machines, calendars, activeBookings, downtimes] = await Promise.all([
      prisma.machine.findMany({ where: { status: 'OPERATIONAL' } }),
      prisma.shiftCalendar.findMany({ where: { isActive: true } }),
      prisma.capacityPlan.aggregate({ where: { status: 'SCHEDULED' }, _sum: { plannedMinutes: true } }),
      prisma.machineDowntime.aggregate({ _sum: { durationMinutes: true } }),
    ]);

    let shiftMinutesPerDay = 408; // Default 8h - 60m break = 420m * 85% = 357m or 408m
    if (calendars.length > 0) {
      shiftMinutesPerDay = calendars.reduce((sum, c) => {
        const [sh, sm] = c.startTimeHhmm.split(':').map(Number);
        const [eh, em] = c.endTimeHhmm.split(':').map(Number);
        let raw = eh * 60 + em - (sh * 60 + sm);
        if (raw <= 0) raw += 24 * 60;
        const net = Math.max(0, raw - c.breakMinutes);
        return sum + Math.round((net * c.efficiencyPercent) / 100);
      }, 0);
    }

    const totalTheoretical = machines.length * shiftMinutesPerDay * 26; // 26 working days in 30d horizon
    const downtimeMin = downtimes._sum.durationMinutes ?? 0;
    const bookedMin = activeBookings._sum.plannedMinutes ?? 0;
    const availableMin = Math.max(0, totalTheoretical - downtimeMin - bookedMin);

    return {
      operationalMachinesCount: machines.length,
      activeCalendarsCount: calendars.length,
      shiftMinutesPerDay,
      totalTheoreticalMinutes: totalTheoretical,
      downtimeMinutes: downtimeMin,
      bookedMinutes: bookedMin,
      totalAvailableMinutes: availableMin,
      machines: machines.slice(0, 30),
      calendars,
    };
  }

  async createShiftCalendar(data: any) {
    return prisma.shiftCalendar.create({
      data: {
        calendarCode: data.calendarCode,
        name: data.name,
        shiftName: data.shiftName,
        workDaysJson: data.workDaysJson,
        startTimeHhmm: data.startTimeHhmm,
        endTimeHhmm: data.endTimeHhmm,
        breakMinutes: data.breakMinutes ?? 60,
        efficiencyPercent: data.efficiencyPercent ?? 85,
      },
    });
  }

  /**
   * Transactionally releases a ProductionOrder from a ProductionRecommendation:
   * - Enforces 1-to-1 recommendation uniqueness + idempotencyKey
   * - Validates approved BOM version
   * - Reserves eligible raw materials via MaterialCoreService (atomic rollback if insufficient)
   * - Creates CapacityPlan resource bookings (prevents exclusive machine overlap)
   */
  async releaseProductionOrder(
    data: {
      recommendationId: string;
      warehouseId: string;
      idempotencyKey: string;
      scheduledStartDate?: string;
      scheduledCompletionDate?: string;
      priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
      reserveMaterials: boolean;
    },
    workerId: string
  ) {
    return prisma.$transaction(async (tx) => {
      const existingIdem = await tx.productionOrder.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
      if (existingIdem) return existingIdem;

      const recRows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM production_recommendations WHERE id = ${data.recommendationId} FOR UPDATE
      `;
      const rec = recRows[0];
      if (!rec) throw makeErr(404, 'RECOMMENDATION_NOT_FOUND', 'Production recommendation not found.');
      if (rec.released_order_id || rec.status === 'RELEASED') {
        throw makeErr(409, 'RECOMMENDATION_ALREADY_RELEASED', 'A production order has already been released for this recommendation.');
      }
      if (rec.planning_run_id) {
        const pRun = await tx.planningRun.findUnique({ where: { id: rec.planning_run_id } });
        if (pRun?.isScenario) {
          throw makeErr(400, 'SCENARIO_CANNOT_BE_RELEASED', 'What-if scenarios cannot be released to production.');
        }
        if (pRun?.status === 'STALE') {
          throw makeErr(409, 'PLAN_STALE', 'Planning run is stale and must be recalculated before releasing production orders.');
        }
      }

      const variant = await tx.productVariant.findUnique({ where: { id: rec.variant_id } });
      if (!variant) throw makeErr(404, 'VARIANT_NOT_FOUND', 'Product variant not found.');

      let bomVersionId = rec.bom_version_id as string | null;
      if (!bomVersionId) {
        const bom = await tx.bOM.findFirst({
          where: { productId: variant.productId, versions: { some: { status: 'APPROVED' } } },
          include: { versions: { where: { status: 'APPROVED' }, orderBy: { versionNumber: 'desc' }, take: 1 } },
        });
        bomVersionId = bom?.versions[0]?.id ?? null;
      }
      if (!bomVersionId) {
        throw makeErr(409, 'MISSING_APPROVED_BOM', 'Cannot release production order without an approved BOM version.');
      }

      const bomVer = await tx.bOMVersion.findUnique({ where: { id: bomVersionId } });
      if (!bomVer || bomVer.status !== 'APPROVED') {
        throw makeErr(409, 'BOM_NOT_APPROVED', 'Referenced BOM version is not approved.');
      }

      const start = data.scheduledStartDate ? new Date(data.scheduledStartDate) : new Date();
      const end = data.scheduledCompletionDate ? new Date(data.scheduledCompletionDate) : new Date(start.getTime() + 7 * 86400000);
      if (end <= start) throw makeErr(400, 'INVALID_SCHEDULE_DATES', 'Completion date must be after start date.');

      const qty = rec.proposed_quantity;
      const order = await tx.productionOrder.create({
        data: {
          orderNumber: `PRO-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          planningRunId: rec.planning_run_id,
          recommendationId: rec.id,
          variantId: rec.variant_id,
          bomVersionId: bomVer.id,
          routeId: rec.route_id,
          allocationPool: rec.allocation_pool ?? 'SHARED',
          requestedQuantity: qty,
          plannedQuantity: qty,
          priority: data.priority,
          scheduledStartDate: start,
          scheduledCompletionDate: end,
          status: 'APPROVED',
          sourceDemandType: rec.recommendation_type,
          sourceDemandId: rec.id,
          estimatedCostPaise: rec.estimated_cost_paise ?? 0n,
          idempotencyKey: data.idempotencyKey,
          approvedByWorkerId: workerId,
          approvedAt: new Date(),
          releasedAt: new Date(),
        },
      });

      await tx.productionRecommendation.update({
        where: { id: rec.id },
        data: { status: 'RELEASED', releasedOrderId: order.id },
      });

      const exp = await engineeringService.explodeBom(bomVer.id, qty, rec.variant_id);
      for (const reqLine of exp.requirements) {
        await tx.materialRequirement.create({
          data: {
            productionOrderId: order.id,
            materialId: reqLine.materialId,
            requiredQuantity: reqLine.grossQuantity,
            reservedQuantity: data.reserveMaterials ? reqLine.grossQuantity : 0,
            uom: reqLine.uom as any,
            isSatisfied: data.reserveMaterials,
          },
        });

        if (data.reserveMaterials && reqLine.grossQuantity > 0) {
          await materialCoreService.reserveMaterialTx(tx, {
            productionOrderId: order.id,
            materialId: reqLine.materialId,
            warehouseId: data.warehouseId,
            quantity: reqLine.grossQuantity,
            actorWorkerId: workerId,
          });
        }
      }

      // Reserve capacity on first operational machine with no overlapping CapacityPlan or MachineDowntime
      const slotEnd = new Date(start.getTime() + 120 * 60000);
      const machine = await tx.machine.findFirst({
        where: {
          status: 'OPERATIONAL',
          capacityPlans: {
            none: {
              status: 'SCHEDULED',
              startTime: { lt: slotEnd },
              endTime: { gt: start },
            },
          },
          downtime: {
            none: {
              startTime: { lt: slotEnd },
              OR: [{ endTime: null }, { endTime: { gt: start } }],
            },
          },
        },
        orderBy: { machineCode: 'asc' },
      });
      if (machine) {
        await tx.capacityPlan.create({
          data: {
            productionOrderId: order.id,
            manufacturingStage: 'CUTTING',
            scheduledDate: start,
            startTime: start,
            endTime: slotEnd,
            plannedMinutes: 120,
            plannedWorkloadHours: 2,
            machineId: machine.id,
            status: 'SCHEDULED',
          },
        });
      }

      return order;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async cancelProductionOrder(orderId: string, data: { reason: string; warehouseId?: string }, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT id, status FROM production_orders WHERE id = ${orderId} FOR UPDATE
      `;
      const order = rows[0];
      if (!order) throw makeErr(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order not found.');
      if (order.status === 'CANCELLED') return order;
      if (order.status === 'IN_PROGRESS' || order.status === 'COMPLETED') {
        throw makeErr(409, 'PRODUCTION_ORDER_IN_PROGRESS', `Cannot cancel production order in status ${order.status} via planning.`);
      }

      if (data.warehouseId) {
        const reservations = await tx.materialReservation.findMany({
          where: { productionOrderId: order.id, status: { in: ['RESERVED', 'PARTIALLY_CONSUMED'] } },
        });
        for (const res of reservations) {
          await materialCoreService.releaseReservationTx(tx, res.id, data.warehouseId, workerId);
        }
      }

      await tx.capacityPlan.updateMany({
        where: { productionOrderId: order.id, status: 'SCHEDULED' },
        data: { status: 'RELEASED' },
      });

      return tx.productionOrder.update({
        where: { id: order.id },
        data: { status: 'CANCELLED', cancellationReason: data.reason },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async listProductionOrders() {
    const items = await prisma.productionOrder.findMany({
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        variant: { include: { product: { select: { name: true } } } },
        bomVersion: { select: { versionNumber: true } },
        _count: { select: { materialRequirements: true, materialReservations: true, capacityPlans: true } },
      },
    });
    return items.map((o) => ({ ...o, estimatedCostPaise: Number(o.estimatedCostPaise) }));
  }

  /**
   * Phase 15 Integration Contract: retrieves pinned engineering, material reservations & capacity bookings.
   */
  async getProductionOrderHandoff(orderId: string) {
    const order = await prisma.productionOrder.findUnique({
      where: { id: orderId },
      include: {
        variant: true,
        bomVersion: { include: { components: true } },
        materialRequirements: true,
        materialReservations: true,
        capacityPlans: true,
      },
    });
    if (!order) throw makeErr(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order not found.');
    return {
      ...order,
      estimatedCostPaise: Number(order.estimatedCostPaise),
    };
  }
}

export const planningService = new PlanningService();
