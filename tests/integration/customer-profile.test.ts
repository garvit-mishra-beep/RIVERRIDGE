import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';

describe('Customer Profile & Identity Integration', () => {
  const app = createApp();

  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const rawCookie = res.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`));
    const cookie = rawCookie?.split(';')[0];
    const token = res.body.data.csrfToken;
    return { token, cookie };
  }

  const timestamp = Date.now();
  const customerA = {
    email: `patron.a.${timestamp}@riverridge.in`,
    password: 'Password123!',
    firstName: 'Arjun',
    lastName: 'Singhania',
    phone: '9876543210',
  };

  const customerB = {
    email: `patron.b.${timestamp}@riverridge.in`,
    password: 'Password123!',
    firstName: 'Devendra',
    lastName: 'Kashyap',
    phone: '9876543211',
  };

  let sessionCookieA: string;
  let sessionCookieB: string;

  beforeAll(async () => {
    const { token, cookie } = await getCsrf();

    // Register Customer A
    const resA = await request(app)
      .post('/api/v1/customer/auth/register')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send(customerA);
    expect(resA.status).toBe(201);
    const rawCookieA = resA.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`));
    sessionCookieA = rawCookieA!.split(';')[0];

    // Register Customer B
    const resB = await request(app)
      .post('/api/v1/customer/auth/register')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send(customerB);
    expect(resB.status).toBe(201);
    const rawCookieB = resB.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`));
    sessionCookieB = rawCookieB!.split(';')[0];
  });

  it('GET /api/v1/customer/profile returns authenticated customer profile', async () => {
    const res = await request(app)
      .get('/api/v1/customer/profile')
      .set('Cookie', sessionCookieA);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(customerA.email.toLowerCase());
    expect(res.body.data.firstName).toBe(customerA.firstName);
    expect(res.body.data.lastName).toBe(customerA.lastName);
    expect(res.body.data.phone).toBe(customerA.phone);
    expect(res.body.data).not.toHaveProperty('passwordHash');
  });

  it('PATCH /api/v1/customer/profile updates personal details', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .patch('/api/v1/customer/profile')
      .set('Cookie', [sessionCookieA, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        firstName: 'Arjuna',
        lastName: 'Singhania-Roy',
        phone: '9811223344',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.firstName).toBe('Arjuna');
    expect(res.body.data.lastName).toBe('Singhania-Roy');
    expect(res.body.data.phone).toBe('9811223344');
  });

  it('PATCH /api/v1/customer/profile rejects invalid phone format', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .patch('/api/v1/customer/profile')
      .set('Cookie', [sessionCookieA, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        phone: '12345', // invalid
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('GET /api/v1/customer/profile/dashboard returns summary stats', async () => {
    const res = await request(app)
      .get('/api/v1/customer/profile/dashboard')
      .set('Cookie', sessionCookieA);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.customer.firstName).toBe('Arjuna');
    expect(typeof res.body.data.totalOrdersCount).toBe('number');
    expect(typeof res.body.data.savedAddressesCount).toBe('number');
    expect(typeof res.body.data.wishlistItemCount).toBe('number');
  });

  it('Enforces cross-customer isolation on profile endpoints', async () => {
    const resB = await request(app)
      .get('/api/v1/customer/profile')
      .set('Cookie', sessionCookieB);

    expect(resB.status).toBe(200);
    expect(resB.body.data.email).toBe(customerB.email.toLowerCase());
    expect(resB.body.data.firstName).toBe(customerB.firstName);
    // Verified Customer B profile was untouched by Customer A updates
    expect(resB.body.data.firstName).not.toBe('Arjuna');
  });

  it('POST /api/v1/customer/auth/password updates password with Argon2id and invalidates session', async () => {
    const { token, cookie } = await getCsrf();

    // 1. Attempt password change with wrong current password
    const failRes = await request(app)
      .post('/api/v1/customer/auth/password')
      .set('Cookie', [sessionCookieA, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        currentPassword: 'WrongPassword123!',
        newPassword: 'NewSecurePassword456!',
      });
    expect(failRes.status).toBe(400);

    // 2. Successful password change
    const successRes = await request(app)
      .post('/api/v1/customer/auth/password')
      .set('Cookie', [sessionCookieA, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        currentPassword: 'Password123!',
        newPassword: 'NewSecurePassword456!',
      });
    expect(successRes.status).toBe(200);
    expect(successRes.body.success).toBe(true);

    // 3. Old session cookie is now invalidated
    const oldSessionRes = await request(app)
      .get('/api/v1/customer/profile')
      .set('Cookie', sessionCookieA);
    expect(oldSessionRes.status).toBe(401);

    // 4. Log in with new password succeeds
    const { token: t2, cookie: c2 } = await getCsrf();
    const loginRes = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', c2)
      .set('X-CSRF-Token', t2)
      .send({
        email: customerA.email,
        password: 'NewSecurePassword456!',
      });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.success).toBe(true);
  });
});
