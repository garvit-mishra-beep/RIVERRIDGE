import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { prisma } from '../../../apps/api/src/lib/prisma';
import { discoverAllEndpoints } from '../api-inventory';
import {
  CompleteEndpointRecord,
  getCsrf,
  runMeasuredEndpoint,
} from '../benchmark-core';

export async function benchmarkDomainMesQuality(
  app: Express,
  ownerCookie: string,
  workerId: string,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void
): Promise<void> {
  const lmMuts = discoverAllEndpoints().filter(
    (e) => e.module === 'worker/mes' && e.isMutation
  );
  if (lmMuts.every((e) => progress[`${e.method} ${e.path}`]?.classification === 'Successfully benchmarked')) {
    return;
  }
  const csrf = await getCsrf(app);
  const suf = randomUUID().slice(0, 6).toUpperCase();
  const wh = await prisma.warehouse.findFirstOrThrow({
    where: { isActive: true, stockPositions: { some: {} } },
    orderBy: { code: 'asc' },
  });
  const supplier = await prisma.supplier.findFirstOrThrow();
  const machine = await prisma.machine.findFirstOrThrow();
  const fabricMat = await prisma.rawMaterial.findFirstOrThrow({ where: { uom: 'METERS' } });
  const bom = await prisma.bOM.findFirstOrThrow({
    where: { versions: { some: { status: 'APPROVED' } } },
    include: {
      product: { include: { variants: { take: 1 } } },
      versions: { where: { status: 'APPROVED' }, take: 1 },
    },
  });
  const variant = bom.product.variants[0];
  const bomVer = bom.versions[0];

  // Ensure route has at least 2 stages
  let route = await prisma.manufacturingRoute.findFirstOrThrow({
    where: { isActive: true, stages: { some: {} } },
    include: { stages: { orderBy: { stageNumber: 'asc' } } },
  });
  if (route.stages.length < 2) {
    route = await prisma.manufacturingRoute.create({
      data: {
        routeCode: `RT-M18-${suf}`,
        name: `Bench MES Route ${suf}`,
        category: 'SHIRTS',
        isActive: true,
        isApproved: true,
        stages: {
          create: [
            { stageNumber: 1, stageName: 'CUTTING', standardHours: 0.5, samMinutes: 20 },
            { stageNumber: 2, stageName: 'STITCHING', standardHours: 1.0, samMinutes: 40 },
          ],
        },
      },
      include: { stages: { orderBy: { stageNumber: 'asc' } } },
    });
  }

  await prisma.materialStockPosition.upsert({
    where: { materialId_warehouseId: { materialId: fabricMat.id, warehouseId: wh.id } },
    create: { materialId: fabricMat.id, warehouseId: wh.id, physicalQuantity: 5000, availableQuantity: 5000, uom: fabricMat.uom },
    update: { physicalQuantity: { increment: 5000 }, availableQuantity: { increment: 5000 } },
  });

  // Prepare 5 isolated factory pipelines: each has ProductionOrder, MaterialBatch, FabricRoll
  const poIds: string[] = [];
  const matBatchIds: string[] = [];
  const rollIds: string[] = [];

  for (let i = 0; i < 5; i++) {
    const mb = await prisma.materialBatch.create({
      data: {
        batchCode: `MB-M18-${suf}-${i}`,
        materialId: fabricMat.id,
        supplierId: supplier.id,
        warehouseId: wh.id,
        initialQuantity: 500,
        remainingQuantity: 500,
        uom: fabricMat.uom,
        unitCostPaise: 25000,
        inspectionStatus: 'ACCEPTED',
      },
    });
    matBatchIds.push(mb.id);

    const rl = await prisma.fabricRoll.create({
      data: {
        rollCode: `RL-M18-${suf}-${i}`,
        materialBatchId: mb.id,
        fabricType: 'Cotton Oxford',
        color: 'White',
        dyeLot: `DL-M18-${suf}-${i}`,
        widthInches: 58,
        gsm: 150,
        unitCostPaise: 25000,
        initialLengthMeters: 500,
        remainingLengthMeters: 500,
        qualityStatus: 'AVAILABLE',
        warehouseId: wh.id,
      },
    });
    rollIds.push(rl.id);

    const po = await prisma.productionOrder.create({
      data: {
        orderNumber: `PRO-M18-${suf}-${i}`,
        variantId: variant.id,
        bomVersionId: bomVer.id,
        routeId: route.id,
        allocationPool: 'ONLINE',
        requestedQuantity: 20,
        plannedQuantity: 20,
        scheduledStartDate: new Date(),
        scheduledCompletionDate: new Date(Date.now() + 7 * 86400000),
        status: 'APPROVED',
        estimatedCostPaise: 500000n,
        releasedAt: new Date(),
      },
    });
    poIds.push(po.id);
  }

  // 1. POST /api/v1/worker/mes/orders/:id/start
  if (progress['POST /api/v1/worker/mes/orders/:id/start']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/orders/:id/start'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/orders/:id/start',
      module: 'worker/mes',
      scenario: 'Start released production order on shopfloor',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/orders/${poIds[i]}/start`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'IN_PROGRESS' };
      },
    });
    onBatchSave();
  }

  // 2. POST /api/v1/worker/mes/batches
  const batchIds: string[] = [];
  if (progress['POST /api/v1/worker/mes/batches']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/batches'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/batches',
      module: 'worker/mes',
      scenario: 'Create production batch against active production order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/batches')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ productionOrderId: poIds[i], plannedQuantity: 20 });
        if (res.body?.data?.id) batchIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  // 3. POST /api/v1/worker/mes/batches/:id/work-orders
  const workOrderPairs: Array<{ cutId: string; nextId: string }> = [];
  if (progress['POST /api/v1/worker/mes/batches/:id/work-orders']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/batches/:id/work-orders'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/batches/:id/work-orders',
      module: 'worker/mes',
      scenario: 'Generate sequential stage work orders from manufacturing route',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/batches/${batchIds[i]}/work-orders`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        const wos = res.body?.data || [];
        if (wos.length >= 2) workOrderPairs.push({ cutId: wos[0].id, nextId: wos[1].id });
        return { res };
      },
    });
    onBatchSave();
  }

  // 4. POST /api/v1/worker/mes/materials/issue
  const issueIds: string[] = [];
  if (progress['POST /api/v1/worker/mes/materials/issue']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/materials/issue'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/materials/issue',
      module: 'worker/mes',
      scenario: 'Issue traceable fabric roll meters from store to production batch',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/materials/issue')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            productionOrderId: poIds[i],
            manufacturingBatchId: batchIds[i],
            materialId: fabricMat.id,
            warehouseId: wh.id,
            materialBatchId: matBatchIds[i],
            fabricRollId: rollIds[i],
            quantity: 40,
            isAdditionalIssue: true,
            idempotencyKey: `mes-iss-${suf}-${i}`,
          });
        if (res.body?.data?.id) issueIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  // 5. Work orders: start -> pause -> resume -> consume -> return -> cutting -> bundle -> split -> merge -> remnant -> output -> wip transfer
  if (progress['POST /api/v1/worker/mes/work-orders/:id/start']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/work-orders/:id/start'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/work-orders/:id/start',
      module: 'worker/mes',
      scenario: 'Start stage work order on shopfloor',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/work-orders/${workOrderPairs[i].cutId}/start`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/work-orders/:id/pause']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/work-orders/:id/pause'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/work-orders/:id/pause',
      module: 'worker/mes',
      scenario: 'Pause active shopfloor work order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/work-orders/${workOrderPairs[i].cutId}/pause`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/work-orders/:id/resume']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/work-orders/:id/resume'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/work-orders/:id/resume',
      module: 'worker/mes',
      scenario: 'Resume paused shopfloor work order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/work-orders/${workOrderPairs[i].cutId}/resume`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/materials/consume']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/materials/consume'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/materials/consume',
      module: 'worker/mes',
      scenario: 'Record material consumption and planned cutting waste',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/materials/consume')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            workOrderId: workOrderPairs[i].cutId,
            materialIssueId: issueIds[i],
            quantityConsumed: 30,
            quantityWasted: 2,
            wasteType: 'PLANNED_WASTE',
          });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/materials/return']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/materials/return'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/materials/return',
      module: 'worker/mes',
      scenario: 'Return unused material back to raw material store',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/materials/return')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ materialIssueId: issueIds[i], quantity: 8, condition: 'GOOD', reason: 'Unused end roll' });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/cutting']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/cutting'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/cutting',
      module: 'worker/mes',
      scenario: 'Log fabric cutting lay, marker efficiency & yield loss',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/cutting')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            workOrderId: workOrderPairs[i].cutId,
            fabricRollId: rollIds[i],
            markerRef: `MK-${suf}-${i}`,
            layersCount: 4,
            plannedCutQty: 20,
            actualCutQty: 20,
            fabricIssuedMeters: 40,
            fabricConsumedMeters: 30,
            cuttingLossMeters: 2,
            reusableRemnantMeters: 1,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  const bundleIds: string[] = [];
  if (progress['POST /api/v1/worker/mes/bundles']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/bundles'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/bundles',
      module: 'worker/mes',
      scenario: 'Create barcoded cut-panel garment bundle',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/bundles')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ manufacturingBatchId: batchIds[i], workOrderId: workOrderPairs[i].cutId, quantity: 20 });
        if (res.body?.data?.id) bundleIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  const splitPairs: Array<[string, string]> = [];
  if (progress['POST /api/v1/worker/mes/bundles/:id/split']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/bundles/:id/split'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/bundles/:id/split',
      module: 'worker/mes',
      scenario: 'Split garment bundle into child bundle while conserving total units',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/bundles/${bundleIds[i]}/split`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ splitQuantity: 8 });
        const childId = res.body?.data?.childBundle?.id || res.body?.data?.id;
        if (childId) splitPairs.push([bundleIds[i], childId]);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/bundles/merge']?.classification !== 'Successfully benchmarked') {
    // Ensure fresh 2 mergeable bundles per iteration
    const mergeSets: string[][] = [];
    for (let i = 0; i < 5; i++) {
      const b1 = await request(app)
        .post('/api/v1/worker/mes/bundles')
        .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
        .set('X-CSRF-Token', csrf.token)
        .send({ manufacturingBatchId: batchIds[i], workOrderId: workOrderPairs[i].cutId, quantity: 5 });
      const b2 = await request(app)
        .post('/api/v1/worker/mes/bundles')
        .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
        .set('X-CSRF-Token', csrf.token)
        .send({ manufacturingBatchId: batchIds[i], workOrderId: workOrderPairs[i].cutId, quantity: 5 });
      mergeSets.push([b1.body.data.id, b2.body.data.id]);
    }
    progress['POST /api/v1/worker/mes/bundles/merge'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/bundles/merge',
      module: 'worker/mes',
      scenario: 'Merge multiple garment bundles into consolidated bundle',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/bundles/merge')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ bundleIds: mergeSets[i], locationCode: 'LINE-A' });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/remnants']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/remnants'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/remnants',
      module: 'worker/mes',
      scenario: 'Register reusable fabric roll remnant piece',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/remnants')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ parentRollId: rollIds[i], lengthMeters: 2, returnToStock: false });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/work-orders/:id/output']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/work-orders/:id/output'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/work-orders/:id/output',
      module: 'worker/mes',
      scenario: 'Record completed work order stage output',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/work-orders/${workOrderPairs[i].cutId}/output`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ completedDelta: 20, defectiveDelta: 0 });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/wip/transfer']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/wip/transfer'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/wip/transfer',
      module: 'worker/mes',
      scenario: 'Hand off WIP output units to downstream stitching stage',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/wip/transfer')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            manufacturingBatchId: batchIds[i],
            fromWorkOrderId: workOrderPairs[i].cutId,
            toWorkOrderId: workOrderPairs[i].nextId,
            quantity: 20,
            idempotencyKey: `wip-b-${suf}-${i}`,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  // Workforce, Machines, Downtime, Maintenance, Exceptions
  if (progress['POST /api/v1/worker/mes/workforce/assign']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/workforce/assign'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/workforce/assign',
      module: 'worker/mes',
      scenario: 'Assign shopfloor operator hours & labor rate to work order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/workforce/assign')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ workOrderId: workOrderPairs[i].nextId, workerId, assignedHours: 4, laborCostRatePaise: 15000 });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/machines/assign']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/machines/assign'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/machines/assign',
      module: 'worker/mes',
      scenario: 'Assign manufacturing machine to work order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/machines/assign')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ workOrderId: workOrderPairs[i].nextId, machineId: machine.id });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/machines/downtime']?.classification !== 'Successfully benchmarked') {
    const dtMachines: string[] = [];
    for (let i = 0; i < 5; i++) {
      const dm = await prisma.machine.create({
        data: {
          machineCode: `MCH-DT-${suf}-${i}`,
          name: `Downtime Bench Machine ${i}`,
          machineType: machine.machineType,
          department: machine.department,
          status: machine.status,
        },
      });
      dtMachines.push(dm.id);
    }
    progress['POST /api/v1/worker/mes/machines/downtime'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/machines/downtime',
      module: 'worker/mes',
      scenario: 'Record machine setup/downtime log',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const now = Date.now();
        const res = await request(app)
          .post('/api/v1/worker/mes/machines/downtime')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            machineId: dtMachines[i],
            workOrderId: workOrderPairs[i]?.nextId ?? null,
            category: 'SETUP',
            reason: `Needle gauge calibration ${i}`,
            startTime: new Date(now - 600000).toISOString(),
            endTime: new Date(now).toISOString(),
          });
        return { res };
      },
    });
    onBatchSave();
  }

  const maintIds: string[] = [];
  if (progress['POST /api/v1/worker/mes/machines/maintenance']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/machines/maintenance'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/machines/maintenance',
      module: 'worker/mes',
      scenario: 'Schedule machine preventive maintenance window',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const now = Date.now();
        const res = await request(app)
          .post('/api/v1/worker/mes/machines/maintenance')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            machineId: machine.id,
            reason: `Routine lubrication ${i}`,
            priority: 'NORMAL',
            scheduledStart: new Date(now + 3600000).toISOString(),
            scheduledEnd: new Date(now + 7200000).toISOString(),
          });
        if (res.body?.data?.id) maintIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/machines/maintenance/:id/complete']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/machines/maintenance/:id/complete'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/machines/maintenance/:id/complete',
      module: 'worker/mes',
      scenario: 'Complete scheduled machine maintenance and restore status',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/machines/maintenance/${maintIds[i]}/complete`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/exceptions']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/exceptions'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/exceptions',
      module: 'worker/mes',
      scenario: 'Raise shopfloor production exception report',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/exceptions')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            productionOrderId: poIds[i],
            manufacturingBatchId: batchIds[i],
            workOrderId: workOrderPairs[i].nextId,
            category: 'THREAD_SHADE',
            severity: 'LOW',
            description: `Minor spool tension variance ${i}`,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  // Quality Inspections -> Rework -> Reinspect -> Packaging -> Receipts -> Cost -> Close
  const qiResults: Array<{ qiId: string; defectId: string }> = [];
  if (progress['POST /api/v1/worker/mes/quality/inspections']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/quality/inspections'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/quality/inspections',
      module: 'worker/mes',
      scenario: 'Record final finished goods quality inspection (18 pass, 2 rework)',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/quality/inspections')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            manufacturingBatchId: batchIds[i],
            inspectionType: 'FINAL_FINISHED_GOODS',
            inspectedQuantity: 20,
            approvedQuantity: 18,
            reworkQuantity: 2,
            rejectedQuantity: 0,
            defects: [
              {
                defectCode: 'SEAM-OPEN',
                defectCategory: 'STITCHING',
                severity: 'MINOR',
                affectedQuantity: 2,
                description: 'Loose side stitch',
              },
            ],
          });
        if (res.body?.data?.inspection?.id) {
          qiResults.push({ qiId: res.body.data.inspection.id, defectId: res.body.data.defects[0].id });
        }
        return { res };
      },
    });
    onBatchSave();
  }

  const reworkIds: string[] = [];
  if (progress['POST /api/v1/worker/mes/quality/rework']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/quality/rework'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/quality/rework',
      module: 'worker/mes',
      scenario: 'Dispatch defective garments to rework station',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/quality/rework')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ defectId: qiResults[i].defectId, quantityForRework: 2, instructions: 'Restitch seam' });
        if (res.body?.data?.id) reworkIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/quality/rework/:id/reinspect']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/quality/rework/:id/reinspect'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/quality/rework/:id/reinspect',
      module: 'worker/mes',
      scenario: 'Re-inspect completed rework batch (1 pass, 1 scrap)',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/quality/rework/${reworkIds[i]}/reinspect`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ passedQuantity: 1, rejectedQuantity: 1 });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/packaging']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/packaging'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/packaging',
      module: 'worker/mes',
      scenario: 'Package QC-approved finished garments into cartons',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/packaging')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            manufacturingBatchId: batchIds[i],
            qualityInspectionId: qiResults[i].qiId,
            packedQuantity: 19,
            cartonCount: 2,
            idempotencyKey: `pkg-b-${suf}-${i}`,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/receipts']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/receipts'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/receipts',
      module: 'worker/mes',
      scenario: 'Receive QC-passed finished goods into inventory pool',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/mes/receipts')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            manufacturingBatchId: batchIds[i],
            qualityInspectionId: qiResults[i].qiId,
            warehouseId: wh.id,
            quantity: 19,
            idempotencyKey: `fgr-b-${suf}-${i}`,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/batches/:id/cost']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/batches/:id/cost'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/batches/:id/cost',
      module: 'worker/mes',
      scenario: 'Roll up actual material, labor & rework cost record for batch',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/batches/${batchIds[i]}/cost`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/mes/orders/:id/close']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/mes/orders/:id/close'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/mes/orders/:id/close',
      module: 'worker/mes',
      scenario: 'Close completed production order and finalize capacity',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/mes/orders/${poIds[i]}/close`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ warehouseId: wh.id });
        return { res, verifyDb: async () => res.body?.data?.status === 'COMPLETED' };
      },
    });
    onBatchSave();
  }
}
