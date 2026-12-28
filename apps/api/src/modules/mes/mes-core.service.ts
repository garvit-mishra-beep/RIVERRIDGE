import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { materialCoreService } from '../raw-materials/material-core.service';

export function makeMesErr(statusCode: number, code: string, message: string) {
  return Object.assign(new Error(message), { statusCode, code });
}

export class MesCoreService {
  async getDashboard(includeCosts: boolean) {
    const [
      releasedOrders,
      activeOrders,
      activeBatches,
      workOrdersAwaiting,
      workOrdersActive,
      workOrdersCompleted,
      batchAgg,
      downtimeAgg,
      fgReceiptAgg,
      costAgg,
      openExceptions,
    ] = await Promise.all([
      prisma.productionOrder.count({ where: { status: 'APPROVED', releasedAt: { not: null } } }),
      prisma.productionOrder.count({ where: { status: 'IN_PROGRESS' } }),
      prisma.manufacturingBatch.count({ where: { status: 'IN_PROGRESS' } }),
      prisma.workOrder.count({ where: { status: 'SCHEDULED' } }),
      prisma.workOrder.count({ where: { status: 'ACTIVE' } }),
      prisma.workOrder.count({ where: { status: 'COMPLETED' } }),
      prisma.manufacturingBatch.aggregate({
        _sum: {
          plannedQuantity: true,
          completedQuantity: true,
          approvedQuantity: true,
          rejectedQuantity: true,
          reworkQuantity: true,
          receivedQuantity: true,
        },
      }),
      prisma.machineDowntime.aggregate({ _sum: { durationMinutes: true } }),
      prisma.finishedGoodsReceipt.aggregate({ _sum: { approvedQuantity: true } }),
      prisma.manufacturingCost.aggregate({ _sum: { totalManufacturingCostPaise: true } }),
      prisma.productionException.count({ where: { status: { in: ['OPEN', 'ACKNOWLEDGED'] } } }),
    ]);

    const approvedQty = batchAgg._sum.approvedQuantity ?? 0;
    const receivedQty = batchAgg._sum.receivedQuantity ?? 0;
    const currentWip = Math.max(0, (batchAgg._sum.plannedQuantity ?? 0) - approvedQty - (batchAgg._sum.rejectedQuantity ?? 0));

    return {
      releasedProductionOrders: releasedOrders,
      activeProductionOrders: activeOrders,
      activeManufacturingBatches: activeBatches,
      workOrdersAwaiting,
      workOrdersInProgress: workOrdersActive,
      workOrdersCompleted,
      currentWipQuantity: currentWip,
      plannedQuantity: batchAgg._sum.plannedQuantity ?? 0,
      completedQuantity: batchAgg._sum.completedQuantity ?? 0,
      approvedQuantity: approvedQty,
      rejectedQuantity: batchAgg._sum.rejectedQuantity ?? 0,
      reworkQuantity: batchAgg._sum.reworkQuantity ?? 0,
      finishedGoodsAwaitingReceipt: Math.max(0, approvedQty - receivedQty),
      totalReceivedFinishedGoods: fgReceiptAgg._sum.approvedQuantity ?? 0,
      machineDowntimeMinutes: downtimeAgg._sum.durationMinutes ?? 0,
      openExceptionsCount: openExceptions,
      actualManufacturingCostPaise: includeCosts ? Number(costAgg._sum.totalManufacturingCostPaise ?? 0n) : null,
    };
  }

