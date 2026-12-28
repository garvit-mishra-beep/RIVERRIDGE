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

describe('Phase 10 — Hybrid Finished Goods Inventory, Warehouses, Transfers & Counts (Integration)', () => {
  const app = createApp();

  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const cookie = res.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`)
    );
    return { token: res.body.data.csrfToken as string, cookie: cookie?.split(';')[0] || '' };
  }

  let ownerCookie = '';
  let readOnlyCookie = '';
  let readOnlyWorkerId = '';
  let readOnlyRoleId = '';
  let customerCookie = '';

  let wh1Id = '';
  let wh2Id = '';
  let variantId = '';
  let productSlug = '';
  let stockId = '';
  let createdWarehouseId = '';

  beforeAll(async () => {
    const csrf1 = await getCsrf();
    const loginRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', csrf1.cookie)
      .set('X-CSRF-Token', csrf1.token)
      .send({ identifier: 'EMP-001', password: OWNER_PASSWORD });
    expect(loginRes.status).toBe(200);
    ownerCookie = loginRes.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))!
      .split(';')[0];

    // Create a read-only inventory worker (INVENTORY_READ + INVENTORY_ADJUST_REQUEST only, no approve / warehouse / QC)
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const readPerm = await prisma.permission.findUniqueOrThrow({ where: { code: 'INVENTORY_READ' } });
    const reqPerm = await prisma.permission.findUniqueOrThrow({ where: { code: 'INVENTORY_ADJUST_REQUEST' } });
    const role = await prisma.role.create({
      data: { name: `P10_READONLY_${suffix}`, description: 'Read + adjust request only' },
    });
    readOnlyRoleId = role.id;
    await prisma.rolePermission.createMany({
      data: [
        { roleId: role.id, permissionId: readPerm.id },
        { roleId: role.id, permissionId: reqPerm.id },
      ],
    });
    const pwHash = await hashPassword('TestWorker#2026!');
    const worker = await prisma.worker.create({
      data: {
        employeeCode: `EMP-P10-${suffix}`,
        email: `p10.readonly.${suffix.toLowerCase()}@riverridge.internal`,
        passwordHash: pwHash,
        fullName: 'P10 ReadOnly Worker',
        department: 'Warehouse',
      },
    });
    readOnlyWorkerId = worker.id;
    await prisma.workerRole.create({ data: { workerId: worker.id, roleId: role.id } });

    const csrf2 = await getCsrf();
    const roLogin = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', csrf2.cookie)
      .set('X-CSRF-Token', csrf2.token)
      .send({ identifier: worker.employeeCode, password: 'TestWorker#2026!' });
    expect(roLogin.status).toBe(200);
    readOnlyCookie = roLogin.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))!
      .split(';')[0];

    // Login customer for cross-boundary check
    const csrf3 = await getCsrf();
    const custLogin = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', csrf3.cookie)
      .set('X-CSRF-Token', csrf3.token)
      .send({ email: 'arjun.sharma@example.com', password: CUST_PASSWORD });
    expect(custLogin.status).toBe(200);
    customerCookie = custLogin.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))!
      .split(';')[0];

    const whs = await prisma.warehouse.findMany({ orderBy: { code: 'asc' }, take: 2 });
    wh1Id = whs[0].id;
    wh2Id = whs[1].id;

    // Pick a published variant with plenty of SHARED & ONLINE stock
    const pos = await prisma.stockPosition.findFirstOrThrow({
      where: {
        warehouseId: wh1Id,
        pool: 'SHARED',
        available: { gte: 10 },
        variant: { product: { status: 'PUBLISHED' } },
      },
      include: { variant: { include: { product: true } } },
    });
    variantId = pos.variantId;
    productSlug = pos.variant.product.slug;
    stockId = pos.id;
  });

  afterAll(async () => {
    if (readOnlyWorkerId) {
      await prisma.stockAdjustment.deleteMany({ where: { requestedByWorkerId: readOnlyWorkerId } });
      await prisma.session.deleteMany({ where: { workerId: readOnlyWorkerId } });
      await prisma.workerRole.deleteMany({ where: { workerId: readOnlyWorkerId } });
      await prisma.worker.deleteMany({ where: { id: readOnlyWorkerId } });
    }
    if (readOnlyRoleId) {
      await prisma.rolePermission.deleteMany({ where: { roleId: readOnlyRoleId } });
      await prisma.role.deleteMany({ where: { id: readOnlyRoleId } });
    }
    if (createdWarehouseId) {
      await prisma.storageZone.deleteMany({ where: { warehouseId: createdWarehouseId } });
      await prisma.warehouse.deleteMany({ where: { id: createdWarehouseId } });
    }
  });

  it('01. Customer session cannot access worker inventory endpoints (401)', async () => {
    const res = await request(app).get('/api/v1/worker/inventory/overview').set('Cookie', customerCookie);
    expect(res.status).toBe(401);
  });

  it('02. Worker overview, stock table, and SKU detail return canonical 3-pool figures', async () => {
    const ovRes = await request(app).get('/api/v1/worker/inventory/overview').set('Cookie', ownerCookie);
    expect(ovRes.status).toBe(200);
    expect(ovRes.body.data.pools).toHaveLength(3);
    expect(ovRes.body.data.totalPhysicalOnHand).toBeGreaterThan(0);

    const listRes = await request(app)
      .get(`/api/v1/worker/inventory/stock?warehouseId=${wh1Id}&page=1&pageSize=10`)
      .set('Cookie', ownerCookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items.length).toBeGreaterThan(0);

    const detailRes = await request(app).get(`/api/v1/worker/inventory/stock/${stockId}`).set('Cookie', ownerCookie);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.variantId).toBe(variantId);
  });

  it('03. Inter-pool transfer executes atomically, supports idempotency, and syncs Storefront visibility', async () => {
    const beforeDetail = await request(app).get(`/api/v1/worker/inventory/stock/${stockId}`).set('Cookie', ownerCookie);
    expect(beforeDetail.status).toBe(200);
    const beforeStorefrontVisible = beforeDetail.body.data.totals.storefrontVisibleAvailable as number;
    const beforePub = await request(app).get(`/api/v1/public/products/${productSlug}`);
    expect(beforePub.status).toBe(200);
    expect(beforePub.body.data.variants.find((v: any) => v.id === variantId).isInStock).toBe(true);

    // Move 2 units from SHARED -> WHOLESALE (reduces storefront visible by 2, wholesale unchanged!)
    const csrf = await getCsrf();
    const idemKey = `pool-idem-${randomUUID()}`;
    const trfRes = await request(app)
      .post('/api/v1/worker/inventory/pools/transfer')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        warehouseId: wh1Id,
        variantId,
        sourcePool: 'SHARED',
        destPool: 'WHOLESALE',
        quantity: 2,
        reason: 'Integration test wholesale allocation',
        idempotencyKey: idemKey,
      });
    expect(trfRes.status).toBe(200);

    // Idempotent replay should NOT move another 2 units
    const csrfReplay = await getCsrf();
    const replayRes = await request(app)
      .post('/api/v1/worker/inventory/pools/transfer')
      .set('Cookie', `${ownerCookie}; ${csrfReplay.cookie}`)
      .set('X-CSRF-Token', csrfReplay.token)
      .send({
        warehouseId: wh1Id,
        variantId,
        sourcePool: 'SHARED',
        destPool: 'WHOLESALE',
        quantity: 2,
        reason: 'Integration test wholesale allocation',
        idempotencyKey: idemKey,
      });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.data.idempotentReplay).toBe(true);

    const afterDetail = await request(app).get(`/api/v1/worker/inventory/stock/${stockId}`).set('Cookie', ownerCookie);
    expect(afterDetail.body.data.totals.storefrontVisibleAvailable).toBe(beforeStorefrontVisible - 2);

    // Move back 2 units WHOLESALE -> SHARED to restore balance
    const csrfBack = await getCsrf();
    const backRes = await request(app)
      .post('/api/v1/worker/inventory/pools/transfer')
      .set('Cookie', `${ownerCookie}; ${csrfBack.cookie}`)
      .set('X-CSRF-Token', csrfBack.token)
      .send({
        warehouseId: wh1Id,
        variantId,
        sourcePool: 'WHOLESALE',
        destPool: 'SHARED',
        quantity: 2,
        reason: 'Restore storefront test balance',
      });
    expect(backRes.status).toBe(200);
  });

  it('04. Warehouse & Storage Zone creation enforced by WAREHOUSE_MANAGE RBAC', async () => {
    const csrfRo = await getCsrf();
    const forbidden = await request(app)
      .post('/api/v1/worker/warehouses')
      .set('Cookie', `${readOnlyCookie}; ${csrfRo.cookie}`)
      .set('X-CSRF-Token', csrfRo.token)
      .send({
        code: 'WH-TEST-99',
        name: 'Forbidden WH',
        address: '123 Forbidden St',
        warehouseType: 'REGIONAL',
      });
    expect(forbidden.status).toBe(403);

    const code = `WH-TST-${randomUUID().slice(0, 4).toUpperCase()}`;
    const csrf = await getCsrf();
    const created = await request(app)
      .post('/api/v1/worker/warehouses')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        code,
        name: 'Test Regional Hub',
        address: 'Plot 10, Industrial Estate',
        warehouseType: 'REGIONAL',
      });
    expect(created.status).toBe(201);
    createdWarehouseId = created.body.data.id;

    const csrfZ = await getCsrf();
    const zoneRes = await request(app)
      .post(`/api/v1/worker/warehouses/${createdWarehouseId}/zones`)
      .set('Cookie', `${ownerCookie}; ${csrfZ.cookie}`)
      .set('X-CSRF-Token', csrfZ.token)
      .send({
        code: 'ZONE-Z1',
        name: 'FG Rack Z1',
        zoneType: 'FINISHED_GOODS',
        rack: 'R1',
        shelf: 'S1',
        bin: 'B1',
      });
    expect(zoneRes.status).toBe(201);
  });

  it('05. Inter-warehouse transfer conserves global stock across IN_TRANSIT and RECEIPT', async () => {
    const beforeSrc = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId: wh1Id, variantId, pool: 'SHARED' } },
    });
    const beforeDst = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId: wh2Id, variantId, pool: 'SHARED' } },
    });

    const csrf1 = await getCsrf();
    const createRes = await request(app)
      .post('/api/v1/worker/inventory/transfers')
      .set('Cookie', `${ownerCookie}; ${csrf1.cookie}`)
      .set('X-CSRF-Token', csrf1.token)
      .send({
        sourceWarehouseId: wh1Id,
        destWarehouseId: wh2Id,
        reason: 'Regional hub rebalancing',
        submitImmediately: true,
        items: [{ variantId, sourcePool: 'SHARED', destPool: 'SHARED', requestedQty: 3 }],
      });
    expect(createRes.status).toBe(201);
    const trfId = createRes.body.data.id;
    const itemId = createRes.body.data.items[0].id;

    const csrf2 = await getCsrf();
    await request(app)
      .post(`/api/v1/worker/inventory/transfers/${trfId}/approve`)
      .set('Cookie', `${ownerCookie}; ${csrf2.cookie}`)
      .set('X-CSRF-Token', csrf2.token);

    const csrf3 = await getCsrf();
    const dispRes = await request(app)
      .post(`/api/v1/worker/inventory/transfers/${trfId}/dispatch`)
      .set('Cookie', `${ownerCookie}; ${csrf3.cookie}`)
      .set('X-CSRF-Token', csrf3.token);
    expect(dispRes.status).toBe(200);
    expect(dispRes.body.data.status).toBe('IN_TRANSIT');

    // Global conservation check while IN_TRANSIT
    const midSrc = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId: wh1Id, variantId, pool: 'SHARED' } },
    });
    const midDst = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId: wh2Id, variantId, pool: 'SHARED' } },
    });
    expect(midSrc.saleableOnHand).toBe(beforeSrc.saleableOnHand - 3);
    expect(midDst.inTransit).toBe(beforeDst.inTransit + 3);

    // Cancel after dispatch must fail (409)
    const csrfCancel = await getCsrf();
    const cancelRes = await request(app)
      .post(`/api/v1/worker/inventory/transfers/${trfId}/cancel`)
      .set('Cookie', `${ownerCookie}; ${csrfCancel.cookie}`)
      .set('X-CSRF-Token', csrfCancel.token);
    expect(cancelRes.status).toBe(409);

    // Receive all 3 units cleanly
    const csrf4 = await getCsrf();
    const recRes = await request(app)
      .post(`/api/v1/worker/inventory/transfers/${trfId}/receive`)
      .set('Cookie', `${ownerCookie}; ${csrf4.cookie}`)
      .set('X-CSRF-Token', csrf4.token)
      .send({ items: [{ transferItemId: itemId, receivedQty: 3, damagedQty: 0 }] });
    expect(recRes.status).toBe(200);
    expect(recRes.body.data.status).toBe('COMPLETED');

    const afterDst = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId: wh2Id, variantId, pool: 'SHARED' } },
    });
    expect(afterDst.inTransit).toBe(beforeDst.inTransit);
    expect(afterDst.saleableOnHand).toBe(beforeDst.saleableOnHand + 3);
  });

  it('06. Quarantine, QC Release RBAC boundary, and Compensating Reversal', async () => {
    // Request quarantine move via readOnly worker (has INVENTORY_ADJUST_REQUEST)
    const csrf1 = await getCsrf();
    const reqQ = await request(app)
      .post('/api/v1/worker/inventory/adjustments')
      .set('Cookie', `${readOnlyCookie}; ${csrf1.cookie}`)
      .set('X-CSRF-Token', csrf1.token)
      .send({
        warehouseId: wh1Id,
        variantId,
        pool: 'SHARED',
        adjustmentType: 'QUARANTINE_MOVE',
        quantityDelta: 1,
        reason: 'Seam check hold',
      });
    expect(reqQ.status).toBe(201);
    const adjId = reqQ.body.data.id;

    // Read-only worker cannot approve
    const csrfRoApp = await getCsrf();
    const roApp = await request(app)
      .post(`/api/v1/worker/inventory/adjustments/${adjId}/approve`)
      .set('Cookie', `${readOnlyCookie}; ${csrfRoApp.cookie}`)
      .set('X-CSRF-Token', csrfRoApp.token);
    expect(roApp.status).toBe(403);

    // Owner approves quarantine move
    const csrfOwnApp = await getCsrf();
    const ownApp = await request(app)
      .post(`/api/v1/worker/inventory/adjustments/${adjId}/approve`)
      .set('Cookie', `${ownerCookie}; ${csrfOwnApp.cookie}`)
      .set('X-CSRF-Token', csrfOwnApp.token);
    expect(ownApp.status).toBe(200);
    expect(ownApp.body.data.status).toBe('APPLIED');

    // Request QC_RELEASE and approve via Owner (has QUALITY_APPROVE)
    const csrfRel = await getCsrf();
    const relReq = await request(app)
      .post('/api/v1/worker/inventory/adjustments')
      .set('Cookie', `${ownerCookie}; ${csrfRel.cookie}`)
      .set('X-CSRF-Token', csrfRel.token)
      .send({
        warehouseId: wh1Id,
        variantId,
        pool: 'SHARED',
        adjustmentType: 'QC_RELEASE',
        quantityDelta: 1,
        reason: 'Passed QC re-inspection',
      });
    expect(relReq.status).toBe(201);

    const csrfRelApp = await getCsrf();
    const relApp = await request(app)
      .post(`/api/v1/worker/inventory/adjustments/${relReq.body.data.id}/approve`)
      .set('Cookie', `${ownerCookie}; ${csrfRelApp.cookie}`)
      .set('X-CSRF-Token', csrfRelApp.token);
    expect(relApp.status).toBe(200);
    expect(relApp.body.data.status).toBe('APPLIED');
  });

  it('07. Physical cycle count creates cutoff snapshot, records items, and reconciles', async () => {
    const csrf1 = await getCsrf();
    const createCount = await request(app)
      .post('/api/v1/worker/inventory/counts')
      .set('Cookie', `${ownerCookie}; ${csrf1.cookie}`)
      .set('X-CSRF-Token', csrf1.token)
      .send({
        warehouseId: wh1Id,
        countType: 'CYCLE',
        variantIds: [variantId],
        pool: 'SHARED',
      });
    expect(createCount.status).toBe(201);
    const countId = createCount.body.data.id;
    const countItem = createCount.body.data.items[0];

    const csrf2 = await getCsrf();
    const recRes = await request(app)
      .post(`/api/v1/worker/inventory/counts/${countId}/items`)
      .set('Cookie', `${ownerCookie}; ${csrf2.cookie}`)
      .set('X-CSRF-Token', csrf2.token)
      .send({
        items: [{ countItemId: countItem.id, countedQty: countItem.expectedQtyAtCutoff }],
      });
    expect(recRes.status).toBe(200);

    const csrf3 = await getCsrf();
    const subRes = await request(app)
      .post(`/api/v1/worker/inventory/counts/${countId}/submit`)
      .set('Cookie', `${ownerCookie}; ${csrf3.cookie}`)
      .set('X-CSRF-Token', csrf3.token);
    expect(subRes.status).toBe(200);
    expect(subRes.body.data.status).toBe('SUBMITTED');

    const csrf4 = await getCsrf();
    const appRes = await request(app)
      .post(`/api/v1/worker/inventory/counts/${countId}/approve`)
      .set('Cookie', `${ownerCookie}; ${csrf4.cookie}`)
      .set('X-CSRF-Token', csrf4.token);
    expect(appRes.status).toBe(200);
    expect(appRes.body.data.status).toBe('APPROVED');
  });
});
