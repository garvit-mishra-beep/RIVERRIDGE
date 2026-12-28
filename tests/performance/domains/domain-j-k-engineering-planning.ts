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

export async function benchmarkDomainEngineeringPlanning(
  app: Express,
  ownerCookie: string,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void
): Promise<void> {
  const jkMuts = discoverAllEndpoints().filter(
    (e) => (e.module === 'worker/engineering' || e.module === 'worker/planning') && e.isMutation
  );
  if (jkMuts.every((e) => progress[`${e.method} ${e.path}`]?.classification === 'Successfully benchmarked')) {
    return;
  }
  const csrf = await getCsrf(app);
  const ownerWorker = await prisma.worker.findUniqueOrThrow({ where: { employeeCode: 'EMP-001' } });
  const suf = randomUUID().slice(0, 6).toUpperCase();
  const product = await prisma.product.findFirstOrThrow({
    where: { status: 'PUBLISHED' },
    include: { variants: { take: 1 } },
  });
  const materials = await prisma.rawMaterial.findMany({ where: { isActive: true }, take: 2 });
  const matA = materials[0];
  const matB = materials[1] || materials[0];
  const wh = await prisma.warehouse.findFirstOrThrow({
    where: { isActive: true, stockPositions: { some: {} } },
    orderBy: { code: 'asc' },
  });

  // --- DOMAIN J: ENGINEERING (14 mutations) ---
  const routeIds: string[] = [];
  if (progress['POST /api/v1/worker/engineering/routes']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/routes'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/routes',
      module: 'worker/engineering',
      scenario: 'Create garment manufacturing routing DAG with SAM standards',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/engineering/routes')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            routeCode: `RT-B-${suf}-${i}`,
            name: `Bench Route ${suf} ${i}`,
            category: 'SHIRTS',
            stages: [
              { stageNumber: 1, stageName: 'CUTTING', standardHours: 0.5, samMinutes: 20, setupMinutes: 5, workCentre: 'WC-CUT' },
              { stageNumber: 2, stageName: 'STITCHING', standardHours: 1.0, samMinutes: 40, setupMinutes: 5, workCentre: 'WC-SEW', dependsOnStage: 1 },
            ],
          });
        if (res.body?.data?.id) routeIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/engineering/routes/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/routes/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/routes/:id/approve',
      module: 'worker/engineering',
      scenario: 'Approve manufacturing routing definition',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/engineering/routes/${routeIds[i]}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  const bomEntries: Array<{ bomId: string; v1Id: string }> = [];
  if (progress['POST /api/v1/worker/engineering/boms']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/boms'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/boms',
      module: 'worker/engineering',
      scenario: 'Create product BOM with initial v1 draft',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/engineering/boms')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            bomCode: `BOM-B-${suf}-${i}`,
            productId: product.id,
            name: `Bench BOM ${suf} ${i}`,
            bomType: 'PRODUCT',
            outputQuantity: 1,
            routeId: routeIds[i],
          });
        if (res.body?.data?.id) {
          bomEntries.push({ bomId: res.body.data.id, v1Id: res.body.data.versions[0].id });
        }
        return { res };
      },
    });
    onBatchSave();
  }

  const componentIds: string[] = [];
  if (progress['POST /api/v1/worker/engineering/bom-versions/:versionId/components']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/bom-versions/:versionId/components'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/bom-versions/:versionId/components',
      module: 'worker/engineering',
      scenario: 'Add raw material component line to BOM version',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/engineering/bom-versions/${bomEntries[i].v1Id}/components`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            materialId: matA.id,
            componentDescription: `Primary Fabric ${i}`,
            requiredQuantity: 1.8,
            uom: matA.uom,
            wastageAllowancePercent: 5,
          });
        if (res.body?.data?.id) componentIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/engineering/bom-components/:componentId/overrides']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/bom-components/:componentId/overrides'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/bom-components/:componentId/overrides',
      module: 'worker/engineering',
      scenario: 'Add SKU-specific consumption override to BOM component',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/engineering/bom-components/${componentIds[i]}/overrides`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            variantId: product.variants[0].id,
            overrideQuantity: 2.0,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/engineering/bom-versions/:versionId/submit']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/bom-versions/:versionId/submit'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/bom-versions/:versionId/submit',
      module: 'worker/engineering',
      scenario: 'Submit BOM version for engineering sign-off',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/engineering/bom-versions/${bomEntries[i].v1Id}/submit`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/engineering/bom-versions/:versionId/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/bom-versions/:versionId/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/bom-versions/:versionId/approve',
      module: 'worker/engineering',
      scenario: 'Approve BOM version and lock immutability',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/engineering/bom-versions/${bomEntries[i].v1Id}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({});
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/engineering/boms/:id/revisions']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/boms/:id/revisions'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/boms/:id/revisions',
      module: 'worker/engineering',
      scenario: 'Create next BOM revision cloning approved components',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/engineering/boms/${bomEntries[i].bomId}/revisions`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ revisionReason: `Bench revision ${i}` });
        return { res };
      },
    });
    onBatchSave();
  }

  const subIds: string[] = [];
  if (progress['POST /api/v1/worker/engineering/substitutions']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/substitutions'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/substitutions',
      module: 'worker/engineering',
      scenario: 'Propose approved raw material substitution rule',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/engineering/substitutions')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            originalMaterialId: matA.id,
            substituteMaterialId: matB.id,
            bomComponentId: componentIds[i],
            productId: product.id,
            conversionRatio: 1,
            reason: `Equivalent weave spec ${i}`,
          });
        if (res.body?.data?.id) subIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/engineering/substitutions/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/substitutions/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/substitutions/:id/approve',
      module: 'worker/engineering',
      scenario: 'Approve material substitution rule',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/engineering/substitutions/${subIds[i]}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  const ecrIds: string[] = [];
  if (progress['POST /api/v1/worker/engineering/ecrs']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/ecrs'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/ecrs',
      module: 'worker/engineering',
      scenario: 'Create engineering change request (ECR)',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/engineering/ecrs')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            productId: product.id,
            bomId: bomEntries[i].bomId,
            currentVersionId: bomEntries[i].v1Id,
            title: `Bench ECR ${suf} ${i}`,
            reason: 'Update collar stitching tolerance',
            proposedChangesJson: { stitchDensity: '14 SPI' },
          });
        if (res.body?.data?.id) ecrIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/engineering/ecrs/:id/execute']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/ecrs/:id/execute'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/ecrs/:id/execute',
      module: 'worker/engineering',
      scenario: 'Approve & execute ECR to emit new BOM revision',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/engineering/ecrs/${ecrIds[i]}/execute`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ idempotencyKey: `ecr-${suf}-${i}` });
        return { res };
      },
    });
    onBatchSave();
  }

  const tpIds: string[] = [];
  if (progress['POST /api/v1/worker/engineering/technical-packs']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/technical-packs'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/technical-packs',
      module: 'worker/engineering',
      scenario: 'Create garment technical specification pack',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/engineering/technical-packs')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            packCode: `TP-B-${suf}-${i}`,
            productId: product.id,
            bomVersionId: bomEntries[i].v1Id,
            routeId: routeIds[i],
            garmentDescription: 'Bench Oxford Shirt Spec',
          });
        if (res.body?.data?.id) tpIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/engineering/technical-packs/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/engineering/technical-packs/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/engineering/technical-packs/:id/approve',
      module: 'worker/engineering',
      scenario: 'Approve garment technical pack',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/engineering/technical-packs/${tpIds[i]}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  // Also ensure GET /explode has 20 samples cleanly if needed (covered by domain-reads)

  // --- DOMAIN K: PLANNING (6 mutations) ---
  const runIds: string[] = [];
  if (progress['POST /api/v1/worker/planning/runs']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/planning/runs'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/planning/runs',
      module: 'worker/planning',
      scenario: 'Execute MRP planning run & demand netting simulation',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/planning/runs')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            horizonDays: 30,
            lotMultiple: 50,
            isScenario: true,
            scenarioName: `P18B_RUN_${suf}_${i}`,
          });
        const rId = res.body?.data?.run?.id || res.body?.data?.id;
        if (rId) runIds.push(rId);
        return { res };
      },
    });
    onBatchSave();
  }

  // Create 5 non-scenario runs if needed so approve works deterministically
  const liveRunIds: string[] = [];
  for (let i = 0; i < 5; i++) {
    const r = await prisma.planningRun.create({
      data: {
        runNumber: `PLN-B-${suf}-${i}`,
        horizonDays: 30,
        startDate: new Date(),
        endDate: new Date(Date.now() + 30 * 86400000),
        status: 'DRAFT',
        isScenario: false,
        createdByWorkerId: ownerWorker.id,
      },
    });
    liveRunIds.push(r.id);
  }

  if (progress['POST /api/v1/worker/planning/runs/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/planning/runs/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/planning/runs/:id/approve',
      module: 'worker/planning',
      scenario: 'Approve MRP planning run recommendations',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/planning/runs/${liveRunIds[i]}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/planning/calendars']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/planning/calendars'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/planning/calendars',
      module: 'worker/planning',
      scenario: 'Create finite-capacity factory shift calendar',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/planning/calendars')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            calendarCode: `CAL-B-${suf}-${i}`,
            name: `Bench Shift ${i}`,
            shiftName: `Shift ${i}`,
            startTimeHhmm: '09:00',
            endTimeHhmm: '18:00',
          });
        return { res };
      },
    });
    onBatchSave();
  }

  // Create 5 clean recommendations with enough material stock for override -> release -> cancel
  const bomApproved = await prisma.bOM.findFirstOrThrow({
    where: { versions: { some: { status: 'APPROVED' } } },
    include: {
      product: { include: { variants: { take: 1 } } },
      versions: { where: { status: 'APPROVED' }, take: 1, include: { components: true } },
    },
  });
  const bomVer = bomApproved.versions[0];
  for (const c of bomVer.components) {
    await prisma.materialStockPosition.upsert({
      where: { materialId_warehouseId: { materialId: c.materialId, warehouseId: wh.id } },
      create: { materialId: c.materialId, warehouseId: wh.id, physicalQuantity: 5000, availableQuantity: 5000, uom: c.uom },
      update: { physicalQuantity: { increment: 5000 }, availableQuantity: { increment: 5000 } },
    });
  }

  const recs: string[] = [];
  for (let i = 0; i < 5; i++) {
    const rec = await prisma.productionRecommendation.create({
      data: {
        recommendationCode: `REC-B-${suf}-${i}`,
        variantId: bomApproved.product.variants[0].id,
        bomVersionId: bomVer.id,
        allocationPool: 'SHARED',
        demandPeriod: '30D',
        currentStock: 0,
        proposedQuantity: 10,
        status: 'PROPOSED',
      },
    });
    recs.push(rec.id);
  }

  if (progress['POST /api/v1/worker/planning/recommendations/:id/override']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/planning/recommendations/:id/override'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/planning/recommendations/:id/override',
      module: 'worker/planning',
      scenario: 'Override MRP recommendation quantity and log decision reason',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/planning/recommendations/${recs[i]}/override`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ proposedQuantity: 12, decisionReason: 'Aligned with cutting bench' });
        return { res };
      },
    });
    onBatchSave();
  }

  const poReleaseIds: string[] = [];
  if (progress['POST /api/v1/worker/planning/orders/release']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/planning/orders/release'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/planning/orders/release',
      module: 'worker/planning',
      scenario: 'Release production order and atomically reserve materials & capacity',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/planning/orders/release')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            recommendationId: recs[i],
            warehouseId: wh.id,
            idempotencyKey: `pln-rel-${suf}-${i}`,
            priority: 'HIGH',
            reserveMaterials: true,
          });
        if (res.body?.data?.id) poReleaseIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/planning/orders/:id/cancel']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/planning/orders/:id/cancel'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/planning/orders/:id/cancel',
      module: 'worker/planning',
      scenario: 'Cancel unstarted production order and release material reservations',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/planning/orders/${poReleaseIds[i]}/cancel`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ reason: 'Benchmark release cleanup', warehouseId: wh.id });
        return { res };
      },
    });
    onBatchSave();
  }
}