  async listProductionOrders() {
    const items = await prisma.productionOrder.findMany({
      where: { status: { in: ['APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] } },
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        variant: { include: { product: { select: { name: true, slug: true } } } },
        bomVersion: { select: { id: true, versionNumber: true, status: true } },
        _count: { select: { manufacturingBatches: true, materialReservations: true, materialRequirements: true } },
      },
    });
    return items.map((o) => ({ ...o, estimatedCostPaise: Number(o.estimatedCostPaise) }));
  }

  async checkProductionReadiness(orderId: string) {
    const order = await prisma.productionOrder.findUnique({
      where: { id: orderId },
      include: {
        bomVersion: true,
        materialRequirements: true,
        materialReservations: true,
        variant: true,
      },
    });
    if (!order) throw makeMesErr(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order not found.');

    const checks: Record<string, boolean> = {
      isReleased: order.releasedAt !== null || order.status === 'APPROVED' || order.status === 'IN_PROGRESS',
      notCancelled: order.status !== 'CANCELLED',
      engineeringApproved: Boolean(order.bomVersion && order.bomVersion.status === 'APPROVED'),
      materialsSatisfied: order.materialRequirements.every((r) => Number(r.reservedQuantity) >= Number(r.requiredQuantity) || r.isSatisfied),
      hasOperationalMachines: (await prisma.machine.count({ where: { status: 'OPERATIONAL' } })) > 0,
    };

    let readinessStatus = 'READY';
    if (order.status === 'CANCELLED') readinessStatus = 'CANCELLED';
    else if (order.status === 'COMPLETED') readinessStatus = 'COMPLETED';
    else if (!checks.engineeringApproved) readinessStatus = 'ENGINEERING_BLOCKED';
    else if (!checks.materialsSatisfied) readinessStatus = 'MATERIAL_BLOCKED';
    else if (!checks.hasOperationalMachines) readinessStatus = 'RESOURCE_BLOCKED';
    else if (!checks.isReleased) readinessStatus = 'AWAITING_APPROVAL';

    return { orderId: order.id, orderNumber: order.orderNumber, orderStatus: order.status, readinessStatus, checks };
  }

  async startProductionOrder(orderId: string, workerId: string) {
    const readiness = await this.checkProductionReadiness(orderId);
    if (readiness.readinessStatus !== 'READY' && readiness.orderStatus !== 'IN_PROGRESS') {
      throw makeMesErr(409, readiness.readinessStatus, `Production order cannot start: ${readiness.readinessStatus}`);
    }
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT id, status::text as status FROM production_orders WHERE id = ${orderId} FOR UPDATE
      `;
      const po = rows[0];
      if (!po) throw makeMesErr(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order not found.');
      if (po.status === 'IN_PROGRESS') return tx.productionOrder.findUniqueOrThrow({ where: { id: po.id } });
      if (po.status !== 'APPROVED') {
        throw makeMesErr(409, 'INVALID_STATE_TRANSITION', `Cannot start production order in status ${po.status}.`);
      }
      const updated = await tx.productionOrder.update({
        where: { id: po.id },
        data: { status: 'IN_PROGRESS', actualStartDate: new Date() },
      });
      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: workerId,
        action: 'PRODUCTION_ORDER_STARTED',
        resourceType: 'ProductionOrder',
        resourceId: po.id,
      });
      return updated;
    });
  }

  async createProductionBatch(data: { productionOrderId: string; plannedQuantity: number; supervisorWorkerId?: string | null }, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const poRows = await tx.$queryRaw<Array<any>>`
        SELECT id, variant_id, bom_version_id, route_id, planned_quantity, status::text as status
        FROM production_orders WHERE id = ${data.productionOrderId} FOR UPDATE
      `;
      const po = poRows[0];
      if (!po) throw makeMesErr(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order not found.');
      if (po.status === 'CANCELLED' || po.status === 'COMPLETED') {
        throw makeMesErr(409, 'PRODUCTION_ORDER_CLOSED', `Cannot create batch for ${po.status} production order.`);
      }

      const existingBatches = await tx.manufacturingBatch.aggregate({
        where: { productionOrderId: po.id, status: { not: 'CANCELLED' } },
        _sum: { plannedQuantity: true },
      });
      const allocated = existingBatches._sum.plannedQuantity ?? 0;
      if (allocated + data.plannedQuantity > po.planned_quantity) {
        throw makeMesErr(
          409,
          'BATCH_QUANTITY_EXCEEDS_ORDER',
          `Batch quantity (${data.plannedQuantity}) + existing (${allocated}) exceeds order planned quantity (${po.planned_quantity}).`
        );
      }

      let routeId = po.route_id as string | null;
      if (!routeId) {
        const route = await tx.manufacturingRoute.findFirst({
          where: { isActive: true },
          orderBy: { versionNumber: 'desc' },
        });
        if (!route) throw makeMesErr(409, 'MISSING_MANUFACTURING_ROUTE', 'No active manufacturing route found.');
        routeId = route.id;
      }

      const batch = await tx.manufacturingBatch.create({
        data: {
          batchNumber: `BTH-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          productionOrderId: po.id,
          variantId: po.variant_id,
          bomVersionId: po.bom_version_id,
          routeId,
          plannedQuantity: data.plannedQuantity,
          inputQuantity: data.plannedQuantity,
          supervisorWorkerId: data.supervisorWorkerId ?? workerId,
          status: 'PLANNED',
        },
      });

      if (po.status === 'APPROVED') {
        await tx.productionOrder.update({
          where: { id: po.id },
          data: { status: 'IN_PROGRESS', actualStartDate: new Date() },
        });
      }

      return batch;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async listBatches() {
    return prisma.manufacturingBatch.findMany({
      orderBy: { createdAt: 'desc' },
      take: 60,
      include: {
        productionOrder: { select: { orderNumber: true, allocationPool: true, status: true } },
        variant: { include: { product: { select: { name: true } } } },
        _count: { select: { workOrders: true, qualityInspections: true, fgReceipts: true } },
      },
    });
  }

  async getBatchDetail(batchId: string) {
    const batch = await prisma.manufacturingBatch.findUnique({
      where: { id: batchId },
      include: {
        productionOrder: true,
        variant: { include: { product: true } },
        bomVersion: { include: { components: { include: { material: true } } } },
        route: { include: { stages: { orderBy: { stageNumber: 'asc' } } } },
        workOrders: {
          orderBy: { stageSequence: 'asc' },
          include: { machine: true, assignments: { include: { worker: { select: { id: true, fullName: true, employeeCode: true } } } } },
        },
        qualityInspections: { include: { defects: true } },
        reworkOrders: true,
        fgReceipts: true,
        manufacturingCosts: true,
      },
    });
    if (!batch) throw makeMesErr(404, 'BATCH_NOT_FOUND', 'Manufacturing batch not found.');
    return {
      ...batch,
      productionOrder: { ...batch.productionOrder, estimatedCostPaise: Number(batch.productionOrder.estimatedCostPaise) },
      fgReceipts: batch.fgReceipts.map((r) => ({ ...r, totalCostPaise: Number(r.totalCostPaise) })),
      manufacturingCosts: batch.manufacturingCosts.map((c) => ({
        ...c,
        materialCostPaise: Number(c.materialCostPaise),
        laborCostPaise: Number(c.laborCostPaise),
        machineCostPaise: Number(c.machineCostPaise),
        overheadCostPaise: Number(c.overheadCostPaise),
        wastageCostPaise: Number(c.wastageCostPaise),
        reworkCostPaise: Number(c.reworkCostPaise),
        totalManufacturingCostPaise: Number(c.totalManufacturingCostPaise),
        standardCostPaise: Number(c.standardCostPaise),
        variancePaise: Number(c.variancePaise),
      })),
    };
  }

  async generateWorkOrders(batchId: string) {
    return prisma.$transaction(async (tx) => {
      const bRows = await tx.$queryRaw<Array<{ id: string; route_id: string; planned_quantity: number }>>`
        SELECT id, route_id, planned_quantity FROM manufacturing_batches WHERE id = ${batchId} FOR UPDATE
      `;
      const batch = bRows[0];
      if (!batch) throw makeMesErr(404, 'BATCH_NOT_FOUND', 'Manufacturing batch not found.');

      const existing = await tx.workOrder.findMany({
        where: { manufacturingBatchId: batch.id },
        orderBy: { stageSequence: 'asc' },
      });
      if (existing.length > 0) return existing;

      const stages = await tx.routeStage.findMany({
        where: { routeId: batch.route_id },
        orderBy: { stageNumber: 'asc' },
      });
      if (stages.length === 0) throw makeMesErr(409, 'EMPTY_ROUTE', 'Manufacturing route has no stages.');

      const created: any[] = [];
      const stageToWoId = new Map<number, string>();
      for (let i = 0; i < stages.length; i++) {
        const s = stages[i];
        const depStage = s.dependsOnStage ?? (i > 0 ? stages[i - 1].stageNumber : null);
        const dependsOnWorkOrderId = depStage ? stageToWoId.get(depStage) ?? null : null;
        const wo = await tx.workOrder.create({
          data: {
            workOrderNumber: `WO-${Date.now().toString(36).toUpperCase()}-${s.stageNumber}-${randomUUID().slice(0, 4).toUpperCase()}`,
            manufacturingBatchId: batch.id,
            stageName: s.stageName,
            stageSequence: s.stageNumber,
            dependsOnWorkOrderId,
            workCentre: s.workCentre,
            skillRequired: s.skillRequired,
            plannedQuantity: batch.planned_quantity,
            inputQuantity: i === 0 ? batch.planned_quantity : 0,
            wipQuantity: i === 0 ? batch.planned_quantity : 0,
            status: 'SCHEDULED',
          },
        });
        stageToWoId.set(s.stageNumber, wo.id);
        created.push(wo);
      }
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async listWorkOrders(batchId?: string) {
    return prisma.workOrder.findMany({
      where: batchId ? { manufacturingBatchId: batchId } : undefined,
      orderBy: [{ createdAt: 'desc' }, { stageSequence: 'asc' }],
      take: 100,
      include: {
        manufacturingBatch: { select: { batchNumber: true, variant: { select: { sku: true } } } },
        machine: { select: { id: true, machineCode: true, name: true, status: true } },
        assignments: { include: { worker: { select: { id: true, fullName: true, employeeCode: true } } } },
      },
    });
  }

  async startWorkOrder(workOrderId: string) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM work_orders WHERE id = ${workOrderId} FOR UPDATE
      `;
      const wo = rows[0];
      if (!wo) throw makeMesErr(404, 'WORK_ORDER_NOT_FOUND', 'Work order not found.');
      if (wo.status === 'COMPLETED' || wo.status === 'CANCELLED') {
        throw makeMesErr(409, 'INVALID_WORK_ORDER_STATE', `Cannot start work order in status ${wo.status}.`);
      }

      if (wo.depends_on_work_order_id) {
        const dep = await tx.workOrder.findUnique({ where: { id: wo.depends_on_work_order_id } });
        if (dep && dep.outputQuantity <= 0 && dep.status !== 'COMPLETED') {
          throw makeMesErr(409, 'OPERATION_DEPENDENCY_BLOCKED', `Prerequisite operation ${dep.stageName} has no eligible output yet.`);
        }
      }

      if (wo.machine_id) {
        const machine = await tx.machine.findUnique({ where: { id: wo.machine_id } });
        if (machine && (machine.status === 'MAINTENANCE' || machine.status === 'BREAKDOWN' || machine.status === 'DECOMMISSIONED')) {
          throw makeMesErr(409, 'MACHINE_UNAVAILABLE', `Assigned machine ${machine.machineCode} is in ${machine.status} status.`);
        }
      }

      const updated = await tx.workOrder.update({
        where: { id: wo.id },
        data: {
          status: 'ACTIVE',
          startedAt: wo.started_at ?? new Date(),
          lastResumedAt: new Date(),
        },
      });

      await tx.manufacturingBatch.updateMany({
        where: { id: wo.manufacturing_batch_id, status: 'PLANNED' },
        data: { status: 'IN_PROGRESS', startedAt: new Date(), currentStage: wo.stage_name },
      });

      return updated;
    });
  }

  async pauseWorkOrder(workOrderId: string) {
    return prisma.$transaction(async (tx) => {
      const wo = await tx.workOrder.findUnique({ where: { id: workOrderId } });
      if (!wo) throw makeMesErr(404, 'WORK_ORDER_NOT_FOUND', 'Work order not found.');
      if (wo.status !== 'ACTIVE') throw makeMesErr(409, 'WORK_ORDER_NOT_ACTIVE', 'Only ACTIVE work orders can be paused.');
      return tx.workOrder.update({ where: { id: wo.id }, data: { status: 'PAUSED' } });
    });
  }

  async resumeWorkOrder(workOrderId: string) {
    return prisma.$transaction(async (tx) => {
      const wo = await tx.workOrder.findUnique({ where: { id: workOrderId } });
      if (!wo) throw makeMesErr(404, 'WORK_ORDER_NOT_FOUND', 'Work order not found.');
      if (wo.status !== 'PAUSED') throw makeMesErr(409, 'WORK_ORDER_NOT_PAUSED', 'Only PAUSED work orders can be resumed.');
      return tx.workOrder.update({ where: { id: wo.id }, data: { status: 'ACTIVE', lastResumedAt: new Date() } });
    });
  }

  async recordWorkOrderOutput(workOrderId: string, data: { completedDelta: number; defectiveDelta: number }) {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<any>>`
        SELECT * FROM work_orders WHERE id = ${workOrderId} FOR UPDATE
      `;
      const wo = rows[0];
      if (!wo) throw makeMesErr(404, 'WORK_ORDER_NOT_FOUND', 'Work order not found.');
      if (wo.status !== 'ACTIVE' && wo.status !== 'PAUSED') {
        throw makeMesErr(409, 'WORK_ORDER_NOT_EXECUTABLE', `Work order must be ACTIVE or PAUSED to record output (current: ${wo.status}).`);
      }

      const newOutput = wo.output_quantity + data.completedDelta;
      const newRejected = wo.rejected_quantity + data.defectiveDelta;
      if (newOutput + newRejected > wo.input_quantity) {
        throw makeMesErr(
          409,
          'OUTPUT_EXCEEDS_INPUT',
          `Cumulative output (${newOutput}) + defects (${newRejected}) cannot exceed available input (${wo.input_quantity}).`
        );
      }

      if (wo.depends_on_work_order_id) {
        const dep = await tx.workOrder.findUnique({ where: { id: wo.depends_on_work_order_id } });
        if (dep && newOutput + newRejected > dep.outputQuantity) {
          throw makeMesErr(
            409,
            'UPSTREAM_OUTPUT_EXCEEDED',
            `Downstream output (${newOutput + newRejected}) cannot exceed upstream eligible output (${dep.outputQuantity}).`
          );
        }
      }

      const remainingWip = Math.max(0, wo.input_quantity - newOutput - newRejected);
      const isDone = newOutput + newRejected >= wo.planned_quantity;
      const updated = await tx.workOrder.update({
        where: { id: wo.id },
        data: {
          outputQuantity: newOutput,
          rejectedQuantity: newRejected,
          wipQuantity: remainingWip,
          completedEventCount: { increment: 1 },
          status: isDone ? 'COMPLETED' : wo.status,
          completedAt: isDone ? new Date() : null,
        },
      });

      if (data.defectiveDelta > 0) {
        await tx.manufacturingBatch.update({
          where: { id: wo.manufacturing_batch_id },
          data: { rejectedQuantity: { increment: data.defectiveDelta } },
        });
      }

      return updated;
    });
  }

  async transferWip(
    data: {
      manufacturingBatchId: string;
      fromWorkOrderId: string;
      toWorkOrderId: string;
      bundleId?: string | null;
      quantity: number;
      fromLocation?: string | null;
      toLocation?: string | null;
      idempotencyKey: string;
    },
    workerId: string
  ) {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.wipTransfer.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
      if (existing) return existing;

      const ids = [data.fromWorkOrderId, data.toWorkOrderId].sort();
      await tx.$queryRaw`SELECT id FROM work_orders WHERE id = ANY(${ids}::text[]) ORDER BY id FOR UPDATE`;

      const fromWo = await tx.workOrder.findUnique({ where: { id: data.fromWorkOrderId } });
      const toWo = await tx.workOrder.findUnique({ where: { id: data.toWorkOrderId } });
      if (!fromWo || !toWo) throw makeMesErr(404, 'WORK_ORDER_NOT_FOUND', 'Source or destination work order not found.');
      if (fromWo.manufacturingBatchId !== data.manufacturingBatchId || toWo.manufacturingBatchId !== data.manufacturingBatchId) {
        throw makeMesErr(400, 'BATCH_MISMATCH', 'Work orders must belong to the same manufacturing batch.');
      }
      if (toWo.stageSequence <= fromWo.stageSequence) {
        throw makeMesErr(400, 'INVALID_WIP_DIRECTION', 'WIP can only be transferred forward to a downstream route stage.');
      }

      const alreadyTransferredAgg = await tx.wipTransfer.aggregate({
        where: { fromWorkOrderId: fromWo.id },
        _sum: { quantity: true },
      });
      const alreadyTransferred = alreadyTransferredAgg._sum.quantity ?? 0;
      const eligibleToTransfer = fromWo.outputQuantity - alreadyTransferred;
      if (data.quantity > eligibleToTransfer) {
        throw makeMesErr(409, 'INSUFFICIENT_WIP_OUTPUT', `Requested transfer (${data.quantity}) exceeds eligible untransferred output (${eligibleToTransfer}).`);
      }

      const transfer = await tx.wipTransfer.create({
        data: {
          transferNumber: `WIP-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
          manufacturingBatchId: data.manufacturingBatchId,
          fromWorkOrderId: fromWo.id,
          toWorkOrderId: toWo.id,
          bundleId: data.bundleId ?? null,
          quantity: data.quantity,
          fromLocation: data.fromLocation ?? fromWo.workCentre ?? fromWo.stageName,
          toLocation: data.toLocation ?? toWo.workCentre ?? toWo.stageName,
          transferredByWorkerId: workerId,
          idempotencyKey: data.idempotencyKey,
        },
      });

      await tx.workOrder.update({
        where: { id: toWo.id },
        data: { inputQuantity: { increment: data.quantity }, wipQuantity: { increment: data.quantity } },
      });

      await tx.manufacturingBatch.update({
        where: { id: data.manufacturingBatchId },
        data: { currentStage: toWo.stageName },
      });

      return transfer;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async createException(data: { productionOrderId: string; manufacturingBatchId?: string | null; workOrderId?: string | null; category: string; severity: string; description: string }, workerId: string) {
    return prisma.productionException.create({
      data: {
        exceptionNumber: `EXC-${Date.now().toString(36).toUpperCase()}-${randomUUID().slice(0, 4).toUpperCase()}`,
        productionOrderId: data.productionOrderId,
        manufacturingBatchId: data.manufacturingBatchId ?? null,
        workOrderId: data.workOrderId ?? null,
        category: data.category,
        severity: data.severity,
        description: data.description,
        reportedByWorkerId: workerId,
      },
    });
  }

  async closeProductionOrder(orderId: string, warehouseId: string, workerId: string) {
    return prisma.$transaction(async (tx) => {
      const poRows = await tx.$queryRaw<Array<any>>`
        SELECT id, status::text as status FROM production_orders WHERE id = ${orderId} FOR UPDATE
      `;
      const po = poRows[0];
      if (!po) throw makeMesErr(404, 'PRODUCTION_ORDER_NOT_FOUND', 'Production order not found.');
      if (po.status === 'COMPLETED') return tx.productionOrder.findUniqueOrThrow({ where: { id: po.id } });

      const activeWos = await tx.workOrder.count({
        where: { manufacturingBatch: { productionOrderId: po.id }, status: { in: ['ACTIVE', 'PAUSED'] } },
      });
      if (activeWos > 0) {
        throw makeMesErr(409, 'ACTIVE_WORK_ORDERS_REMAIN', 'Cannot close production order while work orders are still ACTIVE or PAUSED.');
      }

      const openReworks = await tx.reworkOrder.count({
        where: { manufacturingBatch: { productionOrderId: po.id }, status: { in: ['PENDING', 'IN_PROGRESS'] } },
      });
      if (openReworks > 0) {
        throw makeMesErr(409, 'OPEN_REWORK_REMAINS', 'Cannot close production order while rework orders remain open.');
      }

      const issues = await tx.materialIssue.findMany({ where: { productionOrderId: po.id } });
      for (const iss of issues) {
        const unconsumed = Number(iss.issuedQuantity) - Number(iss.consumedQuantity) - Number(iss.returnedQuantity) - Number(iss.wastedQuantity);
        if (unconsumed > 0.01) {
          throw makeMesErr(409, 'UNRECONCILED_PRODUCTION_MATERIAL', `Material issue ${iss.issueNumber} still holds ${unconsumed.toFixed(2)} unconsumed units.`);
        }
      }

      // Release remaining unissued material reservations
      const reservations = await tx.materialReservation.findMany({
        where: { productionOrderId: po.id, status: { in: ['RESERVED', 'PARTIALLY_CONSUMED'] } },
      });
      for (const res of reservations) {
        await materialCoreService.releaseReservationTx(tx, res.id, warehouseId, workerId);
      }

      await tx.capacityPlan.updateMany({
        where: { productionOrderId: po.id, status: 'SCHEDULED' },
        data: { status: 'COMPLETED' },
      });

      const batchAgg = await tx.manufacturingBatch.aggregate({
        where: { productionOrderId: po.id },
        _sum: { approvedQuantity: true, rejectedQuantity: true },
      });

      const closed = await tx.productionOrder.update({
        where: { id: po.id },
        data: {
          status: 'COMPLETED',
          completedQuantity: batchAgg._sum.approvedQuantity ?? 0,
          rejectedQuantity: batchAgg._sum.rejectedQuantity ?? 0,
          actualCompletionDate: new Date(),
        },
      });

      await recordAuditEvent({
        actorType: 'WORKER',
        actorId: workerId,
        action: 'PRODUCTION_ORDER_CLOSED',
        resourceType: 'ProductionOrder',
        resourceId: po.id,
      });

      return closed;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }
}

export const mesCoreService = new MesCoreService();
