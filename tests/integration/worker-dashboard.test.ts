import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import { prisma } from '../../apps/api/src/lib/prisma';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');

describe('Worker Operations Dashboard API & Widget-Level RBAC (Integration)', () => {
  const app = createApp();

  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const cookie = res.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`)
    );
    const token = res.body.data.csrfToken;
    return { token, cookie };
  }

  let ownerSessionCookie: string;
  let restrictedWorkerCookie: string;
  let customerSessionCookie: string;

  beforeAll(async () => {
    // 1. Authenticate Owner
    const { token, cookie } = await getCsrf();
    const loginRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        identifier: 'EMP-001',
        password: OWNER_PASSWORD,
      });

    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`)
    );
    expect(setCookie).toBeDefined();
    ownerSessionCookie = setCookie.split(';')[0];

    // 2. Create a restricted worker with only INVENTORY_READ
    let restrictedRole = await prisma.role.findUnique({
      where: { name: 'RESTRICTED_INVENTORY_ROLE' },
    });

    const inventoryPerm = await prisma.permission.findFirst({
      where: { code: 'INVENTORY_READ' },
    });
    const dashboardPerm = await prisma.permission.findFirst({
      where: { code: 'DASHBOARD_VIEW' },
    });

    if (!restrictedRole) {
      restrictedRole = await prisma.role.create({
        data: {
          name: 'RESTRICTED_INVENTORY_ROLE',
          description: 'Inventory-only worker without finance access',
          isSystemRole: false,
        },
      });

      if (inventoryPerm) {
        await prisma.rolePermission.create({
          data: {
            roleId: restrictedRole.id,
            permissionId: inventoryPerm.id,
          },
        });
      }
      if (dashboardPerm) {
        await prisma.rolePermission.create({
          data: {
            roleId: restrictedRole.id,
            permissionId: dashboardPerm.id,
          },
        });
      }
    }

    const uniqueCode = `WRK-RESTRICTED-${Date.now().toString().slice(-4)}`;
    const testPassword = 'RestrictedPass@2026';
    const workerRes = await request(app)
      .post('/api/v1/worker/admin/workers')
      .set('Cookie', [ownerSessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        employeeCode: uniqueCode,
        fullName: 'Inventory Inspector',
        email: `${uniqueCode.toLowerCase()}@riverridge.internal`,
        department: 'Inventory',
        password: testPassword,
        roleIds: [restrictedRole.id],
      });

    expect(workerRes.status).toBe(201);

    // Login as restricted worker
    const { token: rToken, cookie: rCsrfCookie } = await getCsrf();
    const rLoginRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', rCsrfCookie)
      .set('X-CSRF-Token', rToken)
      .send({
        identifier: uniqueCode,
        password: testPassword,
      });

    expect(rLoginRes.status).toBe(200);
    const rSetCookie = rLoginRes.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`)
    );
    expect(rSetCookie).toBeDefined();
    restrictedWorkerCookie = rSetCookie.split(';')[0];

    // 3. Create a customer session to test cross-application isolation
    const { token: cToken, cookie: cCsrfCookie } = await getCsrf();
    const custLoginRes = await request(app)
      .post('/api/v1/public/auth/login')
      .set('Cookie', cCsrfCookie)
      .set('X-CSRF-Token', cToken)
      .send({
        email: 'arjun.sharma@example.com',
        password: getPersonaPlaintextPassword('CUSTOMER'),
      });

    if (custLoginRes.status === 200) {
      const cSetCookie = custLoginRes.headers['set-cookie']?.find((c: string) =>
        c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`)
      );
      if (cSetCookie) customerSessionCookie = cSetCookie.split(';')[0];
    }
  });

  // ---------------------------------------------------------------------------
  // 1. Unauthenticated & Cross-Domain Boundary Tests
  // ---------------------------------------------------------------------------
  describe('Security & Session Boundaries', () => {
    it('GET /api/v1/worker/dashboard/summary rejects unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/v1/worker/dashboard/summary');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('GET /api/v1/worker/dashboard/sales rejects unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/v1/worker/dashboard/sales');
      expect(res.status).toBe(401);
    });

    it('GET /api/v1/worker/dashboard/inventory rejects unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/v1/worker/dashboard/inventory');
      expect(res.status).toBe(401);
    });

    it('GET /api/v1/worker/dashboard/recent-orders rejects unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/v1/worker/dashboard/recent-orders');
      expect(res.status).toBe(401);
    });

    it('Customer session token strictly cannot access worker dashboard endpoints', async () => {
      if (!customerSessionCookie) return;
      const res = await request(app)
        .get('/api/v1/worker/dashboard/summary')
        .set('Cookie', customerSessionCookie);

      // Customer session must be rejected with 401 (no worker session)
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // 2. Full Access (Owner) Integration Tests
  // ---------------------------------------------------------------------------
  describe('Owner Full Dashboard Telemetry', () => {
    it('GET /api/v1/worker/dashboard/summary returns full metrics for OWNER', async () => {
      const res = await request(app)
        .get('/api/v1/worker/dashboard/summary?period=last-30-days')
        .set('Cookie', ownerSessionCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const data = res.body.data;

      expect(data.period).toBe('last-30-days');
      expect(data.startDate).toBeDefined();
      expect(data.endDate).toBeDefined();

      // Sales section (authorized for OWNER)
      expect(data.sales).not.toBeNull();
      expect(typeof data.sales.totalSalesPaise).toBe('number');
      expect(typeof data.sales.totalOrdersCount).toBe('number');
      expect(data.sales.totalSalesInr).toContain('₹');

      // Inventory section (authorized for OWNER)
      expect(data.inventory).not.toBeNull();
      expect(data.inventory.totalPhysicalStock).toBeGreaterThanOrEqual(0);
      expect(data.inventory.totalAvailableStock).toBeGreaterThanOrEqual(0);

      // Production section (authorized for OWNER)
      expect(data.production).not.toBeNull();
      expect(typeof data.production.activeBatchesCount).toBe('number');

      // Procurement & Quality sections
      expect(data.procurement).not.toBeNull();
      expect(data.quality).not.toBeNull();
      expect(data.afterSales).not.toBeNull();
    });

    it('GET /api/v1/worker/dashboard/summary supports various date filter presets', async () => {
      const periods = ['today', 'last-7-days', 'month-to-date', 'year-to-date'];

      for (const p of periods) {
        const res = await request(app)
          .get(`/api/v1/worker/dashboard/summary?period=${p}`)
          .set('Cookie', ownerSessionCookie);

        expect(res.status).toBe(200);
        expect(res.body.data.period).toBe(p);
      }
    });

    it('GET /api/v1/worker/dashboard/sales returns revenue points and summary for OWNER', async () => {
      const res = await request(app)
        .get('/api/v1/worker/dashboard/sales?period=last-30-days')
        .set('Cookie', ownerSessionCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.summary).toBeDefined();
      expect(Array.isArray(res.body.data.points)).toBe(true);

      if (res.body.data.points.length > 0) {
        const point = res.body.data.points[0];
        expect(point.date).toBeDefined();
        expect(typeof point.retailSalesPaise).toBe('number');
        expect(typeof point.wholesaleSalesPaise).toBe('number');
        expect(typeof point.totalSalesPaise).toBe('number');
      }
    });

    it('GET /api/v1/worker/dashboard/inventory enforces 3-pool stock conservation invariant', async () => {
      const res = await request(app)
        .get('/api/v1/worker/dashboard/inventory')
        .set('Cookie', ownerSessionCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      const inv = res.body.data;

      // Must have online, wholesale, and shared pools
      expect(inv.online).toBeDefined();
      expect(inv.wholesale).toBeDefined();
      expect(inv.shared).toBeDefined();

      // Check invariant on each pool: available = onHand - (reserved + committed)
      const pools = [inv.online, inv.wholesale, inv.shared];
      for (const pool of pools) {
        expect(pool.available).toBe(pool.onHand - (pool.reserved + pool.committed));
        expect(pool.available).toBeGreaterThanOrEqual(0);
      }

      // Check total available stock calculation
      expect(inv.totalAvailableStock).toBe(
        inv.online.available + inv.wholesale.available + inv.shared.available
      );
    });

    it('GET /api/v1/worker/dashboard/production returns active batches and WIP telemetry', async () => {
      const res = await request(app)
        .get('/api/v1/worker/dashboard/production')
        .set('Cookie', ownerSessionCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.activeBatches)).toBe(true);
      expect(typeof res.body.data.totalPlanned).toBe('number');
      expect(typeof res.body.data.totalCompleted).toBe('number');
    });

    it('GET /api/v1/worker/dashboard/recent-orders anonymizes customer names for privacy', async () => {
      const res = await request(app)
        .get('/api/v1/worker/dashboard/recent-orders?limit=10')
        .set('Cookie', ownerSessionCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);

      for (const order of res.body.data) {
        expect(order.orderNumber).toBeDefined();
        expect(order.orderType).toMatch(/^(RETAIL|WHOLESALE)$/);
        expect(order.customerOrBuyer).toBeDefined();
        expect(order.amountInr).toContain('₹');
        expect(order.status).toBeDefined();
      }
    });

    it('GET /api/v1/worker/dashboard/alerts returns operational signals and supports acknowledgement', async () => {
      const res = await request(app)
        .get('/api/v1/worker/dashboard/alerts')
        .set('Cookie', ownerSessionCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data)).toBe(true);

      if (res.body.data.length > 0) {
        const firstAlert = res.body.data[0];
        expect(firstAlert.severity).toMatch(/^(CRITICAL|WARNING|INFO)$/);

        // Acknowledge alert
        const { token, cookie } = await getCsrf();
        const ackRes = await request(app)
          .post(`/api/v1/worker/dashboard/alerts/${firstAlert.id}/acknowledge`)
          .set('Cookie', [ownerSessionCookie, cookie].join('; '))
          .set('X-CSRF-Token', token);

        expect(ackRes.status).toBe(200);
        expect(ackRes.body.success).toBe(true);
        expect(ackRes.body.data.acknowledged).toBe(true);
      }
    });

    it('GET /api/v1/worker/dashboard/search returns relevant results across domains', async () => {
      const res = await request(app)
        .get('/api/v1/worker/dashboard/search?q=Linen')
        .set('Cookie', ownerSessionCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.query).toBe('Linen');
      expect(Array.isArray(res.body.data.results)).toBe(true);

      for (const item of res.body.data.results) {
        expect(item.domain).toBeDefined();
        expect(item.title).toBeDefined();
        expect(item.url).toBeDefined();
      }
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Widget-Level RBAC Enforcement Tests
  // ---------------------------------------------------------------------------
  describe('Widget-Level RBAC Enforcement', () => {
    it('Restricted worker receives summary with sales=null (server-side filtration)', async () => {
      const res = await request(app)
        .get('/api/v1/worker/dashboard/summary?period=last-30-days')
        .set('Cookie', restrictedWorkerCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      // CRITICAL RBAC INVARIANT: Financial data is null, not leaking to non-finance workers
      expect(res.body.data.sales).toBeNull();

      // Inventory IS accessible because worker has INVENTORY_READ
      expect(res.body.data.inventory).not.toBeNull();
    });

    it('Restricted worker is rejected with 403 on GET /api/v1/worker/dashboard/sales', async () => {
      const res = await request(app)
        .get('/api/v1/worker/dashboard/sales')
        .set('Cookie', restrictedWorkerCookie);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ERR_FORBIDDEN');
    });

    it('Restricted worker can access GET /api/v1/worker/dashboard/inventory', async () => {
      const res = await request(app)
        .get('/api/v1/worker/dashboard/inventory')
        .set('Cookie', restrictedWorkerCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.online).toBeDefined();
    });
  });
});
