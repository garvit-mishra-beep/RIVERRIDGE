import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { NextRequest } from 'next/server';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import { prisma } from '../../apps/api/src/lib/prisma';
import { financeCoreService } from '../../apps/api/src/modules/finance/finance-core.service';
import { GET as workerProxyGet } from '../../apps/worker-portal/app/api/proxy/[...path]/route';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');
const CUST_PASSWORD = getPersonaPlaintextPassword('CUSTOMER');

describe('Phase 17 — Cross-System Integration, Audit Admin & Security Hardening', () => {
  const app = createApp();
  let ownerCookie = '';
  let customerCookie = '';
  const createdSourceEventKeys: string[] = [];

  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const cookie = res.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`)
    );
    return { token: res.body.data.csrfToken as string, cookie: cookie?.split(';')[0] || '' };
  }

  beforeAll(async () => {
    const csrf1 = await getCsrf();
    const loginRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', csrf1.cookie)
      .set('X-CSRF-Token', csrf1.token)
      .send({ identifier: 'EMP-001', password: OWNER_PASSWORD });
    ownerCookie =
      loginRes.headers['set-cookie']
        ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))
        ?.split(';')[0] || '';

    const csrf2 = await getCsrf();
    const custRes = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', csrf2.cookie)
      .set('X-CSRF-Token', csrf2.token)
      .send({ email: 'arjun.sharma@example.com', password: CUST_PASSWORD });
    customerCookie =
      custRes.headers['set-cookie']
        ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))
        ?.split(';')[0] || '';
  });

  afterAll(async () => {
    if (createdSourceEventKeys.length > 0) {
      await prisma.journalEntry.deleteMany({
        where: { sourceEventKey: { in: createdSourceEventKeys } },
      });
    }
  });

  it('INT-005: /api/v1/public/health and /api/v1/public/ready return 200 with DB connectivity', async () => {
    const healthRes = await request(app).get('/api/v1/public/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.data.status).toBe('healthy');
    expect(healthRes.body.data.database.status).toBe('connected');

    const readyRes = await request(app).get('/api/v1/public/ready');
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.ready).toBe(true);
    expect(readyRes.body.data.database.status).toBe('connected');
  });

  it('INT-008: /api/v1/worker/audit/logs & export.csv enforce worker RBAC and return filtered audit data', async () => {
    const unauthRes = await request(app).get('/api/v1/worker/audit/logs');
    expect(unauthRes.status).toBe(401);

    const custRes = await request(app)
      .get('/api/v1/worker/audit/logs')
      .set('Cookie', customerCookie);
    expect([401, 403]).toContain(custRes.status);

    const listRes = await request(app)
      .get('/api/v1/worker/audit/logs?limit=10&actorType=WORKER')
      .set('Cookie', ownerCookie);
    expect(listRes.status).toBe(200);
    expect(listRes.body.success).toBe(true);
    expect(Array.isArray(listRes.body.data.items)).toBe(true);
    expect(listRes.body.data.pagination.limit).toBe(10);
    expect(listRes.body.data.summary.totalEvents).toBeGreaterThan(0);

    const csvRes = await request(app)
      .get('/api/v1/worker/audit/export.csv?actorType=WORKER')
      .set('Cookie', ownerCookie);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Timestamp,ActorType,ActorId,Action');
  });

  it('INT-004: Worker BFF proxy allowlists audit routes and blocks customer endpoints', async () => {
    const blockedReq = new NextRequest('http://127.0.0.1:3001/api/proxy/api/v1/customer/auth/me');
    const blockedRes = await workerProxyGet(blockedReq, {
      params: Promise.resolve({ path: ['api', 'v1', 'customer', 'auth', 'me'] }),
    });
    expect(blockedRes.status).toBe(403);

    const allowedReq = new NextRequest('http://127.0.0.1:3001/api/proxy/api/v1/worker/audit/logs');
    const allowedRes = await workerProxyGet(allowedReq, {
      params: Promise.resolve({ path: ['api', 'v1', 'worker', 'audit', 'logs'] }),
    });
    // Without running API on 5000 in unit context it returns 502 (gateway), NOT 403 ERR_ROUTE_NOT_ALLOWLISTED
    expect(allowedRes.status).not.toBe(403);
  });

  it('INT-002: financeCoreService.postBusinessEvent posts balanced GL entries idempotently by sourceEventKey', async () => {
    const key = `P17_TEST_EVENT:${Date.now()}`;
    createdSourceEventKeys.push(key);

    const first = await financeCoreService.postBusinessEvent({
      sourceEventKey: key,
      sourceType: 'PHASE17_TEST',
      sourceId: 'test-order-1',
      eventType: 'RETAIL_REVENUE_RECOGNITION',
      description: 'Phase 17 automated GL posting verification',
      lines: [
        { accountCode: '1110', debitPaise: 150000, creditPaise: 0, description: 'AR Debit' },
        { accountCode: '4000', debitPaise: 0, creditPaise: 150000, description: 'Retail Sales Credit' },
      ],
    });

    expect(first.status).toBe('POSTED');
    expect(first.totalDebitPaise).toBe(150000);
    expect(first.totalCreditPaise).toBe(150000);
    expect(first.lines.length).toBe(2);

    // Replay with exact same sourceEventKey must return the same journal without duplicating
    const second = await financeCoreService.postBusinessEvent({
      sourceEventKey: key,
      sourceType: 'PHASE17_TEST',
      sourceId: 'test-order-1',
      eventType: 'RETAIL_REVENUE_RECOGNITION',
      description: 'Phase 17 automated GL posting verification',
      lines: [
        { accountCode: '1110', debitPaise: 150000, creditPaise: 0 },
        { accountCode: '4000', debitPaise: 0, creditPaise: 150000 },
      ],
    });

    expect(second.id).toBe(first.id);
    const count = await prisma.journalEntry.count({ where: { sourceEventKey: key } });
    expect(count).toBe(1);
  });
});
