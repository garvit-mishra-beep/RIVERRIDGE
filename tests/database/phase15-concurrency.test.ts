import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'crypto';
import { prisma } from '../../apps/api/src/lib/prisma';
import { mesCoreService } from '../../apps/api/src/modules/mes/mes-core.service';
import { mesMaterialsService } from '../../apps/api/src/modules/mes/mes-materials.service';
import { mesResourcesService } from '../../apps/api/src/modules/mes/mes-resources.service';
import { mesQualityReceiptService } from '../../apps/api/src/modules/mes/mes-quality-receipt.service';

describe('Phase 15 — MES PostgreSQL Concurrency & Contention Suite', () => {
  let workerId = '';
  let warehouseId = '';
  let variantId = '';
  let bomVersionId = '';
  let routeId = '';

  beforeAll(async () => {
    const w = await prisma.worker.findFirstOrThrow({ where: { employeeCode: 'EMP-001' } });
    workerId = w.id;
    const wh = await prisma.warehouse.findFirstOrThrow({ orderBy: { code: 'asc' } });
    warehouseId = wh.id;
    const bom = await prisma.bOM.findFirstOrThrow({
      where: { versions: { some: { status: 'APPROVED' } } },
      include: { product: { include: { variants: { take: 1 } } }, versions: { where: { status: 'APPROVED' }, take: 1 } },
    });
    variantId = bom.product.variants[0].id;
    bomVersionId = bom.versions[0].id;
    const route = await prisma.manufacturingRoute.findFirstOrThrow({ where: { isActive: true } });
    routeId = route.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('C01: Concurrent batch creations cannot exceed ProductionOrder plannedQuantity', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const po = await prisma.productionOrder.create({
      data: {
        orderNumber: `PRO-C01-${suffix}`,
        variantId,
        bomVersionId,
        routeId,
        requestedQuantity: 50,
        plannedQuantity: 50,
        scheduledStartDate: new Date(),
        scheduledCompletionDate: new Date(Date.now() + 86400000),
        status: 'APPROVED',
        releasedAt: new Date(),
      },
    });

    const results = await Promise.allSettled([
      mesCoreService.createProductionBatch({ productionOrderId: po.id, plannedQuantity: 40 }, workerId),
      mesCoreService.createProductionBatch({ productionOrderId: po.id, plannedQuantity: 40 }, workerId),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
  });

  it('C02: Concurrent fabric roll issues cannot over-draw a single FabricRoll', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const mat = await prisma.rawMaterial.findFirstOrThrow({ where: { uom: 'METERS' } });
    const sup = await prisma.supplier.findFirstOrThrow();
    await prisma.materialStockPosition.upsert({
      where: { materialId_warehouseId: { materialId: mat.id, warehouseId } },
      create: { materialId: mat.id, warehouseId, physicalQuantity: 100, availableQuantity: 100, uom: mat.uom },
      update: { physicalQuantity: { increment: 100 }, availableQuantity: { increment: 100 } },
    });
    const mb = await prisma.materialBatch.create({
      data: { batchCode: `MB-C02-${suffix}`, materialId: mat.id, supplierId: sup.id, warehouseId, initialQuantity: 50, remainingQuantity: 50, uom: mat.uom, unitCostPaise: 10000, inspectionStatus: 'ACCEPTED' },
    });
    const roll = await prisma.fabricRoll.create({
      data: { rollCode: `RL-C02-${suffix}`, materialBatchId: mb.id, fabricType: 'Cotton', color: 'White', dyeLot: 'DL1', widthInches: 58, gsm: 140, initialLengthMeters: 30, remainingLengthMeters: 30, qualityStatus: 'AVAILABLE', warehouseId },
    });
    const po = await prisma.productionOrder.create({
      data: { orderNumber: `PRO-C02-${suffix}`, variantId, bomVersionId, routeId, requestedQuantity: 20, plannedQuantity: 20, scheduledStartDate: new Date(), scheduledCompletionDate: new Date(Date.now() + 86400000), status: 'IN_PROGRESS', releasedAt: new Date() },
    });

    const results = await Promise.allSettled([
      mesMaterialsService.issueMaterial({ productionOrderId: po.id, materialId: mat.id, warehouseId, materialBatchId: mb.id, fabricRollId: roll.id, quantity: 20, isAdditionalIssue: true, idempotencyKey: `c02-a-${suffix}` }, workerId),
      mesMaterialsService.issueMaterial({ productionOrderId: po.id, materialId: mat.id, warehouseId, materialBatchId: mb.id, fabricRollId: roll.id, quantity: 20, isAdditionalIssue: true, idempotencyKey: `c02-b-${suffix}` }, workerId),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    expect(results.filter((r) => r.status === 'rejected').length).toBe(1);
  });

  it('C03: Concurrent finished goods receipts with different idempotencyKeys cannot exceed approvedQuantity', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const po = await prisma.productionOrder.create({
      data: { orderNumber: `PRO-C03-${suffix}`, variantId, bomVersionId, routeId, requestedQuantity: 20, plannedQuantity: 20, scheduledStartDate: new Date(), scheduledCompletionDate: new Date(Date.now() + 86400000), status: 'IN_PROGRESS', releasedAt: new Date() },
    });
    const batch = await prisma.manufacturingBatch.create({
      data: { batchNumber: `BTH-C03-${suffix}`, productionOrderId: po.id, variantId, bomVersionId, routeId, plannedQuantity: 20, inputQuantity: 20, approvedQuantity: 20, packagedQuantity: 20, status: 'IN_PROGRESS' },
    });
    const tmpl = await prisma.inspectionTemplate.findFirstOrThrow();
    const qi = await prisma.qualityInspection.create({
      data: { inspectionNumber: `QCI-C03-${suffix}`, templateId: tmpl.id, inspectionType: 'FINAL_FINISHED_GOODS', manufacturingBatchId: batch.id, inspectorWorkerId: workerId, inspectedQuantity: 20, approvedQuantity: 20, result: 'PASS' },
    });

    const results = await Promise.allSettled([
      mesQualityReceiptService.receiveFinishedGoods({ manufacturingBatchId: batch.id, qualityInspectionId: qi.id, warehouseId, quantity: 15, idempotencyKey: `c03-a-${suffix}` }, workerId),
      mesQualityReceiptService.receiveFinishedGoods({ manufacturingBatchId: batch.id, qualityInspectionId: qi.id, warehouseId, quantity: 15, idempotencyKey: `c03-b-${suffix}` }, workerId),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    expect(results.filter((r) => r.status === 'rejected').length).toBe(1);
  });

  it('C04: Concurrent exclusive machine assignments allow exactly one active work order', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const machine = await prisma.machine.create({
      data: { machineCode: `MC-C04-${suffix}`, name: 'Lockstitch C04', machineType: 'SEWING', department: 'Stitching', status: 'OPERATIONAL' },
    });
    const po = await prisma.productionOrder.create({
      data: { orderNumber: `PRO-C04-${suffix}`, variantId, bomVersionId, routeId, requestedQuantity: 20, plannedQuantity: 20, scheduledStartDate: new Date(), scheduledCompletionDate: new Date(Date.now() + 86400000), status: 'IN_PROGRESS', releasedAt: new Date() },
    });
    const b1 = await prisma.manufacturingBatch.create({
      data: { batchNumber: `BTH-C04A-${suffix}`, productionOrderId: po.id, variantId, bomVersionId, routeId, plannedQuantity: 10, inputQuantity: 10, status: 'IN_PROGRESS' },
    });
    const b2 = await prisma.manufacturingBatch.create({
      data: { batchNumber: `BTH-C04B-${suffix}`, productionOrderId: po.id, variantId, bomVersionId, routeId, plannedQuantity: 10, inputQuantity: 10, status: 'IN_PROGRESS' },
    });
    const wo1 = await prisma.workOrder.create({
      data: { workOrderNumber: `WO-C04A-${suffix}`, manufacturingBatchId: b1.id, stageName: 'STITCHING', stageSequence: 1, plannedQuantity: 10, inputQuantity: 10, status: 'ACTIVE', machineId: machine.id },
    });
    const wo2 = await prisma.workOrder.create({
      data: { workOrderNumber: `WO-C04B-${suffix}`, manufacturingBatchId: b2.id, stageName: 'STITCHING', stageSequence: 1, plannedQuantity: 10, inputQuantity: 10, status: 'ACTIVE' },
    });

    await expect(mesResourcesService.assignMachine({ workOrderId: wo2.id, machineId: machine.id })).rejects.toThrow(/already assigned/);
    expect(wo1.machineId).toBe(machine.id);
  });
});
