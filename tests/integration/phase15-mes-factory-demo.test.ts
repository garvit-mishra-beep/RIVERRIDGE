import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import { hashPassword } from '../../apps/api/src/lib/password';
import { prisma } from '../../apps/api/src/lib/prisma';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');
const CUST_PASSWORD = getPersonaPlaintextPassword('CUSTOMER');

describe('Phase 15 — Manufacturing Execution System & Complete Factory Demonstration (Integration)', () => {
  const app = createApp();

  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const cookie = res.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`)
    );
    return { token: res.body.data.csrfToken as string, cookie: cookie?.split(';')[0] || '' };
  }

  let ownerCookie = '';
  let customerCookie = '';
  let limitedCookie = '';
  let limitedWorkerId = '';
  let limitedRoleId = '';
  let warehouseId = '';

  beforeAll(async () => {
    const csrf1 = await getCsrf();
    const loginRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', csrf1.cookie)
      .set('X-CSRF-Token', csrf1.token)
      .send({ identifier: 'EMP-001', password: OWNER_PASSWORD });
    ownerCookie = loginRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))?.split(';')[0] || '';

    const csrf2 = await getCsrf();
    const custRes = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', csrf2.cookie)
      .set('X-CSRF-Token', csrf2.token)
      .send({ email: 'arjun.sharma@example.com', password: CUST_PASSWORD });
    customerCookie = custRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))?.split(';')[0] || '';

    const mfgReadPerm = await prisma.permission.findUniqueOrThrow({ where: { code: 'MANUFACTURING_READ' } });
    const role = await prisma.role.create({
      data: { name: `P15_VIEWER_${randomUUID().slice(0, 6)}`, description: 'Limited MES viewer' },
    });
    limitedRoleId = role.id;
    await prisma.rolePermission.create({ data: { roleId: role.id, permissionId: mfgReadPerm.id } });
    const pwHash = await hashPassword('LimitedPass123!');
    const w = await prisma.worker.create({
      data: {
        employeeCode: `EMP-P15-${randomUUID().slice(0, 4).toUpperCase()}`,
        fullName: 'Limited MES Viewer',
        email: `p15.viewer.${randomUUID().slice(0, 6)}@riverridge.local`,
        passwordHash: pwHash,
        department: 'Manufacturing',
        status: 'ACTIVE',
      },
    });
    limitedWorkerId = w.id;
    await prisma.workerRole.create({ data: { workerId: w.id, roleId: role.id } });

    const csrf3 = await getCsrf();
    const limRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', csrf3.cookie)
      .set('X-CSRF-Token', csrf3.token)
      .send({ identifier: w.employeeCode, password: 'LimitedPass123!' });
    limitedCookie = limRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))?.split(';')[0] || '';

    const wh = await prisma.warehouse.findFirstOrThrow({ orderBy: { code: 'asc' } });
    warehouseId = wh.id;
  });

  afterAll(async () => {
    if (limitedWorkerId) await prisma.worker.delete({ where: { id: limitedWorkerId } }).catch(() => {});
    if (limitedRoleId) await prisma.role.delete({ where: { id: limitedRoleId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('01. Enforces worker auth, customer isolation, RBAC & private cost redaction', async () => {
    const unauth = await request(app).get('/api/v1/worker/mes/dashboard');
    expect(unauth.status).toBe(401);

    const cust = await request(app).get('/api/v1/worker/mes/dashboard').set('Cookie', customerCookie);
    expect(cust.status).toBe(401);

    const limDash = await request(app).get('/api/v1/worker/mes/dashboard').set('Cookie', limitedCookie);
    expect(limDash.status).toBe(200);
    expect(limDash.body.data.actualManufacturingCostPaise).toBeNull();

    const csrf = await getCsrf();
    const limBatch = await request(app)
      .post('/api/v1/worker/mes/batches')
      .set('Cookie', `${limitedCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ productionOrderId: randomUUID(), plannedQuantity: 10 });
    expect(limBatch.status).toBe(403);
  });

  it('02. Executes complete 100-garment factory demonstration: material 168=150+12+6, bundles, work orders, QC 90+8(6 pass,2 rej)+2=96/4, packaging, partial FG receipt 60+36=96 & closure', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const csrf = await getCsrf();

    const bom = await prisma.bOM.findFirstOrThrow({
      where: { versions: { some: { status: 'APPROVED' } } },
      include: {
        product: { include: { variants: { take: 1 } } },
        versions: { where: { status: 'APPROVED' }, take: 1, include: { components: true } },
      },
    });
    const variant = bom.product.variants[0];
    const bomVer = bom.versions[0];
    const route = await prisma.manufacturingRoute.findFirstOrThrow({
      where: { isActive: true },
      include: { stages: { orderBy: { stageNumber: 'asc' } } },
    });

    const fabricMat = await prisma.rawMaterial.findFirstOrThrow({ where: { uom: 'METERS' } });
    const supplier = await prisma.supplier.findFirstOrThrow();

    await prisma.materialStockPosition.upsert({
      where: { materialId_warehouseId: { materialId: fabricMat.id, warehouseId } },
      create: { materialId: fabricMat.id, warehouseId, physicalQuantity: 500, availableQuantity: 500, uom: fabricMat.uom },
      update: { physicalQuantity: { increment: 500 }, availableQuantity: { increment: 500 } },
    });

    const matBatch = await prisma.materialBatch.create({
      data: {
        batchCode: `MB-P15-${suffix}`,
        materialId: fabricMat.id,
        supplierId: supplier.id,
        warehouseId,
        initialQuantity: 200,
        remainingQuantity: 200,
        uom: fabricMat.uom,
        unitCostPaise: 25000,
        inspectionStatus: 'ACCEPTED',
      },
    });
    const fabricRoll = await prisma.fabricRoll.create({
      data: {
        rollCode: `RL-P15-${suffix}`,
        materialBatchId: matBatch.id,
        fabricType: 'Oxford Cotton',
        color: 'White',
        dyeLot: `DL-${suffix}`,
        widthInches: 58,
        gsm: 145,
        unitCostPaise: 25000,
        initialLengthMeters: 200,
        remainingLengthMeters: 200,
        qualityStatus: 'AVAILABLE',
        warehouseId,
      },
    });

    const po = await prisma.productionOrder.create({
      data: {
        orderNumber: `PRO-DEMO-${suffix}`,
        variantId: variant.id,
        bomVersionId: bomVer.id,
        routeId: route.id,
        allocationPool: 'ONLINE',
        requestedQuantity: 100,
        plannedQuantity: 100,
        scheduledStartDate: new Date(),
        scheduledCompletionDate: new Date(Date.now() + 7 * 86400000),
        status: 'APPROVED',
        estimatedCostPaise: 4500000n,
        releasedAt: new Date(),
      },
    });

    // 1. Readiness & Start PO
    const readyRes = await request(app).get(`/api/v1/worker/mes/orders/${po.id}/readiness`).set('Cookie', ownerCookie);
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.readinessStatus).toBe('READY');

    const startPo = await request(app)
      .post(`/api/v1/worker/mes/orders/${po.id}/start`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);
    expect(startPo.status).toBe(200);
    expect(startPo.body.data.status).toBe('IN_PROGRESS');

    // 2. Create Batch (100) + verify excess (>100) rejected
    const excessBatch = await request(app)
      .post('/api/v1/worker/mes/batches')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ productionOrderId: po.id, plannedQuantity: 101 });
    expect(excessBatch.status).toBe(409);

    const batchRes = await request(app)
      .post('/api/v1/worker/mes/batches')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ productionOrderId: po.id, plannedQuantity: 100 });
    expect(batchRes.status).toBe(201);
    const batchId = batchRes.body.data.id;

    // 3. Issue 168m fabric from roll
    const posBefore = await prisma.materialStockPosition.findUniqueOrThrow({
      where: { materialId_warehouseId: { materialId: fabricMat.id, warehouseId } },
    });
    const issRes = await request(app)
      .post('/api/v1/worker/mes/materials/issue')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        productionOrderId: po.id,
        manufacturingBatchId: batchId,
        materialId: fabricMat.id,
        warehouseId,
        materialBatchId: matBatch.id,
        fabricRollId: fabricRoll.id,
        quantity: 168,
        isAdditionalIssue: true,
        idempotencyKey: `iss-168-${suffix}`,
      });
    expect(issRes.status).toBe(201);
    const issueId = issRes.body.data.id;

    const posAfterIssue = await prisma.materialStockPosition.findUniqueOrThrow({
      where: { materialId_warehouseId: { materialId: fabricMat.id, warehouseId } },
    });
    expect(Number(posAfterIssue.physicalQuantity)).toBeCloseTo(Number(posBefore.physicalQuantity) - 168, 2);

    // 4. Generate Work Orders (idempotent)
    const woGen1 = await request(app)
      .post(`/api/v1/worker/mes/batches/${batchId}/work-orders`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);
    expect(woGen1.status).toBe(201);
    const wos = woGen1.body.data;
    expect(wos.length).toBe(route.stages.length);

    const woGen2 = await request(app)
      .post(`/api/v1/worker/mes/batches/${batchId}/work-orders`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);
    expect(woGen2.body.data.length).toBe(wos.length);

    // 5. Start Cutting WO, record 150m consumed + 12m waste, return 6m unused (168 = 150 + 12 + 6)
    const cutWo = wos[0];
    await request(app)
      .post(`/api/v1/worker/mes/work-orders/${cutWo.id}/start`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);

    const consRes = await request(app)
      .post('/api/v1/worker/mes/materials/consume')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ workOrderId: cutWo.id, materialIssueId: issueId, quantityConsumed: 150, quantityWasted: 12, wasteType: 'PLANNED_WASTE' });
    expect(consRes.status).toBe(201);

    // Over-consumption (> 6m remaining) must fail
    const overCons = await request(app)
      .post('/api/v1/worker/mes/materials/consume')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ workOrderId: cutWo.id, materialIssueId: issueId, quantityConsumed: 10, quantityWasted: 0 });
    expect(overCons.status).toBe(409);

    const retRes = await request(app)
      .post('/api/v1/worker/mes/materials/return')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ materialIssueId: issueId, quantity: 6, condition: 'GOOD', reason: 'Unused end piece' });
    expect(retRes.status).toBe(200);
    expect(Number(retRes.body.data.returnedQuantity)).toBe(6);

    // 6. Cutting Record & Bundle Create/Split
    const bndRes = await request(app)
      .post('/api/v1/worker/mes/bundles')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ manufacturingBatchId: batchId, workOrderId: cutWo.id, quantity: 100 });
    expect(bndRes.status).toBe(201);
    const splitRes = await request(app)
      .post(`/api/v1/worker/mes/bundles/${bndRes.body.data.id}/split`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ splitQuantity: 40 });
    expect(splitRes.status).toBe(201);

    // 7. Partial Work Order Output (40 + 60 = 100) + WIP transfer
    const out1 = await request(app)
      .post(`/api/v1/worker/mes/work-orders/${cutWo.id}/output`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ completedDelta: 40, defectiveDelta: 0 });
    expect(out1.status).toBe(200);
    const out2 = await request(app)
      .post(`/api/v1/worker/mes/work-orders/${cutWo.id}/output`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ completedDelta: 60, defectiveDelta: 0 });
    expect(out2.status).toBe(200);
    expect(out2.body.data.status).toBe('COMPLETED');

    if (wos.length > 1) {
      const wipRes = await request(app)
        .post('/api/v1/worker/mes/wip/transfer')
        .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
        .set('X-CSRF-Token', csrf.token)
        .send({
          manufacturingBatchId: batchId,
          fromWorkOrderId: cutWo.id,
          toWorkOrderId: wos[1].id,
          quantity: 100,
          idempotencyKey: `wip-100-${suffix}`,
        });
      expect(wipRes.status).toBe(201);
    }

    // 8. Final Quality Inspection: 90 approved, 8 rework, 2 rejected
    const inspRes = await request(app)
      .post('/api/v1/worker/mes/quality/inspections')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        manufacturingBatchId: batchId,
        inspectionType: 'FINAL_FINISHED_GOODS',
        inspectedQuantity: 100,
        approvedQuantity: 90,
        reworkQuantity: 8,
        rejectedQuantity: 2,
        defects: [
          { defectCode: 'OPEN-SEAM', defectCategory: 'STITCHING', severity: 'MINOR', affectedQuantity: 8, description: 'Side seam open' },
        ],
      });
    expect(inspRes.status).toBe(201);
    const qiId = inspRes.body.data.inspection.id;
    const defectId = inspRes.body.data.defects[0].id;

    // 9. Rework 8 -> Reinspect: 6 pass, 2 rejected -> Final 96 approved, 4 rejected
    const rwRes = await request(app)
      .post('/api/v1/worker/mes/quality/rework')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ defectId, quantityForRework: 8, instructions: 'Restitch side seam' });
    expect(rwRes.status).toBe(201);

    const reinspRes = await request(app)
      .post(`/api/v1/worker/mes/quality/rework/${rwRes.body.data.id}/reinspect`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ passedQuantity: 6, rejectedQuantity: 2 });
    expect(reinspRes.status).toBe(200);

    // 10. Package 96 -> Receive 60 + 36 = 96 -> Reject excess 1
    const pkgRes = await request(app)
      .post('/api/v1/worker/mes/packaging')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ manufacturingBatchId: batchId, qualityInspectionId: qiId, packedQuantity: 96, cartonCount: 4, idempotencyKey: `pkg-${suffix}` });
    expect(pkgRes.status).toBe(201);

    const fgBefore = await prisma.stockPosition.findUnique({
      where: { warehouseId_variantId_pool: { warehouseId, variantId: variant.id, pool: 'ONLINE' } },
    });
    const availBefore = fgBefore?.available ?? 0;

    const r1 = await request(app)
      .post('/api/v1/worker/mes/receipts')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ manufacturingBatchId: batchId, qualityInspectionId: qiId, warehouseId, quantity: 60, idempotencyKey: `fgr1-${suffix}` });
    expect(r1.status).toBe(201);

    const r2 = await request(app)
      .post('/api/v1/worker/mes/receipts')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ manufacturingBatchId: batchId, qualityInspectionId: qiId, warehouseId, quantity: 36, idempotencyKey: `fgr2-${suffix}` });
    expect(r2.status).toBe(201);

    const rExcess = await request(app)
      .post('/api/v1/worker/mes/receipts')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ manufacturingBatchId: batchId, qualityInspectionId: qiId, warehouseId, quantity: 1, idempotencyKey: `fgr3-${suffix}` });
    expect(rExcess.status).toBe(409);

    const fgAfter = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId, variantId: variant.id, pool: 'ONLINE' } },
    });
    expect(fgAfter.available).toBe(availBefore + 96);

    // 11. Costing, Traceability & Closure
    const costRes = await request(app)
      .post(`/api/v1/worker/mes/batches/${batchId}/cost`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);
    expect(costRes.status).toBe(201);
    expect(costRes.body.data.materialCostPaise).toBeGreaterThan(0);

    const closeRes = await request(app)
      .post(`/api/v1/worker/mes/orders/${po.id}/close`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ warehouseId });
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.data.status).toBe('COMPLETED');
    expect(closeRes.body.data.completedQuantity).toBe(96);
  });
});
