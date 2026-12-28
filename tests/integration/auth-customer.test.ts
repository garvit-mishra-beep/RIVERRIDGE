import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';

describe('Customer Authentication API (Integration)', () => {
  const app = createApp();

  // Helper to fetch CSRF token and cookie
  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const cookie = res.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`));
    const token = res.body.data.csrfToken;
    return { token, cookie };
  }

  const uniqueSuffix = Date.now();
  const testCustomer = {
    email: `test.shopper.${uniqueSuffix}@riverridge.in`,
    password: 'SecurePassword123!',
    firstName: 'Devendra',
    lastName: 'Kashyap',
    phone: '9876543210',
  };

  let sessionCookie: string;

  it('POST /api/v1/customer/auth/register successfully registers a customer and sets session cookie', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/customer/auth/register')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send(testCustomer);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(testCustomer.email.toLowerCase());
    expect(res.body.data.firstName).toBe(testCustomer.firstName);
    expect(res.body.data.status).toBe('ACTIVE');
    expect(res.body.data).not.toHaveProperty('passwordHash');

    // Verify session cookie
    const setCookie = res.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`)
    );
    expect(setCookie).toBeDefined();
    expect(setCookie).toContain('HttpOnly');
    sessionCookie = setCookie.split(';')[0];
  });

  it('POST /api/v1/customer/auth/register rejects duplicate registration with 409', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/customer/auth/register')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send(testCustomer);

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ERR_DUPLICATE_EMAIL');
  });

  it('POST /api/v1/customer/auth/register rejects password failing complexity with 400', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/customer/auth/register')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        email: `invalid.pass.${uniqueSuffix}@riverridge.in`,
        password: 'weak',
        firstName: 'Weak',
        lastName: 'Pass',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/customer/auth/me returns authenticated customer identity', async () => {
    const res = await request(app)
      .get('/api/v1/customer/auth/me')
      .set('Cookie', sessionCookie);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(testCustomer.email.toLowerCase());
    expect(res.body.data.firstName).toBe(testCustomer.firstName);
    expect(res.body.data).not.toHaveProperty('passwordHash');
  });

  it('GET /api/v1/customer/auth/me rejects unauthenticated request with 401', async () => {
    const res = await request(app).get('/api/v1/customer/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('POST /api/v1/customer/auth/login authenticates customer with valid credentials', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        email: testCustomer.email,
        password: testCustomer.password,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(testCustomer.email.toLowerCase());

    const setCookie = res.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`)
    );
    expect(setCookie).toBeDefined();
    sessionCookie = setCookie.split(';')[0];
  });

  it('POST /api/v1/customer/auth/login rejects invalid password with 401', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        email: testCustomer.email,
        password: 'WrongPassword123!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ERR_INVALID_CREDENTIALS');
  });

  it('POST /api/v1/customer/auth/password changes password and invalidates previous sessions', async () => {
    const { token, cookie } = await getCsrf();
    const newPassword = 'BrandNewPassword456!';

    const res = await request(app)
      .post('/api/v1/customer/auth/password')
      .set('Cookie', [sessionCookie, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        currentPassword: testCustomer.password,
        newPassword,
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    // Old session should be invalidated now
    const meRes = await request(app)
      .get('/api/v1/customer/auth/me')
      .set('Cookie', sessionCookie);
    expect(meRes.status).toBe(401);

    // Login with new password should succeed
    const loginRes = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        email: testCustomer.email,
        password: newPassword,
      });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
  });

  it('POST /api/v1/customer/auth/logout clears cookie and invalidates session', async () => {
    const { token, cookie } = await getCsrf();

    // Login again to get a fresh session
    const loginRes = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send({
        email: testCustomer.email,
        password: 'BrandNewPassword456!',
      });
    const foundCookie = loginRes.headers['set-cookie']
      ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`));
    const activeCookie = foundCookie ? foundCookie.split(';')[0] : '';
    expect(activeCookie).not.toBe('');

    const logoutRes = await request(app)
      .post('/api/v1/customer/auth/logout')
      .set('Cookie', [activeCookie, cookie].join('; '))
      .set('X-CSRF-Token', token);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);

    // Verify session cannot be reused
    const meRes = await request(app)
      .get('/api/v1/customer/auth/me')
      .set('Cookie', activeCookie);
    expect(meRes.status).toBe(401);
  });
});
