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

describe('Phase 13 — Product Engineering, BOM, Routing, Tech Packs & Costing (Integration)', () => {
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

    const engReadPerm = await prisma.permission.findUniqueOrThrow({ where: { code: 'ENGINEERING_READ' } });
    const role = await prisma.role.create({
      data: { name: `P13_VIEWER_${randomUUID().slice(0, 6)}`, description: 'Limited engineering viewer' },
    });
    limitedRoleId = role.id;
    await prisma.rolePermission.create({ data: { roleId: role.id, permissionId: engReadPerm.id } });
    const pwHash = await hashPassword('LimitedPass123!');
    const w = await prisma.worker.create({
      data: {
        employeeCode: `EMP-P13-${randomUUID().slice(0, 4).toUpperCase()}`,
        fullName: 'Limited Engineering Viewer',
        email: `p13.viewer.${randomUUID().slice(0, 6)}@riverridge.local`,
        passwordHash: pwHash,
        department: 'Engineering',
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
  });

  afterAll(async () => {
    if (limitedWorkerId) await prisma.worker.delete({ where: { id: limitedWorkerId } }).catch(() => {});
    if (limitedRoleId) await prisma.role.delete({ where: { id: limitedRoleId } }).catch(() => {});
    await prisma.$disconnect();
  });

  it('01. Enforces worker authentication, customer audience isolation, RBAC & private cost protection', async () => {
    const unauth = await request(app).get('/api/v1/worker/engineering/dashboard');
    expect(unauth.status).toBe(401);

    const custBlocked = await request(app)
      .get('/api/v1/worker/engineering/dashboard')
      .set('Cookie', customerCookie);
    expect(custBlocked.status).toBe(401);

    const limDash = await request(app)
      .get('/api/v1/worker/engineering/dashboard')
      .set('Cookie', limitedCookie);
    expect(limDash.status).toBe(200);
    expect(limDash.body.data.missingCostEstimates).toBeNull();

    const bom = await prisma.bOMVersion.findFirstOrThrow();
    const limCost = await request(app)
      .get(`/api/v1/worker/engineering/bom-versions/${bom.id}/cost`)
      .set('Cookie', limitedCookie);
    expect(limCost.status).toBe(403);
  });

  it('02. Executes full multi-level BOM, cycle prevention, immutability, explosion, ECR, routing DAG & costing lifecycle', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const csrf = await getCsrf();
    const product = await prisma.product.findFirstOrThrow({ include: { variants: true } });
    const materials = await prisma.rawMaterial.findMany({ where: { isActive: true }, take: 3 });
    const matFabric = materials[0];
    const matTrim = materials[1];

    // 1. Manufacturing Route DAG validation (rejects cycle, accepts valid DAG)
    const badRoute = await request(app)
      .post('/api/v1/worker/engineering/routes')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        routeCode: `RT-BAD-${suffix}`,
        name: 'Cyclic Route',
        category: 'SHIRTS',
        stages: [
          { stageNumber: 1, stageName: 'CUTTING', standardHours: 1, dependsOnStage: 2 },
          { stageNumber: 2, stageName: 'STITCHING', standardHours: 2, dependsOnStage: 1 },
        ],
      });
    expect(badRoute.status).toBe(409);

    const goodRoute = await request(app)
      .post('/api/v1/worker/engineering/routes')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        routeCode: `RT-SHIRT-${suffix}`,
        name: `Heritage Shirt Route ${suffix}`,
        category: 'SHIRTS',
        stages: [
          { stageNumber: 1, stageName: 'CUTTING', standardHours: 0.5, samMinutes: 20, setupMinutes: 5, workCentre: 'WC-CUT', requiresQc: false },
          { stageNumber: 2, stageName: 'STITCHING', standardHours: 1.0, samMinutes: 40, setupMinutes: 5, workCentre: 'WC-SEW', requiresQc: true, dependsOnStage: 1 },
        ],
      });
    expect(goodRoute.status).toBe(201);
    const routeId = goodRoute.body.data.id;

    // 2. Create Subassembly BOM (Collar) & Approve v1
    const subBomRes = await request(app)
      .post('/api/v1/worker/engineering/boms')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        bomCode: `BOM-COLLAR-${suffix}`,
        productId: product.id,
        name: `Collar Subassembly ${suffix}`,
        bomType: 'SUBASSEMBLY',
        outputQuantity: 1,
      });
    expect(subBomRes.status).toBe(201);
    const subV1Id = subBomRes.body.data.versions[0].id;

    const addSubComp = await request(app)
      .post(`/api/v1/worker/engineering/bom-versions/${subV1Id}/components`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        materialId: matTrim.id,
        componentDescription: 'Collar Interlining',
        requiredQuantity: 0.2,
        uom: matTrim.uom,
        wastageAllowancePercent: 10,
      });
    expect(addSubComp.status).toBe(201);

    const appSub = await request(app)
      .post(`/api/v1/worker/engineering/bom-versions/${subV1Id}/approve`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({});
    expect(appSub.status).toBe(200);

    // 3. Create Parent Product BOM + link Route + add Fabric + add Collar Subassembly + Variant Override
    const parentBomRes = await request(app)
      .post('/api/v1/worker/engineering/boms')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        bomCode: `BOM-OXF-${suffix}`,
        productId: product.id,
        name: `Heritage Oxford Shirt ${suffix}`,
        bomType: 'PRODUCT',
        outputQuantity: 1,
        routeId,
      });
    expect(parentBomRes.status).toBe(201);
    const parentBomId = parentBomRes.body.data.id;
    const parentV1Id = parentBomRes.body.data.versions[0].id;

    const comp1 = await request(app)
      .post(`/api/v1/worker/engineering/bom-versions/${parentV1Id}/components`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        materialId: matFabric.id,
        componentDescription: 'Oxford Body Fabric',
        requiredQuantity: 1.8,
        uom: matFabric.uom,
        wastageAllowancePercent: 5,
      });
    expect(comp1.status).toBe(201);

    const comp2 = await request(app)
      .post(`/api/v1/worker/engineering/bom-versions/${parentV1Id}/components`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        materialId: matTrim.id,
        childBomVersionId: subV1Id,
        componentDescription: 'Collar Subassembly',
        requiredQuantity: 1,
        uom: matTrim.uom,
        wastageAllowancePercent: 0,
      });
    expect(comp2.status).toBe(201);

    // Variant override for first SKU
    const ovRes = await request(app)
      .post(`/api/v1/worker/engineering/bom-components/${comp1.body.data.id}/overrides`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        variantId: product.variants[0].id,
        overrideQuantity: 2.0,
      });
    expect(ovRes.status).toBe(201);

    // Circular BOM test: creating revision on subassembly and adding parentV1Id must be rejected!
    const subRev = await request(app)
      .post(`/api/v1/worker/engineering/boms/${subBomRes.body.data.id}/revisions`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ revisionReason: 'Test cycle guard' });
    expect(subRev.status).toBe(201);

    const cycleRes = await request(app)
      .post(`/api/v1/worker/engineering/bom-versions/${subRev.body.data.id}/components`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        materialId: matFabric.id,
        childBomVersionId: parentV1Id,
        componentDescription: 'Cyclic Parent Link',
        requiredQuantity: 1,
        uom: matFabric.uom,
      });
    expect(cycleRes.status).toBe(409);

    // 4. Submit & Approve Parent BOM v1 -> check immutability
    const subParent = await request(app)
      .post(`/api/v1/worker/engineering/bom-versions/${parentV1Id}/submit`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({});
    expect(subParent.status).toBe(200);

    const appParent = await request(app)
      .post(`/api/v1/worker/engineering/bom-versions/${parentV1Id}/approve`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({});
    expect(appParent.status).toBe(200);

    // Approved version must be immutable
    const editApproved = await request(app)
      .post(`/api/v1/worker/engineering/bom-versions/${parentV1Id}/components`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        materialId: matFabric.id,
        componentDescription: 'Illegal edit',
        requiredQuantity: 1,
        uom: matFabric.uom,
      });
    expect(editApproved.status).toBe(409);

    // 5. Recursive BOM Explosion for 100 units (with variant override -> 2.0 * 1.05 * 100 = 210, collar -> 0.2 * 1.1 * 100 = 22)
    const expRes = await request(app)
      .get(`/api/v1/worker/engineering/bom-versions/${parentV1Id}/explode?quantity=100&variantId=${product.variants[0].id}`)
      .set('Cookie', ownerCookie);
    expect(expRes.status).toBe(200);
    const fabricReq = expRes.body.data.requirements.find((r: any) => r.materialId === matFabric.id);
    const trimReq = expRes.body.data.requirements.find((r: any) => r.materialId === matTrim.id);
    expect(fabricReq.grossQuantity).toBe(210);
    expect(trimReq.grossQuantity).toBe(22);

    // 6. Standard Cost Sheet & Where-Used
    const costRes = await request(app)
      .get(`/api/v1/worker/engineering/bom-versions/${parentV1Id}/cost?quantity=1`)
      .set('Cookie', ownerCookie);
    expect(costRes.status).toBe(200);
    expect(costRes.body.data.labourCostPaise).toBe(9000); // (20+40) SAM * 150 paise
    expect(costRes.body.data.totalCostPaise).toBeGreaterThan(9000);

    const wuRes = await request(app)
      .get(`/api/v1/worker/engineering/where-used/${matFabric.id}`)
      .set('Cookie', ownerCookie);
    expect(wuRes.status).toBe(200);
    expect(wuRes.body.data.some((w: any) => w.bomId === parentBomId)).toBe(true);

    // 7. ECR -> Execute -> Version 2 -> Compare v1 vs v2 -> Tech Pack -> Readiness
    const ecrRes = await request(app)
      .post('/api/v1/worker/engineering/ecrs')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        productId: product.id,
        bomId: parentBomId,
        currentVersionId: parentV1Id,
        title: 'Adjust thread allowance',
        reason: 'Pattern optimisation',
      });
    expect(ecrRes.status).toBe(201);

    const execEcr = await request(app)
      .post(`/api/v1/worker/engineering/ecrs/${ecrRes.body.data.id}/execute`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ idempotencyKey: `ecr-exec-${suffix}` });
    expect(execEcr.status).toBe(200);
    const v2Id = execEcr.body.data.executedVersionId;
    expect(v2Id).toBeTruthy();

    const cmpRes = await request(app)
      .get(`/api/v1/worker/engineering/boms/compare?v1=${parentV1Id}&v2=${v2Id}`)
      .set('Cookie', ownerCookie);
    expect(cmpRes.status).toBe(200);
    expect(cmpRes.body.data.v1Number).toBe(1);
    expect(cmpRes.body.data.v2Number).toBe(2);

    const tpRes = await request(app)
      .post('/api/v1/worker/engineering/technical-packs')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        packCode: `TP-${suffix}`,
        productId: product.id,
        bomVersionId: parentV1Id,
        routeId,
        garmentDescription: 'Synthetic Heritage Oxford Tech Pack',
        measurementsJson: { chestCm: 108, toleranceCm: 1.0 },
      });
    expect(tpRes.status).toBe(201);

    const readyRes = await request(app)
      .get(`/api/v1/worker/engineering/readiness/${product.id}`)
      .set('Cookie', ownerCookie);
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.hasApprovedBom).toBe(true);
  });
});
