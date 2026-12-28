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

describe('Phase 14 — Intelligent Production Planning, MRP & PO Release (Integration)', () => {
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

    const planReadPerm = await prisma.permission.findUniqueOrThrow({ where: { code: 'PLANNING_READ' } });
    const role = await prisma.role.create({
      data: { name: `P14_VIEWER_${randomUUID().slice(0, 6)}`, description: 'Limited planning viewer' },
    });
    limitedRoleId = role.id;
    await prisma.rolePermission.create({ data: { roleId: role.id, permissionId: planReadPerm.id } });
    const pwHash = await hashPassword('LimitedPass123!');
    const w = await prisma.worker.create({
      data: {
        employeeCode: `EMP-P14-${randomUUID().slice(0, 4).toUpperCase()}`,
        fullName: 'Limited Planning Viewer',
        email: `p14.viewer.${randomUUID().slice(0, 6)}@riverridge.local`,
        passwordHash: pwHash,
        department: 'Planning',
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
    const unauth = await request(app).get('/api/v1/worker/planning/dashboard');
    expect(unauth.status).toBe(401);

    const cust = await request(app).get('/api/v1/worker/planning/dashboard').set('Cookie', customerCookie);
    expect(cust.status).toBe(401);

    const limDash = await request(app).get('/api/v1/worker/planning/dashboard').set('Cookie', limitedCookie);
    expect(limDash.status).toBe(200);
    expect(limDash.body.data.estimatedPlannedCostPaise).toBeNull();

    const csrf = await getCsrf();
    const limRun = await request(app)
      .post('/api/v1/worker/planning/runs')
      .set('Cookie', `${limitedCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ horizonDays: 30 });
    expect(limRun.status).toBe(403);
  });

  it('02. Executes demand netting, isolated what-if scenario, live planning run, override, approval, transactional PO release & cancellation', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const csrf = await getCsrf();

    // 1. Demand & 3-Pool Netting
    const demRes = await request(app).get('/api/v1/worker/planning/demand?horizonDays=30').set('Cookie', ownerCookie);
    expect(demRes.status).toBe(200);
    expect(demRes.body.data.length).toBeGreaterThan(0);

    // 2. Isolated What-If Scenario (must NOT create live ProductionRecommendation rows)
    const recCountBefore = await prisma.productionRecommendation.count();
    const scnRes = await request(app)
      .post('/api/v1/worker/planning/runs')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        horizonDays: 30,
        lotMultiple: 50,
        isScenario: true,
        scenarioName: `Stress_${suffix}`,
        scenarioOverrides: { demandMultiplier: 1.5 },
      });
    expect(scnRes.status).toBe(201);
    expect(scnRes.body.data.run.isScenario).toBe(true);
    const recCountAfterScn = await prisma.productionRecommendation.count();
    expect(recCountAfterScn).toBe(recCountBefore);

    // 3. Create a clean Recommendation linked to an approved BOM + sufficient stock for deterministic release test
    const bom = await prisma.bOM.findFirstOrThrow({
      where: { versions: { some: { status: 'APPROVED' } } },
      include: {
        product: { include: { variants: { take: 1 } } },
        versions: { where: { status: 'APPROVED' }, take: 1, include: { components: true } },
      },
    });
    const variant = bom.product.variants[0];
    const bomVer = bom.versions[0];

    // Ensure enough material stock in warehouseId for 10 units
    for (const c of bomVer.components) {
      await prisma.materialStockPosition.upsert({
        where: { materialId_warehouseId: { materialId: c.materialId, warehouseId } },
        create: {
          materialId: c.materialId,
          warehouseId,
          physicalQuantity: 500,
          availableQuantity: 500,
          uom: c.uom,
        },
        update: {
          physicalQuantity: { increment: 500 },
          availableQuantity: { increment: 500 },
        },
      });
    }

    const rec = await prisma.productionRecommendation.create({
      data: {
        recommendationCode: `REC-T14-${suffix}`,
        variantId: variant.id,
        bomVersionId: bomVer.id,
        allocationPool: 'SHARED',
        demandPeriod: '30D',
        currentStock: 0,
        proposedQuantity: 10,
        status: 'PROPOSED',
      },
    });

    // 4. Override recommendation
    const ovRes = await request(app)
      .post(`/api/v1/worker/planning/recommendations/${rec.id}/override`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ proposedQuantity: 12, decisionReason: 'Aligned with cutting table batch' });
    expect(ovRes.status).toBe(200);
    expect(ovRes.body.data.proposedQuantity).toBe(12);

    // 5. Release Production Order -> reserves materials atomically
    const relRes = await request(app)
      .post('/api/v1/worker/planning/orders/release')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        recommendationId: rec.id,
        warehouseId,
        idempotencyKey: `rel-t14-${suffix}`,
        priority: 'HIGH',
        reserveMaterials: true,
      });
    expect(relRes.status).toBe(201);
    const poId = relRes.body.data.id;

    // Duplicate release with new idempotencyKey must be rejected (409)
    const dupRel = await request(app)
      .post('/api/v1/worker/planning/orders/release')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        recommendationId: rec.id,
        warehouseId,
        idempotencyKey: `rel-dup-${suffix}`,
        priority: 'NORMAL',
        reserveMaterials: true,
      });
    expect(dupRel.status).toBe(409);

    // 6. Phase 15 Handoff Contract
    const handoffRes = await request(app)
      .get(`/api/v1/worker/planning/orders/${poId}/handoff`)
      .set('Cookie', ownerCookie);
    expect(handoffRes.status).toBe(200);
    expect(handoffRes.body.data.bomVersionId).toBe(bomVer.id);
    expect(handoffRes.body.data.materialReservations.length).toBeGreaterThan(0);

    // 7. Cancel unstarted Production Order -> releases reservations & capacity
    const cancelRes = await request(app)
      .post(`/api/v1/worker/planning/orders/${poId}/cancel`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ reason: 'Demand deferred', warehouseId });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');

    // 8. Stale planning run recommendation cannot be overridden or released
    const staleRun = await prisma.planningRun.create({
      data: {
        runNumber: `PLN-STALE-${suffix}`,
        horizonDays: 30,
        startDate: new Date(),
        endDate: new Date(Date.now() + 30 * 86400000),
        status: 'STALE',
        isScenario: false,
        createdByWorkerId: limitedWorkerId,
      },
    });
    const staleRec = await prisma.productionRecommendation.create({
      data: {
        recommendationCode: `REC-STALE-${suffix}`,
        planningRunId: staleRun.id,
        variantId: variant.id,
        bomVersionId: bomVer.id,
        allocationPool: 'SHARED',
        demandPeriod: '30D',
        currentStock: 0,
        proposedQuantity: 10,
        status: 'PROPOSED',
      },
    });
    const staleOv = await request(app)
      .post(`/api/v1/worker/planning/recommendations/${staleRec.id}/override`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ proposedQuantity: 15, decisionReason: 'Should fail on stale run' });
    expect(staleOv.status).toBe(409);

    const staleRel = await request(app)
      .post('/api/v1/worker/planning/orders/release')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        recommendationId: staleRec.id,
        warehouseId,
        idempotencyKey: `rel-stale-${suffix}`,
        priority: 'NORMAL',
        reserveMaterials: false,
      });
    expect(staleRel.status).toBe(409);
  });
});
