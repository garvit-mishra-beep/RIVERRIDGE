import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');
const MANAGER_PASSWORD = getPersonaPlaintextPassword('MANAGER');
const CUSTOMER_PASSWORD = getPersonaPlaintextPassword('CUSTOMER');
import { NextRequest } from 'next/server';
import { GET as workerProxyGet } from '../../apps/worker-portal/app/api/proxy/[...path]/route';
import { GET as storefrontProxyGet } from '../../apps/storefront/app/api/proxy/[...path]/route';

describe('Authentication & Session Security Test Suite (Phase 05 Security)', () => {
  const app = createApp();

  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const cookie = res.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`));
    const token = res.body.data.csrfToken;
    return { token, cookie };
  }

  // 1. Cross-Audience Session Isolation
  describe('1. Cross-Audience Session Isolation', () => {
    let customerSessionCookie: string;
    let workerSessionCookie: string;

    it('establishes valid customer and worker sessions', async () => {
      const { token, cookie } = await getCsrf();

      // Customer login (using demo customer)
      const cusRes = await request(app)
        .post('/api/v1/customer/auth/login')
        .set('Cookie', cookie)
        .set('X-CSRF-Token', token)
        .send({
          email: 'arjun.sharma@example.com',
          password: CUSTOMER_PASSWORD,
        });
      expect(cusRes.status).toBe(200);
      const foundCusCookie = cusRes.headers['set-cookie']
        ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`));
      customerSessionCookie = foundCusCookie ? foundCusCookie.split(';')[0] : '';
      expect(customerSessionCookie).not.toBe('');

      // Worker login (using Meera Patel)
      const wrkRes = await request(app)
        .post('/api/v1/worker/auth/login')
        .set('Cookie', cookie)
        .set('X-CSRF-Token', token)
        .send({
          identifier: 'EMP-001',
          password: OWNER_PASSWORD,
        });
      expect(wrkRes.status).toBe(200);
      const foundWrkCookie = wrkRes.headers['set-cookie']
        ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`));
      workerSessionCookie = foundWrkCookie ? foundWrkCookie.split(';')[0] : '';
      expect(workerSessionCookie).not.toBe('');
    });

    it('rejects customer session on worker me endpoint (401)', async () => {
      const res = await request(app)
        .get('/api/v1/worker/auth/me')
        .set('Cookie', customerSessionCookie);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ERR_UNAUTHORIZED');
    });

    it('rejects customer session on worker admin endpoints (401)', async () => {
      const res = await request(app)
        .get('/api/v1/worker/admin/workers')
        .set('Cookie', customerSessionCookie);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ERR_UNAUTHORIZED');
    });

    it('rejects worker session on customer me endpoint (401)', async () => {
      const res = await request(app)
        .get('/api/v1/customer/auth/me')
        .set('Cookie', workerSessionCookie);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ERR_UNAUTHORIZED');
    });
  });

  // 2. BFF Proxy Boundary Isolation & Cookie Stripping
  describe('2. BFF Proxy Cross-Boundary Isolation', () => {
    it('worker BFF proxy rejects customer routes with 403 ERR_FORBIDDEN_INGRESS', async () => {
      const req = new NextRequest('http://127.0.0.1:3001/api/proxy/api/v1/customer/auth/me');
      const res = await workerProxyGet(req, { params: Promise.resolve({ path: ['api', 'v1', 'customer', 'auth', 'me'] }) });

      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.error.code).toBe('ERR_FORBIDDEN_INGRESS');
    });

    it('storefront BFF proxy rejects worker routes with 403 ERR_FORBIDDEN_INGRESS', async () => {
      const req = new NextRequest('http://127.0.0.1:3000/api/proxy/api/v1/worker/auth/me');
      const res = await storefrontProxyGet(req, { params: Promise.resolve({ path: ['api', 'v1', 'worker', 'auth', 'me'] }) });

      expect(res.status).toBe(403);
      const data = await res.json();
      expect(data.error.code).toBe('ERR_FORBIDDEN_INGRESS');
    });
  });

  // 3. CSRF Protection
  describe('3. CSRF Double-Submit Token Enforcement', () => {
    it('rejects POST mutation missing CSRF token with 403 ERR_CSRF_TOKEN_INVALID', async () => {
      const res = await request(app)
        .post('/api/v1/customer/auth/login')
        .send({
          email: 'arjun.sharma@example.com',
          password: CUSTOMER_PASSWORD,
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ERR_CSRF_TOKEN_INVALID');
    });

    it('rejects POST mutation with mismatched CSRF token with 403 ERR_CSRF_TOKEN_INVALID', async () => {
      const { cookie } = await getCsrf();

      const res = await request(app)
        .post('/api/v1/customer/auth/login')
        .set('Cookie', cookie)
        .set('X-CSRF-Token', 'tampered-csrf-token-value')
        .send({
          email: 'arjun.sharma@example.com',
          password: CUSTOMER_PASSWORD,
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ERR_CSRF_TOKEN_INVALID');
    });

    it('rejects POST mutation with untrusted foreign Origin with 403 Forbidden', async () => {
      const { token, cookie } = await getCsrf();

      const res = await request(app)
        .post('/api/v1/customer/auth/login')
        .set('Cookie', cookie)
        .set('X-CSRF-Token', token)
        .set('Origin', 'https://attacker-controlled-site.com')
        .send({
          email: 'arjun.sharma@example.com',
          password: CUSTOMER_PASSWORD,
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  // 4. Configurable RBAC & Permission Enforcement
  describe('4. Configurable RBAC & Permission Enforcement', () => {
    let nonOwnerSessionCookie: string;
    let ownerSessionCookie: string;
    let nonOwnerWorkerId: string;

    it('authenticates OWNER and non-OWNER worker accounts', async () => {
      const { token, cookie } = await getCsrf();

      // Login Meera Patel (OWNER)
      const ownerRes = await request(app)
        .post('/api/v1/worker/auth/login')
        .set('Cookie', cookie)
        .set('X-CSRF-Token', token)
        .send({
          identifier: 'EMP-001',
          password: OWNER_PASSWORD,
        });
      expect(ownerRes.status).toBe(200);
      const foundOwnerCookie = ownerRes.headers['set-cookie']
        ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`));
      ownerSessionCookie = foundOwnerCookie ? foundOwnerCookie.split(';')[0] : '';
      expect(ownerSessionCookie).not.toBe('');

      // Login EMP-002 (Production Manager / non-owner)
      const cutterRes = await request(app)
        .post('/api/v1/worker/auth/login')
        .set('Cookie', cookie)
        .set('X-CSRF-Token', token)
        .send({
          identifier: 'EMP-002',
          password: MANAGER_PASSWORD,
        });
      expect(cutterRes.status).toBe(200);
      nonOwnerWorkerId = cutterRes.body.data.id;
      const foundCutterCookie = cutterRes.headers['set-cookie']
        ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`));
      nonOwnerSessionCookie = foundCutterCookie ? foundCutterCookie.split(';')[0] : '';
      expect(nonOwnerSessionCookie).not.toBe('');
    });

    it('rejects non-OWNER accessing worker management with 403 ERR_FORBIDDEN', async () => {
      const res = await request(app)
        .get('/api/v1/worker/admin/workers')
        .set('Cookie', nonOwnerSessionCookie);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ERR_FORBIDDEN');
    });

    it('rejects non-OWNER modifying roles with 403 ERR_FORBIDDEN', async () => {
      const { token, cookie } = await getCsrf();

      const res = await request(app)
        .post('/api/v1/worker/admin/roles')
        .set('Cookie', [nonOwnerSessionCookie, cookie].join('; '))
        .set('X-CSRF-Token', token)
        .send({
          name: 'CUSTOM_TEST_ROLE',
          description: 'Custom Test Role description',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ERR_FORBIDDEN');
    });

    it('allows OWNER to access worker and role management endpoints', async () => {
      const res = await request(app)
        .get('/api/v1/worker/admin/workers')
        .set('Cookie', ownerSessionCookie);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('prevents deactivation of the last active OWNER with 400 ERR_LAST_OWNER_PROTECTION', async () => {
      const { token, cookie } = await getCsrf();

      // Meera Patel ID
      const meeraRes = await request(app)
        .get('/api/v1/worker/auth/me')
        .set('Cookie', ownerSessionCookie);
      const meeraId = meeraRes.body.data.id;

      const res = await request(app)
        .patch(`/api/v1/worker/admin/workers/${meeraId}/status`)
        .set('Cookie', [ownerSessionCookie, cookie].join('; '))
        .set('X-CSRF-Token', token)
        .send({ status: 'SUSPENDED' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ERR_LAST_OWNER_PROTECTION');
    });

    it('revokes all active sessions immediately when a worker is deactivated', async () => {
      const { token, cookie } = await getCsrf();

      // Verify non-owner session is currently valid
      const meCheck = await request(app)
        .get('/api/v1/worker/auth/me')
        .set('Cookie', nonOwnerSessionCookie);
      expect(meCheck.status).toBe(200);

      // OWNER deactivates non-owner worker
      const deactivateRes = await request(app)
        .patch(`/api/v1/worker/admin/workers/${nonOwnerWorkerId}/status`)
        .set('Cookie', [ownerSessionCookie, cookie].join('; '))
        .set('X-CSRF-Token', token)
        .send({ status: 'SUSPENDED' });
      expect(deactivateRes.status).toBe(200);

      // Non-owner session must be immediately revoked
      const revokedCheck = await request(app)
        .get('/api/v1/worker/auth/me')
        .set('Cookie', nonOwnerSessionCookie);
      expect(revokedCheck.status).toBe(401);

      // Restore worker status to ACTIVE
      await request(app)
        .patch(`/api/v1/worker/admin/workers/${nonOwnerWorkerId}/status`)
        .set('Cookie', [ownerSessionCookie, cookie].join('; '))
        .set('X-CSRF-Token', token)
        .send({ status: 'ACTIVE' });
    });
  });

  // 5. Token Bucket Rate Limiting
  describe('5. Rate Limiting Protection', () => {
    it('throttles rapid repeated auth requests beyond 10 req/min with 429 ERR_RATE_LIMITED', async () => {
      const { token, cookie } = await getCsrf();

      // Send 12 rapid requests to customer login
      const requests = Array.from({ length: 12 }).map(() =>
        request(app)
          .post('/api/v1/customer/auth/login')
          .set('Cookie', cookie)
          .set('X-CSRF-Token', token)
          .send({
            email: 'rate.limit.test@riverridge.in',
            password: 'InvalidPassword123!',
          })
      );

      const responses = await Promise.all(requests);
      const rateLimited = responses.find((r) => r.status === 429);
      expect(rateLimited).toBeDefined();
      expect(rateLimited?.body.error.code).toBe('ERR_RATE_LIMITED');
    });
  });
});
