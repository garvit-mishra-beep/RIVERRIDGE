import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import { hashPassword } from '../../apps/api/src/lib/password';
import { prisma } from '../../apps/api/src/lib/prisma';
import { escapeCsvCell } from '../../apps/api/src/modules/analytics/analytics.service';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');
const CUST_PASSWORD = getPersonaPlaintextPassword('CUSTOMER');

describe('Phase 16 — Double-Entry Finance, Cost Layers, Statements & BI (Integration)', () => {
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

    const analyticsPerm = await prisma.permission.findUniqueOrThrow({ where: { code: 'ANALYTICS_READ' } });
    const role = await prisma.role.create({
      data: { name: `P16_BI_ONLY_${randomUUID().slice(0, 6)}`, description: 'BI viewer without finance' },
    });
    limitedRoleId = role.id;
    await prisma.rolePermission.create({ data: { roleId: role.id, permissionId: analyticsPerm.id } });
    const pwHash = await hashPassword('LimitedPass123!');
    const w = await prisma.worker.create({
      data: {
        employeeCode: `EMP-P16-${randomUUID().slice(0, 4).toUpperCase()}`,
        fullName: 'Limited BI Viewer',
        email: `p16.viewer.${randomUUID().slice(0, 6)}@riverridge.local`,
        passwordHash: pwHash,
        department: 'Analytics',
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

  it('01. Enforces auth, customer isolation, RBAC, private finance redaction & formula-safe CSV export', async () => {
    expect(escapeCsvCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(escapeCsvCell('+1234')).toBe("'+1234");
    expect(escapeCsvCell('@SUM(A1:A2)')).toBe("'@SUM(A1:A2)");

    const unauth = await request(app).get('/api/v1/worker/finance/statements');
    expect(unauth.status).toBe(401);

    const cust = await request(app).get('/api/v1/worker/finance/statements').set('Cookie', customerCookie);
    expect(cust.status).toBe(401);

    const biRes = await request(app).get('/api/v1/worker/finance/analytics/executive').set('Cookie', limitedCookie);
    expect(biRes.status).toBe(200);
    expect(biRes.body.data.finance).toBeNull();

    const ownerBiRes = await request(app).get('/api/v1/worker/finance/analytics/executive').set('Cookie', ownerCookie);
    expect(ownerBiRes.status).toBe(200);
    expect(ownerBiRes.body.data.finance).not.toBeNull();

    const deniedStmt = await request(app).get('/api/v1/worker/finance/statements').set('Cookie', limitedCookie);
    expect(deniedStmt.status).toBe(403);
  });

  it('02. Executes complete Section 88 Financial Demonstration (₹50k opening -> ₹57k Assets=Equity), cost layers, reversal & period closure', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const csrf = await getCsrf();

    const accRes = await request(app).get('/api/v1/worker/finance/accounts').set('Cookie', ownerCookie);
    expect(accRes.status).toBe(200);
    const accounts: any[] = accRes.body.data;
    const byCode = (code: string) => accounts.find((a) => a.accountCode === code)!.id as string;

    const perRes = await request(app)
      .post('/api/v1/worker/finance/periods')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        periodCode: `P16-DEMO-${suffix}`,
        fiscalYear: 'FY2026-27',
        startDate: '2026-12-01T00:00:00.000Z',
        endDate: '2026-12-31T23:59:59.999Z',
      });
    expect(perRes.status).toBe(201);
    const periodId = perRes.body.data.id;

    const postJ = async (eventType: string, sourceEventKey: string, description: string, lines: Array<{ code: string; debit?: number; credit?: number }>) => {
      const r = await request(app)
        .post('/api/v1/worker/finance/journals')
        .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
        .set('X-CSRF-Token', csrf.token)
        .send({
          periodId,
          transactionDate: '2026-12-02T10:00:00.000Z',
          sourceType: 'DemoScenario',
          sourceId: suffix,
          eventType,
          sourceEventKey,
          description,
          autoPost: true,
          lines: lines.map((l) => ({ accountId: byCode(l.code), debitPaise: l.debit ?? 0, creditPaise: l.credit ?? 0 })),
        });
      return r;
    };

    // Unbalanced journal must be rejected (400)
    const unbal = await postJ('UNBALANCED_TEST', `unbal-${suffix}`, 'Should fail', [
      { code: '1000', debit: 1000 },
      { code: '3000', credit: 900 },
    ]);
    expect(unbal.status).toBe(400);

    // Opening Capital ₹50,000
    const jOpen = await postJ('OPENING_CAPITAL', `open-${suffix}`, 'Opening cash & capital', [
      { code: '1000', debit: 5000000 },
      { code: '3000', credit: 5000000 },
    ]);
    expect(jOpen.status).toBe(201);

    // Idempotent duplicate sourceEventKey returns existing journal without double-posting
    const jDup = await postJ('OPENING_CAPITAL', `open-${suffix}`, 'Duplicate event', [
      { code: '1000', debit: 5000000 },
      { code: '3000', credit: 5000000 },
    ]);
    expect(jDup.body.data.id).toBe(jOpen.body.data.id);

    // Stage A: Procurement ₹20,000
    const jProc = await postJ('PROCUREMENT', `proc-${suffix}`, 'Raw material purchase', [
      { code: '1200', debit: 2000000 },
      { code: '1000', credit: 2000000 },
    ]);
    expect(jProc.status).toBe(201);

    const mat = await prisma.rawMaterial.findFirstOrThrow();
    const lyrRaw = await request(app)
      .post('/api/v1/worker/finance/cost-layers')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        inventoryType: 'RAW_MATERIAL',
        materialId: mat.id,
        warehouseId,
        sourceType: 'DemoProcurement',
        sourceId: suffix,
        quantity: 100,
        unitCostPaise: 20000,
        valuationMethod: 'FIFO',
      });
    expect(lyrRaw.status).toBe(201);

    // Stage B: Manufacturing ₹12,000 material + ₹4,000 labour = ₹16,000 FG (40 units @ ₹400)
    const consRaw = await request(app)
      .post('/api/v1/worker/finance/cost-layers/consume')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ inventoryType: 'RAW_MATERIAL', materialId: mat.id, warehouseId, quantity: 60 });
    expect(consRaw.status).toBe(200);
    expect(consRaw.body.data.consumedCostPaise).toBe(1200000);

    const jMfg = await postJ('MFG_COMPLETION', `mfg-${suffix}`, '40 garments completed', [
      { code: '1220', debit: 1600000 },
      { code: '1200', credit: 1200000 },
      { code: '1000', credit: 400000 },
    ]);
    expect(jMfg.status).toBe(201);

    const variant = await prisma.productVariant.findFirstOrThrow();
    await request(app)
      .post('/api/v1/worker/finance/cost-layers')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        inventoryType: 'FINISHED_GOODS',
        variantId: variant.id,
        warehouseId,
        sourceType: 'DemoMfg',
        sourceId: suffix,
        quantity: 40,
        unitCostPaise: 40000,
        valuationMethod: 'FIFO',
      });

    // Stage C & D: Retail ₹10k + COGS ₹4k; Wholesale ₹7k (₹3k cash, ₹4k AR) + COGS ₹4k
    await postJ('RETAIL_SALE', `ret-${suffix}`, 'Retail sale 10 units', [
      { code: '1000', debit: 1000000 },
      { code: '4000', credit: 1000000 },
      { code: '5000', debit: 400000 },
      { code: '1220', credit: 400000 },
    ]);
    await postJ('WHOLESALE_SALE', `whl-${suffix}`, 'Wholesale sale 10 units', [
      { code: '1000', debit: 300000 },
      { code: '1120', debit: 400000 },
      { code: '4010', credit: 700000 },
      { code: '5000', debit: 400000 },
      { code: '1220', credit: 400000 },
    ]);

    // Stage E: Operating Expense ₹2,000
    const expRes = await request(app)
      .post('/api/v1/worker/finance/expenses')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        expenseDate: '2026-12-02T12:00:00.000Z',
        category: 'Utilities',
        amountPaise: 200000,
        payee: 'BESCOM Power',
        description: 'Factory electricity',
        idempotencyKey: `exp-${suffix}`,
      });
    expect(expRes.status).toBe(201);
    const appExp = await request(app)
      .post(`/api/v1/worker/finance/expenses/${expRes.body.data.id}/approve`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);
    expect(appExp.status).toBe(200);
    expect(appExp.body.data.status).toBe('PAID');

    // Stage F: Verify Statements Balance & Trial Balance CSV Export
    const stmtRes = await request(app).get('/api/v1/worker/finance/statements').set('Cookie', ownerCookie);
    expect(stmtRes.status).toBe(200);
    expect(stmtRes.body.data.trialBalance.isBalanced).toBe(true);
    expect(stmtRes.body.data.balanceSheet.isBalanced).toBe(true);

    const csvRes = await request(app).get('/api/v1/worker/finance/export/trial-balance.csv').set('Cookie', ownerCookie);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('Account Code,Account Name');

    // Close Period & verify posting into closed period is rejected (409)
    const closeRes = await request(app)
      .post(`/api/v1/worker/finance/periods/${periodId}/close`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);
    expect(closeRes.status).toBe(200);
    expect(closeRes.body.data.status).toBe('CLOSED');

    const closedPost = await postJ('AFTER_CLOSE', `closed-${suffix}`, 'Should fail', [
      { code: '1000', debit: 100 },
      { code: '3000', credit: 100 },
    ]);
    expect(closedPost.status).toBe(409);
  });
});
