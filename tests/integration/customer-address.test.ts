import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { prisma } from '../../apps/api/src/lib/prisma';

describe('Customer Address Book & Isolation Integration', () => {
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
    email: `addr.patron.a.${timestamp}@riverridge.in`,
    password: 'Password123!',
    firstName: 'Raghav',
    lastName: 'Malhotra',
    phone: '9876543220',
  };

  const customerB = {
    email: `addr.patron.b.${timestamp}@riverridge.in`,
    password: 'Password123!',
    firstName: 'Vikram',
    lastName: 'Bose',
    phone: '9876543221',
  };

  let sessionCookieA: string;
  let sessionCookieB: string;
  let createdAddressIdA: string;

  beforeAll(async () => {
    const { token, cookie } = await getCsrf();

    // Register Customer A
    const resA = await request(app)
      .post('/api/v1/customer/auth/register')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send(customerA);
    expect(resA.status).toBe(201);
    const rawA = resA.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`));
    sessionCookieA = rawA!.split(';')[0];

    // Register Customer B
    const resB = await request(app)
      .post('/api/v1/customer/auth/register')
      .set('Cookie', cookie)
      .set('X-CSRF-Token', token)
      .send(customerB);
    expect(resB.status).toBe(201);
    const rawB = resB.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`));
    sessionCookieB = rawB!.split(';')[0];
  });

  it('POST /api/v1/customer/addresses creates address with valid Indian PIN and auto-sets default', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/customer/addresses')
      .set('Cookie', [sessionCookieA, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        recipientName: 'Raghav Malhotra',
        phone: '9876543220',
        addressLine1: '402, Riverridge Mansions',
        addressLine2: 'Pedder Road',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400026',
        addressType: 'HOME',
        isDefaultShipping: true,
        isDefaultBilling: true,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.postalCode).toBe('400026');
    expect(res.body.data.isDefaultShipping).toBe(true);
    expect(res.body.data.isDefaultBilling).toBe(true);
    createdAddressIdA = res.body.data.id;
  });

  it('POST /api/v1/customer/addresses rejects invalid PIN code', async () => {
    const { token, cookie } = await getCsrf();

    const res = await request(app)
      .post('/api/v1/customer/addresses')
      .set('Cookie', [sessionCookieA, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        recipientName: 'Raghav Malhotra',
        phone: '9876543220',
        addressLine1: '402, Riverridge Mansions',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: 'ABC400', // Invalid PIN
        addressType: 'HOME',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('Enforces maximum 5 address limit per customer account', async () => {
    const { token, cookie } = await getCsrf();

    // Create 4 more addresses to reach 5
    for (let i = 2; i <= 5; i++) {
      const res = await request(app)
        .post('/api/v1/customer/addresses')
        .set('Cookie', [sessionCookieA, cookie].join('; '))
        .set('X-CSRF-Token', token)
        .send({
          recipientName: `Raghav Office ${i}`,
          phone: '9876543220',
          addressLine1: `Suite ${i}00, BKC Tower`,
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400051',
          addressType: 'WORK',
        });
      expect(res.status).toBe(201);
    }

    // 6th address should be rejected with 400
    const overflowRes = await request(app)
      .post('/api/v1/customer/addresses')
      .set('Cookie', [sessionCookieA, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({
        recipientName: 'Overflow Address',
        phone: '9876543220',
        addressLine1: 'Overflow Suite',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400051',
        addressType: 'WORK',
      });

    expect(overflowRes.status).toBe(400);
    expect(overflowRes.body.error.code).toBe('ERR_ADDRESS_LIMIT_EXCEEDED');
  });

  it('GET /api/v1/customer/addresses returns 5 saved addresses for Customer A', async () => {
    const res = await request(app)
      .get('/api/v1/customer/addresses')
      .set('Cookie', sessionCookieA);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.length).toBe(5);
  });

  it('PATCH /api/v1/customer/addresses/:id/default toggles default shipping correctly', async () => {
    const { token, cookie } = await getCsrf();

    // Get all addresses for A
    const listRes = await request(app)
      .get('/api/v1/customer/addresses')
      .set('Cookie', sessionCookieA);
    const secondAddr = listRes.body.data[1];

    const defRes = await request(app)
      .patch(`/api/v1/customer/addresses/${secondAddr.id}/default`)
      .set('Cookie', [sessionCookieA, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({ purpose: 'SHIPPING' });

    expect(defRes.status).toBe(200);
    expect(defRes.body.success).toBe(true);
    expect(defRes.body.data.isDefaultShipping).toBe(true);

    // Verify first address is no longer default shipping
    const firstCheck = await request(app)
      .get('/api/v1/customer/addresses')
      .set('Cookie', sessionCookieA);
    const firstAddr = firstCheck.body.data.find((a: any) => a.id === createdAddressIdA);
    expect(firstAddr.isDefaultShipping).toBe(false);
  });

  it('DELETE /api/v1/customer/addresses/:id removes address from active list', async () => {
    const { token, cookie } = await getCsrf();

    const delRes = await request(app)
      .delete(`/api/v1/customer/addresses/${createdAddressIdA}`)
      .set('Cookie', [sessionCookieA, cookie].join('; '))
      .set('X-CSRF-Token', token);

    expect(delRes.status).toBe(200);
    expect(delRes.body.success).toBe(true);

    // Total addresses should now be 4
    const listRes = await request(app)
      .get('/api/v1/customer/addresses')
      .set('Cookie', sessionCookieA);
    expect(listRes.body.data.length).toBe(4);
    expect(listRes.body.data.some((a: any) => a.id === createdAddressIdA)).toBe(false);
  });

  it('Enforces cross-customer isolation on address mutation and retrieval (strictly 404)', async () => {
    const { token, cookie } = await getCsrf();

    // Get an address belonging to Customer A
    const listRes = await request(app)
      .get('/api/v1/customer/addresses')
      .set('Cookie', sessionCookieA);
    const addrA = listRes.body.data[0];

    // Customer B attempts to view Customer A's address
    const getResB = await request(app)
      .get(`/api/v1/customer/addresses/${addrA.id}`)
      .set('Cookie', sessionCookieB);
    expect(getResB.status).toBe(404);

    // Customer B attempts to update Customer A's address
    const patchResB = await request(app)
      .patch(`/api/v1/customer/addresses/${addrA.id}`)
      .set('Cookie', [sessionCookieB, cookie].join('; '))
      .set('X-CSRF-Token', token)
      .send({ recipientName: 'Hacker Name' });
    expect(patchResB.status).toBe(404);

    // Customer B attempts to delete Customer A's address
    const delResB = await request(app)
      .delete(`/api/v1/customer/addresses/${addrA.id}`)
      .set('Cookie', [sessionCookieB, cookie].join('; '))
      .set('X-CSRF-Token', token);
    expect(delResB.status).toBe(404);
  });

  it('Preserves historical order address snapshot immutability upon address modification', async () => {
    // 1. Fetch any seeded retail order
    const sampleOrder = await prisma.retailOrder.findFirst();
    expect(sampleOrder).toBeDefined();

    const originalAddressSnapshot = sampleOrder!.shippingAddressJson;
    expect(originalAddressSnapshot).toBeDefined();

    // 2. Mutate customer's saved address in database
    const someAddr = await prisma.customerAddress.findFirst();
    if (someAddr) {
      await prisma.customerAddress.update({
        where: { id: someAddr.id },
        data: { addressLine1: 'Tampered Address Street 999' },
      });
    }

    // 3. Re-read the order and verify historical snapshot is unchanged
    const orderAfter = await prisma.retailOrder.findUnique({
      where: { id: sampleOrder!.id },
    });
    expect(orderAfter!.shippingAddressJson).toEqual(originalAddressSnapshot);
  });
});
