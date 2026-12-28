import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { prisma } from '../../apps/api/src/lib/prisma';
import { closeDbPool } from '../../apps/api/src/lib/db';

describe('Phase 06 — Payment Simulation & Order Creation Test Suite', () => {
  const app = createApp();
  let customerSessionCookie: string;
  let otherCustomerSessionCookie: string;
  let testVariantId: string;
  let csrfToken: string;
  let csrfCookie: string;

  async function refreshCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    csrfCookie = res.headers['set-cookie']
      ?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`))
      ?.split(';')[0] || '';
    csrfToken = res.body.data.csrfToken;
    return { csrfToken, csrfCookie };
  }

  const withCsrf = (extraCookies: string[] = [], extraHeaders: Record<string, string> = {}) => {
    return {
      'Cookie': [csrfCookie, ...extraCookies].filter(Boolean).join('; '),
      'X-CSRF-Token': csrfToken,
      ...extraHeaders,
    };
  };

  beforeAll(async () => {
    await refreshCsrf();

    // 1. Find variant with stock
    const variant = await prisma.productVariant.findFirst({
      where: {
        status: 'PUBLISHED',
        product: { status: 'PUBLISHED' },
        stockPositions: {
          some: {
            pool: 'ONLINE',
            available: { gt: 10 },
          },
        },
      },
    });

    if (!variant) throw new Error('Variant with stock required.');
    testVariantId = variant.id;

    // 2. Register primary customer
    const res = await request(app)
      .post('/api/v1/customer/auth/register')
      .set(withCsrf())
      .send({
        email: `pay.test.${Date.now()}@riverridge.in`,
        password: 'SecurePassword123!',
        firstName: 'Vikram',
        lastName: 'Aditya',
        phone: '9876543210',
      });

    customerSessionCookie = res.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))
      .split(';')[0];

    // 3. Register secondary customer
    const otherRes = await request(app)
      .post('/api/v1/customer/auth/register')
      .set(withCsrf())
      .send({
        email: `other.pay.${Date.now()}@riverridge.in`,
        password: 'SecurePassword123!',
        firstName: 'Other',
        lastName: 'Shopper',
        phone: '9876543211',
      });

    otherCustomerSessionCookie = otherRes.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))
      .split(';')[0];
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await closeDbPool();
  });

  const setupCheckoutSession = async () => {
    // Add item to customer cart
    await request(app)
      .post('/api/v1/customer/cart/items')
      .set(withCsrf([customerSessionCookie]))
      .send({ variantId: testVariantId, quantity: 1 });

    // Initiate checkout
    const initRes = await request(app)
      .post('/api/v1/customer/checkout/initiate')
      .set(withCsrf([customerSessionCookie]));

    const checkoutSessionId = initRes.body.data.checkoutId;

    // Submit address & quote
    await request(app)
      .post(`/api/v1/customer/checkout/${checkoutSessionId}/quote`)
      .set(withCsrf([customerSessionCookie]))
      .send({
        shippingAddress: {
          recipientName: 'Vikram Aditya',
          phone: '9876543210',
          addressLine1: '42 Marine Drive',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400020',
          country: 'IN',
        },
      });

    // Reserve stock
    await request(app)
      .post(`/api/v1/customer/checkout/${checkoutSessionId}/reserve`)
      .set(withCsrf([customerSessionCookie]));

    return checkoutSessionId;
  };

  it('completes successful UPI payment simulation and creates confirmed order', async () => {
    const checkoutSessionId = await setupCheckoutSession();

    const payRes = await request(app)
      .post(`/api/v1/customer/payment/${checkoutSessionId}`)
      .set(withCsrf([customerSessionCookie]))
      .send({
        method: 'UPI',
        scenario: 'SUCCESS',
        upiVpa: 'vikram@okhdfcbank',
      });

    expect(payRes.status).toBe(200);
    expect(payRes.body.success).toBe(true);

    const order = payRes.body.data.order;
    expect(order.orderNumber).toMatch(/^RR-\d{6}-\d{4}$/);
    expect(order.orderStatus).toBe('CONFIRMED');
    expect(order.paymentStatus).toBe('PAID');
    expect(order.paymentMethod).toBe('UPI');
    expect(order.items.length).toBe(1);
    expect(order.items[0].variantId).toBe(testVariantId);

    // Verify cart was cleared after purchase
    const cartRes = await request(app)
      .get('/api/v1/customer/cart')
      .set('Cookie', customerSessionCookie);
    expect(cartRes.body.data.items.length).toBe(0);

    // Verify owned order can be retrieved
    const orderRes = await request(app)
      .get(`/api/v1/customer/orders/${order.orderNumber}`)
      .set('Cookie', customerSessionCookie);
    expect(orderRes.status).toBe(200);
    expect(orderRes.body.data.orderNumber).toBe(order.orderNumber);

    // Verify order cannot be accessed by another customer (404 isolation)
    const unauthorizedRes = await request(app)
      .get(`/api/v1/customer/orders/${order.orderNumber}`)
      .set('Cookie', otherCustomerSessionCookie);
    expect(unauthorizedRes.status).toBe(404);
  });

  it('completes successful Card payment simulation', async () => {
    const checkoutSessionId = await setupCheckoutSession();

    const payRes = await request(app)
      .post(`/api/v1/customer/payment/${checkoutSessionId}`)
      .set(withCsrf([customerSessionCookie]))
      .send({
        method: 'CARD',
        scenario: 'SUCCESS',
        cardHolder: 'Vikram Aditya',
        cardLast4: '4242',
      });

    expect(payRes.status).toBe(200);
    expect(payRes.body.success).toBe(true);
    expect(payRes.body.data.order.paymentStatus).toBe('PAID');
    expect(payRes.body.data.order.paymentMethod).toBe('CARD');
  });

  it('completes Cash on Delivery (COD) order with COD_PENDING payment status', async () => {
    const checkoutSessionId = await setupCheckoutSession();

    const payRes = await request(app)
      .post(`/api/v1/customer/payment/${checkoutSessionId}`)
      .set(withCsrf([customerSessionCookie]))
      .send({
        method: 'COD',
        scenario: 'SUCCESS',
      });

    expect(payRes.status).toBe(200);
    expect(payRes.body.success).toBe(true);
    expect(payRes.body.data.order.orderStatus).toBe('CONFIRMED');
    expect(payRes.body.data.order.paymentStatus).toBe('COD_PENDING');
    expect(payRes.body.data.order.paymentMethod).toBe('COD');
  });

  it('handles simulated payment decline without creating order and preserves reservation', async () => {
    const checkoutSessionId = await setupCheckoutSession();

    const payRes = await request(app)
      .post(`/api/v1/customer/payment/${checkoutSessionId}`)
      .set(withCsrf([customerSessionCookie]))
      .send({
        method: 'UPI',
        scenario: 'FAILURE',
      });

    expect(payRes.status).toBe(402);
    expect(payRes.body.success).toBe(false);
    expect(payRes.body.error.code).toBe('ERR_PAYMENT_FAILED');

    // Verify stock reservation remains PENDING for retry
    const pending = await prisma.stockReservation.findMany({
      where: { checkoutSessionId, status: 'PENDING' },
    });
    expect(pending.length).toBeGreaterThan(0);
  });

  it('enforces idempotency: duplicate payment submission with same Idempotency-Key returns existing order', async () => {
    const checkoutSessionId = await setupCheckoutSession();
    const idempotencyKey = `idemp_test_${Date.now()}`;

    // First attempt
    const firstRes = await request(app)
      .post(`/api/v1/customer/payment/${checkoutSessionId}`)
      .set(withCsrf([customerSessionCookie], { 'Idempotency-Key': idempotencyKey }))
      .send({
        method: 'UPI',
        scenario: 'SUCCESS',
      });

    expect(firstRes.status).toBe(200);
    const orderNumber = firstRes.body.data.order.orderNumber;

    // Immediate duplicate attempt with same key
    const duplicateRes = await request(app)
      .post(`/api/v1/customer/payment/${checkoutSessionId}`)
      .set(withCsrf([customerSessionCookie], { 'Idempotency-Key': idempotencyKey }))
      .send({
        method: 'UPI',
        scenario: 'SUCCESS',
      });

    expect(duplicateRes.status).toBe(200);
    expect(duplicateRes.body.data.order.orderNumber).toBe(orderNumber);

    // Verify only 1 order exists in database with this orderNumber
    const orderCount = await prisma.retailOrder.count({
      where: { orderNumber },
    });
    expect(orderCount).toBe(1);
  });
});
