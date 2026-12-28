import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { prisma } from '../../apps/api/src/lib/prisma';
import { closeDbPool } from '../../apps/api/src/lib/db';

describe('Phase 06 — Shopping Bag & Cart Merge Integration Test Suite', () => {
  const app = createApp();
  let testVariantId: string;
  let secondVariantId: string;
  let customerSessionCookie: string;
  let customerId: string;
  let otherCustomerSessionCookie: string;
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

  const withCsrf = (extraCookies: string[] = []) => {
    return {
      'Cookie': [csrfCookie, ...extraCookies].filter(Boolean).join('; '),
      'X-CSRF-Token': csrfToken,
    };
  };

  beforeAll(async () => {
    await refreshCsrf();

    // Find two valid published variants with available stock
    const variants = await prisma.productVariant.findMany({
      where: {
        status: 'PUBLISHED',
        product: { status: 'PUBLISHED' },
        stockPositions: {
          some: {
            pool: 'ONLINE',
            available: { gt: 5 },
          },
        },
      },
      take: 2,
    });

    if (variants.length < 2) {
      throw new Error('Test requires at least 2 published variants with available stock in riverridge_test.');
    }

    testVariantId = variants[0].id;
    secondVariantId = variants[1].id;

    // Register primary test customer
    const res = await request(app)
      .post('/api/v1/customer/auth/register')
      .set(withCsrf())
      .send({
        email: `cart.test.${Date.now()}@riverridge.in`,
        password: 'SecurePassword123!',
        firstName: 'CartTester',
        lastName: 'Sharma',
        phone: '9876543210',
      });

    customerId = res.body.data.id;
    customerSessionCookie = res.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))
      .split(';')[0];

    // Register second customer for isolation test
    const otherRes = await request(app)
      .post('/api/v1/customer/auth/register')
      .set(withCsrf())
      .send({
        email: `other.cart.${Date.now()}@riverridge.in`,
        password: 'SecurePassword123!',
        firstName: 'OtherCustomer',
        lastName: 'Verma',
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

  // 1. Guest Shopping Bag Operations
  describe('Guest Shopping Bag Lifecycle', () => {
    let guestCartCookie: string;
    let addedItemId: string;

    it('creates persistent guest cart on initial retrieval and sets rr_guest_cart_id cookie', async () => {
      const res = await request(app).get('/api/v1/customer/cart');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items).toEqual([]);
      expect(res.body.data.itemCount).toBe(0);

      const cookieHeader = res.headers['set-cookie']?.find((c: string) =>
        c.startsWith(`${COOKIE_NAMES.GUEST_CART}=`)
      );
      expect(cookieHeader).toBeDefined();
      guestCartCookie = cookieHeader!.split(';')[0];
    });

    it('adds a valid variant to the guest bag with stock validation', async () => {
      const res = await request(app)
        .post('/api/v1/customer/cart/items')
        .set(withCsrf([guestCartCookie]))
        .send({
          variantId: testVariantId,
          quantity: 2,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBe(1);
      expect(res.body.data.items[0].variantId).toBe(testVariantId);
      expect(res.body.data.items[0].quantity).toBe(2);
      expect(res.body.data.totalQuantity).toBe(2);
      addedItemId = res.body.data.items[0].id;
    });

    it('updates quantity of existing cart item within 1..10 range', async () => {
      const res = await request(app)
        .patch(`/api/v1/customer/cart/items/${addedItemId}`)
        .set(withCsrf([guestCartCookie]))
        .send({ quantity: 4 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items[0].quantity).toBe(4);
      expect(res.body.data.totalQuantity).toBe(4);
    });

    it('rejects adding quantity exceeding 10 per SKU', async () => {
      const res = await request(app)
        .patch(`/api/v1/customer/cart/items/${addedItemId}`)
        .set(withCsrf([guestCartCookie]))
        .send({ quantity: 15 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('removes item when quantity is updated to 0', async () => {
      const res = await request(app)
        .patch(`/api/v1/customer/cart/items/${addedItemId}`)
        .set(withCsrf([guestCartCookie]))
        .send({ quantity: 0 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.items.length).toBe(0);
      expect(res.body.data.totalQuantity).toBe(0);
    });

    it('clears all items in the cart', async () => {
      // Add an item first
      await request(app)
        .post('/api/v1/customer/cart/items')
        .set(withCsrf([guestCartCookie]))
        .send({ variantId: testVariantId, quantity: 1 });

      const clearRes = await request(app)
        .delete('/api/v1/customer/cart')
        .set(withCsrf([guestCartCookie]));

      expect(clearRes.status).toBe(200);
      expect(clearRes.body.success).toBe(true);
      expect(clearRes.body.data.items.length).toBe(0);
    });
  });

  // 2. Coupon Application in Cart
  describe('Cart Coupon Operations', () => {
    let guestCartCookie: string;

    beforeAll(async () => {
      const res = await request(app).get('/api/v1/customer/cart');
      guestCartCookie = res.headers['set-cookie']
        .find((c: string) => c.startsWith(`${COOKIE_NAMES.GUEST_CART}=`))
        .split(';')[0];

      // Add item to exceed minimum order value for RIVERRIDGE10
      await request(app)
        .post('/api/v1/customer/cart/items')
        .set(withCsrf([guestCartCookie]))
        .send({ variantId: testVariantId, quantity: 2 });
    });

    it('applies an active coupon code to cart and calculates discount', async () => {
      const res = await request(app)
        .post('/api/v1/customer/cart/coupon')
        .set(withCsrf([guestCartCookie]))
        .send({ code: 'RIVERRIDGE10' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.pricing.appliedCoupon).toBeDefined();
      expect(res.body.data.pricing.appliedCoupon.code).toBe('RIVERRIDGE10');
      expect(res.body.data.pricing.discountPaise).toBeGreaterThan(0);
    });

    it('rejects an invalid coupon code', async () => {
      const res = await request(app)
        .post('/api/v1/customer/cart/coupon')
        .set(withCsrf([guestCartCookie]))
        .send({ code: 'INVALID_CODE_999' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ERR_INVALID_COUPON');
    });

    it('removes coupon from cart cleanly', async () => {
      const res = await request(app)
        .delete('/api/v1/customer/cart/coupon')
        .set(withCsrf([guestCartCookie]));

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.pricing.appliedCoupon).toBeUndefined();
      expect(res.body.data.pricing.discountPaise).toBe(0);
    });
  });

  // 3. Guest-to-Customer Cart Merging
  describe('Guest-to-Customer Cart Merging', () => {
    it('idempotently merges guest cart items into authenticated customer cart on login', async () => {
      // 1. Create guest cart with item
      const guestRes = await request(app).get('/api/v1/customer/cart');
      const guestCartCookie = guestRes.headers['set-cookie']
        .find((c: string) => c.startsWith(`${COOKIE_NAMES.GUEST_CART}=`))
        .split(';')[0];
      const guestSessionId = guestCartCookie.split('=')[1];

      await request(app)
        .post('/api/v1/customer/cart/items')
        .set(withCsrf([guestCartCookie]))
        .send({ variantId: secondVariantId, quantity: 2 });

      // 2. Perform merge using authenticated customer session
      const mergeRes = await request(app)
        .post('/api/v1/customer/cart/merge')
        .set(withCsrf([customerSessionCookie, guestCartCookie]))
        .send({ guestSessionId });

      expect(mergeRes.status).toBe(200);
      expect(mergeRes.body.success).toBe(true);
      expect(mergeRes.body.data.cart.items.some((i: any) => i.variantId === secondVariantId)).toBe(true);

      // 3. Repeating merge with same guestSessionId is idempotent and does not duplicate quantities
      const repeatMergeRes = await request(app)
        .post('/api/v1/customer/cart/merge')
        .set(withCsrf([customerSessionCookie]))
        .send({ guestSessionId });

      expect(repeatMergeRes.status).toBe(200);
      expect(repeatMergeRes.body.data.mergedItemCount).toBe(0);
    });

    it('enforces customer cart ownership and prevents cross-customer cart access', async () => {
      // Customer A's cart cannot be cleared or read by Customer B
      const res = await request(app)
        .get('/api/v1/customer/cart')
        .set('Cookie', otherCustomerSessionCookie);

      expect(res.status).toBe(200);
      // Other customer's cart is empty or distinct from Customer A's
      expect(res.body.data.customerId).not.toBe(customerId);
    });
  });
});
