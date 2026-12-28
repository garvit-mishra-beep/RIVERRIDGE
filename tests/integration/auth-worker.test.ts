import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');

describe('Worker Authentication & Administration API (Integration)', () => {
  const app = createApp();

  // Helper to fetch CSRF token and cookie
  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const cookie = res.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`));
    const token = res.body.data.csrfToken;
    return { token, cookie };
  }

  let ownerSessionCookie: string;
  let createdWorkerId: string;

  it('POST /api/v1/worker/auth/login authenticates worker via employee code (EMP-001)', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        identifier: 'EMP-001',
        password: OWNER_PASSWORD,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.employeeCode).toBe('EMP-001');
    expect(res.body.data.email).toBe('meera.patel@riverridge.internal');
    const roleNames = res.body.data.roles.map((r: any) => r.name);
    expect(roleNames).toContain('OWNER');
    expect(res.body.data.permissions).toContain('WORKERS_MANAGE');
    expect(res.body.data.permissions).toContain('ROLES_MANAGE');
    expect(res.body.data).not.toHaveProperty('passwordHash');

    const setCookie = res.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`)
    );
    expect(setCookie).toBeDefined();
    expect(setCookie).toContain('HttpOnly');
    ownerSessionCookie = setCookie.split(';')[0];
  });

  it('POST /api/v1/worker/auth/login authenticates worker via internal email', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        email: 'meera.patel@riverridge.internal',
        password: OWNER_PASSWORD,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.employeeCode).toBe('EMP-001');
  });

  it('POST /api/v1/worker/auth/login rejects incorrect password with 401', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        identifier: 'EMP-001',
        password: 'WrongPassword123!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ERR_INVALID_CREDENTIALS');
  });

  it('POST /api/v1/worker/auth/login rejects non-existent worker identifier with 401', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        identifier: 'EMP-999-NONEXISTENT',
        password: OWNER_PASSWORD,
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ERR_INVALID_CREDENTIALS');
  });

  it('GET /api/v1/worker/auth/me returns authenticated worker identity and permissions', async () => {
    const res = await request(app)
      .get('/api/v1/worker/auth/me')
      .set('Cookie', ownerSessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.employeeCode).toBe('EMP-001');
    const roleNames = res.body.data.roles.map((r: any) => r.name);
    expect(roleNames).toContain('OWNER');
    expect(res.body.data).not.toHaveProperty('passwordHash');
  });

  it('GET /api/v1/worker/auth/me rejects unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/v1/worker/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/worker/admin/workers lists workers when authenticated as OWNER', async () => {
    const res = await request(app)
      .get('/api/v1/worker/admin/workers')
      .set('Cookie', ownerSessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(20);
  });

  it('GET /api/v1/worker/admin/roles lists roles and permissions', async () => {
    const res = await request(app)
      .get('/api/v1/worker/admin/roles')
      .set('Cookie', ownerSessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    const ownerRole = res.body.data.find((r: any) => r.name === 'OWNER');
    expect(ownerRole).toBeDefined();
    expect(ownerRole.isSystemRole).toBe(true);
  });

  it('GET /api/v1/worker/admin/permissions lists all system permissions', async () => {
    const res = await request(app)
      .get('/api/v1/worker/admin/permissions')
      .set('Cookie', ownerSessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(17);
  });

  it('POST /api/v1/worker/admin/workers creates a new worker account', async () => {
    const { token, cookie } = await getCsrf();

    // Fetch a role ID
    const rolesRes = await request(app)
      .get('/api/v1/worker/admin/roles')
      .set('Cookie', ownerSessionCookie);
    const cuttingRole = rolesRes.body.data.find((r: any) => r.name === 'CUTTER') || rolesRes.body.data[0];

    const uniqueSuffix = Date.now().toString().slice(-4);
    const newWorkerPayload = {
      employeeCode: `EMP-T${uniqueSuffix}`,
      email: `test.worker.${uniqueSuffix}@riverridge.internal`,
      fullName: 'Test Operator',
      department: 'Production',
      password: 'TempPassword123!',
      roleIds: [cuttingRole.id],
    };

    const res = await request(app)
      .post('/api/v1/worker/admin/workers')
      .set('Cookie', [ownerSessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send(newWorkerPayload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.employeeCode).toBe(newWorkerPayload.employeeCode);
    expect(res.body.data.email).toBe(newWorkerPayload.email.toLowerCase());
    createdWorkerId = res.body.data.id;
  });

  it('PATCH /api/v1/worker/admin/workers/:id/status updates worker status', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .patch(`/api/v1/worker/admin/workers/${createdWorkerId}/status`)
      .set('Cookie', [ownerSessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({ status: 'SUSPENDED' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('SUSPENDED');
  });

  it('POST /api/v1/worker/auth/password changes password and invalidates previous sessions', async () => {
    const { token, cookie } = await getCsrf();
    const tempPassword = 'UpdatedOwnerPass123!';

    // Change password
    const res = await request(app)
      .post('/api/v1/worker/auth/password')
      .set('Cookie', [ownerSessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        currentPassword: OWNER_PASSWORD,
        newPassword: tempPassword,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Old session invalidated
    const meRes = await request(app)
      .get('/api/v1/worker/auth/me')
      .set('Cookie', ownerSessionCookie);
    expect(meRes.status).toBe(401);

    // Login with new password
    const loginRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        identifier: 'EMP-001',
        password: tempPassword,
      });
    expect(loginRes.status).toBe(200);

    const foundNewCookie = loginRes.headers['set-cookie']
      ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`));
    const newSessionCookie = foundNewCookie ? foundNewCookie.split(';')[0] : '';
    expect(newSessionCookie).not.toBe('');

    // Revert password back to original
    const revertRes = await request(app)
      .post('/api/v1/worker/auth/password')
      .set('Cookie', [newSessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        currentPassword: tempPassword,
        newPassword: OWNER_PASSWORD,
      });
    expect(revertRes.status).toBe(200);
  });

  it('POST /api/v1/worker/auth/logout invalidates worker session and clears cookie', async () => {
    const { token, cookie } = await getCsrf();

    // Fresh login
    const loginRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        identifier: 'EMP-001',
        password: OWNER_PASSWORD,
      });
    expect(loginRes.status).toBe(200);

    const foundActiveCookie = loginRes.headers['set-cookie']
      ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`));
    const activeCookie = foundActiveCookie ? foundActiveCookie.split(';')[0] : '';
    expect(activeCookie).not.toBe('');

    const logoutRes = await request(app)
      .post('/api/v1/worker/auth/logout')
      .set('Cookie', [activeCookie, cookie].join('; '))
      .set('X-CSRF-Token', token);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);

    // Verify session revoked
    const meRes = await request(app)
      .get('/api/v1/worker/auth/me')
      .set('Cookie', activeCookie);
    expect(meRes.status).toBe(401);
  });
});
