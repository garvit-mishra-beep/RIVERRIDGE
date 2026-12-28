import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { prisma } from '../../../apps/api/src/lib/prisma';
import { hashPassword } from '../../../apps/api/src/lib/password';
import { createCustomerSession } from '../../../apps/api/src/lib/session';
import { discoverAllEndpoints } from '../api-inventory';
import {
  CompleteEndpointRecord,
  getCsrf,
  runMeasuredEndpoint,
} from '../benchmark-core';

export async function benchmarkDomainCustomerCommerce(
  app: Express,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void
): Promise<void> {
  const custMods = new Set([
    'customer/cart',
    'customer/checkout',
    'customer/payment',
    'customer/orders',
    'customer/profile',
    'customer/addresses',
    'customer/wishlist',
    'customer/returns',
  ]);
  const custMuts = discoverAllEndpoints().filter((e) => custMods.has(e.module) && e.isMutation);
  if (custMuts.every((e) => progress[`${e.method} ${e.path}`]?.classification === 'Successfully benchmarked')) {
    return;
  }
  const csrf = await getCsrf(app);
  const suf = randomUUID().slice(0, 6).toLowerCase();
  const pwdHash = await hashPassword('BenchCust#2026!');

  // Create 5 isolated perf customers so cart/wishlist/checkout/orders/addresses are 100% isolated from seed data
  const customers: Array<{ id: string; cookie: string }> = [];
  for (let i = 0; i < 5; i++) {
    const c = await prisma.customer.create({
      data: {
        email: `p18b.cust.${suf}.${i}@riverridge.in`,
        passwordHash: pwdHash,
        firstName: 'Bench',
        lastName: `Patron${i}`,
        phone: `987654301${i}`,
        status: 'ACTIVE',
        isVerified: true,
      },
    });
    const s = await createCustomerSession(c.id, '127.0.0.1', 'PerfBench');
    customers.push({ id: c.id, cookie: `${COOKIE_NAMES.CUSTOMER_SESSION}=${s.signedCookie}` });
  }

  // Find published variants with ample ONLINE stock
  const variants = await prisma.productVariant.findMany({
    where: {
      status: 'PUBLISHED',
      product: { status: 'PUBLISHED' },
      stockPositions: { some: { pool: 'ONLINE', available: { gte: 25 } } },
    },
    include: { product: true },
    take: 3,
  });
  const v1 = variants[0];
  const v2 = variants[1] || variants[0];
  const sameProductAltVariant =
    (await prisma.productVariant.findFirst({
      where: {
        productId: v1.productId,
        id: { not: v1.id },
        status: 'PUBLISHED',
        stockPositions: { some: { pool: 'ONLINE', available: { gte: 10 } } },
      },
    })) || v1;
  const products = await prisma.product.findMany({
    where: { status: 'PUBLISHED', variants: { some: { stockPositions: { some: { pool: 'ONLINE', available: { gte: 5 } } } } } },
    include: { variants: { where: { status: 'PUBLISHED' }, take: 1 } },
    take: 2,
  });
  const p1 = products[0];

  const shippingAddress = {
    recipientName: 'Bench Patron',
    phone: '9876543210',
    addressLine1: '42 Marine Drive, Fort',
    city: 'Mumbai',
    state: 'Maharashtra',
    postalCode: '400020',
    country: 'IN',
  };

  try {
    // --- CART (7 endpoints) ---
    const cartItemIds: string[] = [];
    if (progress['POST /api/v1/customer/cart/items']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/cart/items'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/cart/items',
        module: 'customer/cart',
        scenario: 'Add SKU to customer shopping bag with stock check',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/customer/cart/items')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ variantId: v1.id, quantity: 2 });
          const itemId = res.body?.data?.items?.[0]?.id as string | undefined;
          if (itemId) cartItemIds.push(itemId);
          return {
            res,
            verifyDb: async () => (res.body?.data?.totalQuantity ?? 0) >= 2,
          };
        },
      });
      onBatchSave();
    }

    // Ensure cart items exist for PATCH/DELETE/coupon
    if (cartItemIds.length < 5) {
      cartItemIds.length = 0;
      for (let i = 0; i < 5; i++) {
        const res = await request(app)
          .post('/api/v1/customer/cart/items')
          .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ variantId: v1.id, quantity: 2 });
        cartItemIds.push(res.body.data.items[0].id);
      }
    }

    if (progress['PATCH /api/v1/customer/cart/items/:itemId']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/customer/cart/items/:itemId'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/customer/cart/items/:itemId',
        module: 'customer/cart',
        scenario: 'Update cart item quantity within 1..10 range',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch(`/api/v1/customer/cart/items/${cartItemIds[i]}`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ quantity: 3 });
          return { res, verifyDb: async () => res.body?.data?.totalQuantity === 3 };
        },
      });
      onBatchSave();
    }

    // Coupon apply & remove (requires subtotal >= coupon min)
    const activeCoupon = await prisma.coupon.findFirst({ where: { isActive: true, minOrderValuePaise: { lte: 500000 } } });
    const couponCode = activeCoupon?.code || 'RIVERRIDGE10';

    if (progress['POST /api/v1/customer/cart/coupon']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/cart/coupon'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/cart/coupon',
        module: 'customer/cart',
        scenario: 'Apply active promotional coupon to bag',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/customer/cart/coupon')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ code: couponCode });
          return { res, verifyDb: async () => Boolean(res.body?.data?.pricing?.appliedCoupon) };
        },
      });
      onBatchSave();
    }

    if (progress['DELETE /api/v1/customer/cart/coupon']?.classification !== 'Successfully benchmarked') {
      progress['DELETE /api/v1/customer/cart/coupon'] = await runMeasuredEndpoint({
        method: 'DELETE',
        route: '/api/v1/customer/cart/coupon',
        module: 'customer/cart',
        scenario: 'Remove applied coupon from customer bag',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .delete('/api/v1/customer/cart/coupon')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return { res, verifyDb: async () => res.body?.data?.pricing?.discountPaise === 0 };
        },
      });
      onBatchSave();
    }

    if (progress['DELETE /api/v1/customer/cart/items/:itemId']?.classification !== 'Successfully benchmarked') {
      progress['DELETE /api/v1/customer/cart/items/:itemId'] = await runMeasuredEndpoint({
        method: 'DELETE',
        route: '/api/v1/customer/cart/items/:itemId',
        module: 'customer/cart',
        scenario: 'Remove single item from shopping bag',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .delete(`/api/v1/customer/cart/items/${cartItemIds[i]}`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return { res, verifyDb: async () => res.body?.data?.items?.length === 0 };
        },
      });
      onBatchSave();
    }

    if (progress['DELETE /api/v1/customer/cart']?.classification !== 'Successfully benchmarked') {
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/v1/customer/cart/items')
          .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ variantId: v1.id, quantity: 1 });
      }
      progress['DELETE /api/v1/customer/cart'] = await runMeasuredEndpoint({
        method: 'DELETE',
        route: '/api/v1/customer/cart',
        module: 'customer/cart',
        scenario: 'Clear all items in shopping bag',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .delete('/api/v1/customer/cart')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return { res, verifyDb: async () => res.body?.data?.items?.length === 0 };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/customer/cart/merge']?.classification !== 'Successfully benchmarked') {
      const guestSessionIds: string[] = [];
      for (let i = 0; i < 5; i++) {
        const gr = await request(app).get('/api/v1/customer/cart');
        const gCookie = gr.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.GUEST_CART}=`))?.split(';')[0] || '';
        const gId = gCookie.split('=')[1];
        await request(app)
          .post('/api/v1/customer/cart/items')
          .set('Cookie', `${gCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ variantId: v2.id, quantity: 1 });
        guestSessionIds.push(gId);
      }
      progress['POST /api/v1/customer/cart/merge'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/cart/merge',
        module: 'customer/cart',
        scenario: 'Idempotently merge guest bag into customer bag',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/customer/cart/merge')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ guestSessionId: guestSessionIds[i] });
          return { res };
        },
      });
      onBatchSave();
    }

    // --- CHECKOUT & PAYMENT (5 endpoints: initiate, quote, reserve, release, payment) ---
    // Prepare items in all 5 customers' bags
    for (let i = 0; i < 5; i++) {
      await request(app)
        .delete('/api/v1/customer/cart')
        .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
        .set('X-CSRF-Token', csrf.token);
      await request(app)
        .post('/api/v1/customer/cart/items')
        .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
        .set('X-CSRF-Token', csrf.token)
        .send({ variantId: v1.id, quantity: 1 });
    }

    const checkoutIds: string[] = [];
    if (progress['POST /api/v1/customer/checkout/initiate']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/checkout/initiate'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/checkout/initiate',
        module: 'customer/checkout',
        scenario: 'Initiate checkout session from customer bag',
        authRole: 'CUSTOMER',
        expectedStatus: [200, 201],
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/customer/checkout/initiate')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          if (res.body?.data?.checkoutId) checkoutIds.push(res.body.data.checkoutId);
          return { res };
        },
      });
      onBatchSave();
    }

    while (checkoutIds.length < 5) {
      const i = checkoutIds.length;
      const r = await request(app)
        .post('/api/v1/customer/checkout/initiate')
        .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
        .set('X-CSRF-Token', csrf.token);
      checkoutIds.push(r.body.data.checkoutId);
    }

    if (progress['POST /api/v1/customer/checkout/:checkoutSessionId/quote']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/checkout/:checkoutSessionId/quote'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/checkout/:checkoutSessionId/quote',
        module: 'customer/checkout',
        scenario: 'Calculate shipping, tax, and authoritative checkout quote',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/customer/checkout/${checkoutIds[i]}/quote`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ shippingAddress });
          return { res };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/customer/checkout/:checkoutSessionId/reserve']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/checkout/:checkoutSessionId/reserve'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/checkout/:checkoutSessionId/reserve',
        module: 'customer/checkout',
        scenario: 'Atomically reserve ONLINE/SHARED stock for checkout',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/customer/checkout/${checkoutIds[i]}/reserve`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return { res };
        },
      });
      onBatchSave();
    }

    // Benchmark release first, then re-reserve for payment!
    if (progress['POST /api/v1/customer/checkout/:checkoutSessionId/release']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/checkout/:checkoutSessionId/release'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/checkout/:checkoutSessionId/release',
        module: 'customer/checkout',
        scenario: 'Release held checkout stock reservations back to available pool',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/customer/checkout/${checkoutIds[i]}/release`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return { res };
        },
      });
      onBatchSave();
    }

    // Re-initiate & reserve for 5 payments
    const paidOrderNumbers: string[] = [];
    if (progress['POST /api/v1/customer/payment/:checkoutSessionId']?.classification !== 'Successfully benchmarked') {
      const payCheckoutIds: string[] = [];
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/api/v1/customer/cart/items')
          .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ variantId: v1.id, quantity: 1 });
        const init = await request(app)
          .post('/api/v1/customer/checkout/initiate')
          .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        const cid = init.body.data.checkoutId;
        await request(app)
          .post(`/api/v1/customer/checkout/${cid}/quote`)
          .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ shippingAddress });
        await request(app)
          .post(`/api/v1/customer/checkout/${cid}/reserve`)
          .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        payCheckoutIds.push(cid);
      }

      progress['POST /api/v1/customer/payment/:checkoutSessionId'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/payment/:checkoutSessionId',
        module: 'customer/payment',
        scenario: 'Process UPI payment simulation and convert reservation to confirmed order',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/customer/payment/${payCheckoutIds[i]}`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ method: 'UPI', scenario: 'SUCCESS', upiVpa: 'patron@okaxis' });
          const ordNum = res.body?.data?.order?.orderNumber as string | undefined;
          if (ordNum) paidOrderNumbers.push(ordNum);
          return {
            res,
            verifyDb: async () => !!(ordNum && (await prisma.retailOrder.findUnique({ where: { orderNumber: ordNum } }))?.paymentStatus === 'PAID'),
          };
        },
      });
      onBatchSave();
    }

    // --- CUSTOMER ORDERS: buy-again, cancel, returns, exchanges (4 + 2 routes = 6 endpoints) ---
    // Make sure we have 5 fresh CONFIRMED orders for buy-again + cancel, and 5 DELIVERED orders with qty >= 4 for returns & exchanges!
    while (paidOrderNumbers.length < 5) {
      const i = paidOrderNumbers.length;
      const oNum = `RR-P18O-${suf.toUpperCase()}-${i}`;
      await prisma.retailOrder.create({
        data: {
          orderNumber: oNum,
          customerId: customers[i].id,
          orderStatus: 'CONFIRMED',
          paymentStatus: 'PAID',
          fulfilmentStatus: 'UNFULFILLED',
          subtotalPaise: v1.retailPricePaise,
          totalAmountPaise: v1.retailPricePaise,
          paymentMethod: 'UPI',
          shippingAddressJson: shippingAddress,
          billingAddressJson: shippingAddress,
          items: {
            create: {
              variantId: v1.id,
              productName: v1.product.name,
              sku: v1.sku,
              color: v1.color,
              size: v1.size,
              unitPricePaise: v1.retailPricePaise,
              quantity: 1,
              totalAmountPaise: v1.retailPricePaise,
            },
          },
        },
      });
      paidOrderNumbers.push(oNum);
    }

    if (progress['POST /api/v1/customer/orders/:orderNumber/buy-again']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/orders/:orderNumber/buy-again'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/orders/:orderNumber/buy-again',
        module: 'customer/orders',
        scenario: 'Re-add order SKUs to customer shopping bag',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/customer/orders/${paidOrderNumbers[i]}/buy-again`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return { res };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/customer/orders/:orderNumber/cancel']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/orders/:orderNumber/cancel'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/orders/:orderNumber/cancel',
        module: 'customer/orders',
        scenario: 'Submit customer pre-dispatch cancellation request',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/customer/orders/${paidOrderNumbers[i]}/cancel`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ reason: 'Ordered incorrect size', comments: 'Perf cancel check' });
          return { res };
        },
      });
      onBatchSave();
    }

    // Create 5 DELIVERED orders with qty 4 of v1 (or p1's variant) for returns & exchanges
    const deliveredOrders: Array<{ orderNumber: string; orderItemId: string }> = [];
    for (let i = 0; i < 5; i++) {
      const oNum = `RR-P18D-${suf.toUpperCase()}-${i}`;
      const ord = await prisma.retailOrder.create({
        data: {
          orderNumber: oNum,
          customerId: customers[i].id,
          orderStatus: 'DELIVERED',
          paymentStatus: 'PAID',
          fulfilmentStatus: 'FULFILLED',
          subtotalPaise: v1.retailPricePaise * 4,
          totalAmountPaise: v1.retailPricePaise * 4,
          paymentMethod: 'UPI',
          shippingAddressJson: shippingAddress,
          billingAddressJson: shippingAddress,
          confirmedAt: new Date(Date.now() - 86400000),
          items: {
            create: {
              variantId: v1.id,
              productName: v1.product.name,
              sku: v1.sku,
              color: v1.color,
              size: v1.size,
              unitPricePaise: v1.retailPricePaise,
              quantity: 4,
              totalAmountPaise: v1.retailPricePaise * 4,
            },
          },
        },
        include: { items: true },
      });
      deliveredOrders.push({ orderNumber: ord.orderNumber, orderItemId: ord.items[0].id });
    }

    // 4 return/exchange customer endpoints
    if (progress['POST /api/v1/customer/orders/:orderNumber/returns']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/orders/:orderNumber/returns'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/orders/:orderNumber/returns',
        module: 'customer/orders',
        scenario: 'Initiate customer return request via /orders/:orderNumber/returns',
        authRole: 'CUSTOMER',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/customer/orders/${deliveredOrders[i].orderNumber}/returns`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              items: [{ orderItemId: deliveredOrders[i].orderItemId, quantity: 1, reason: 'Fit preference' }],
              reason: 'Fit preference',
            });
          return { res, verifyDb: async () => Boolean(res.body?.data?.returnNumber) };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/customer/orders/:orderNumber/exchanges']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/orders/:orderNumber/exchanges'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/orders/:orderNumber/exchanges',
        module: 'customer/orders',
        scenario: 'Initiate customer exchange request via /orders/:orderNumber/exchanges',
        authRole: 'CUSTOMER',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/customer/orders/${deliveredOrders[i].orderNumber}/exchanges`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              orderItemId: deliveredOrders[i].orderItemId,
              quantity: 1,
              replacementVariantId: sameProductAltVariant.id,
              reason: 'Exchange for alternate size/color',
            });
          return { res, verifyDb: async () => Boolean(res.body?.data?.returnNumber) };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/customer/returns/order/:orderNumber']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/returns/order/:orderNumber'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/returns/order/:orderNumber',
        module: 'customer/returns',
        scenario: 'Initiate customer return request via /returns/order/:orderNumber',
        authRole: 'CUSTOMER',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/customer/returns/order/${deliveredOrders[i].orderNumber}`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              items: [{ orderItemId: deliveredOrders[i].orderItemId, quantity: 1, reason: 'Changed mind' }],
              reason: 'Changed mind',
            });
          return { res, verifyDb: async () => Boolean(res.body?.data?.returnNumber) };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/customer/returns/order/:orderNumber/exchange']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/returns/order/:orderNumber/exchange'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/returns/order/:orderNumber/exchange',
        module: 'customer/returns',
        scenario: 'Initiate customer exchange request via /returns/order/:orderNumber/exchange',
        authRole: 'CUSTOMER',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/customer/returns/order/${deliveredOrders[i].orderNumber}/exchange`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              orderItemId: deliveredOrders[i].orderItemId,
              quantity: 1,
              replacementVariantId: sameProductAltVariant.id,
              reason: 'Exchange alternate',
            });
          return { res, verifyDb: async () => Boolean(res.body?.data?.returnNumber) };
        },
      });
      onBatchSave();
    }

    // --- CUSTOMER PROFILE & ADDRESSES (6 endpoints) ---
    if (progress['PATCH /api/v1/customer/profile']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/customer/profile'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/customer/profile',
        module: 'customer/profile',
        scenario: 'Update customer profile name and phone number',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch('/api/v1/customer/profile')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ firstName: `BenchUpd${i}`, lastName: 'Patron', phone: `987654321${i}` });
          return {
            res,
            verifyDb: async () => (await prisma.customer.findUnique({ where: { id: customers[i].id } }))?.firstName === `BenchUpd${i}`,
          };
        },
      });
      onBatchSave();
    }

    const addressIds: string[] = [];
    if (progress['POST /api/v1/customer/addresses']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/addresses'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/addresses',
        module: 'customer/addresses',
        scenario: 'Create customer saved address with Indian PIN validation',
        authRole: 'CUSTOMER',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/customer/addresses')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              recipientName: `Patron ${i}`,
              phone: '9876543210',
              addressLine1: `40${i} Pedder Road`,
              city: 'Mumbai',
              state: 'Maharashtra',
              postalCode: '400026',
              addressType: 'HOME',
            });
          const id = res.body?.data?.id as string | undefined;
          if (id) addressIds.push(id);
          return { res, verifyDb: async () => !!(id && (await prisma.customerAddress.findUnique({ where: { id } }))) };
        },
      });
      onBatchSave();
    }

    while (addressIds.length < 5) {
      const i = addressIds.length;
      const a = await prisma.customerAddress.create({
        data: {
          customerId: customers[i].id,
          recipientName: `Patron ${i}`,
          phone: '9876543210',
          addressLine1: `40${i} Pedder Road`,
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400026',
        },
      });
      addressIds.push(a.id);
    }

    if (progress['PATCH /api/v1/customer/addresses/:id']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/customer/addresses/:id'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/customer/addresses/:id',
        module: 'customer/addresses',
        scenario: 'Update customer saved address',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch(`/api/v1/customer/addresses/${addressIds[i]}`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ city: 'Pune' });
          return { res, verifyDb: async () => (await prisma.customerAddress.findUnique({ where: { id: addressIds[i] } }))?.city === 'Pune' };
        },
      });
      onBatchSave();
    }

    if (progress['PUT /api/v1/customer/addresses/:id/default']?.classification !== 'Successfully benchmarked') {
      progress['PUT /api/v1/customer/addresses/:id/default'] = await runMeasuredEndpoint({
        method: 'PUT',
        route: '/api/v1/customer/addresses/:id/default',
        module: 'customer/addresses',
        scenario: 'Set default shipping/billing address (PUT)',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .put(`/api/v1/customer/addresses/${addressIds[i]}/default`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ purpose: 'BOTH' });
          return { res };
        },
      });
      onBatchSave();
    }

    if (progress['PATCH /api/v1/customer/addresses/:id/default']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/customer/addresses/:id/default'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/customer/addresses/:id/default',
        module: 'customer/addresses',
        scenario: 'Set default shipping/billing address (PATCH)',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch(`/api/v1/customer/addresses/${addressIds[i]}/default`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ purpose: 'SHIPPING' });
          return { res };
        },
      });
      onBatchSave();
    }

    if (progress['DELETE /api/v1/customer/addresses/:id']?.classification !== 'Successfully benchmarked') {
      progress['DELETE /api/v1/customer/addresses/:id'] = await runMeasuredEndpoint({
        method: 'DELETE',
        route: '/api/v1/customer/addresses/:id',
        module: 'customer/addresses',
        scenario: 'Delete customer saved address',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .delete(`/api/v1/customer/addresses/${addressIds[i]}`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () =>
              (await prisma.customerAddress.findUnique({ where: { id: addressIds[i] } }))?.isArchived === true,
          };
        },
      });
      onBatchSave();
    }

    // --- WISHLIST (4 endpoints: POST /items, DELETE /items/:id, POST /merge, POST /move-to-bag) ---
    const wlItemIds: string[] = [];
    if (progress['POST /api/v1/customer/wishlist/items']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/wishlist/items'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/wishlist/items',
        module: 'customer/wishlist',
        scenario: 'Add product to customer wishlist',
        authRole: 'CUSTOMER',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/customer/wishlist/items')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ productId: p1.id, variantId: p1.variants[0]?.id });
          const wlId = res.body?.data?.items?.[0]?.id as string | undefined;
          if (wlId) wlItemIds.push(wlId);
          return { res };
        },
      });
      onBatchSave();
    }

    while (wlItemIds.length < 5) {
      const i = wlItemIds.length;
      const res = await request(app)
        .post('/api/v1/customer/wishlist/items')
        .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
        .set('X-CSRF-Token', csrf.token)
        .send({ productId: p1.id, variantId: p1.variants[0]?.id });
      wlItemIds.push(res.body.data.items[0].id);
    }

    if (progress['POST /api/v1/customer/wishlist/move-to-bag']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/customer/wishlist/move-to-bag'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/wishlist/move-to-bag',
        module: 'customer/wishlist',
        scenario: 'Move wishlist product variant into shopping bag',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/customer/wishlist/move-to-bag')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              productId: p1.id,
              variantId: p1.variants[0].id,
              quantity: 1,
              removeFromWishlist: true,
            });
          return { res };
        },
      });
      onBatchSave();
    }

    if (progress['DELETE /api/v1/customer/wishlist/items/:id']?.classification !== 'Successfully benchmarked') {
      // Re-add fresh items so delete removes them cleanly
      const delIds: string[] = [];
      for (let i = 0; i < 5; i++) {
        const addR = await request(app)
          .post('/api/v1/customer/wishlist/items')
          .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ productId: p1.id });
        delIds.push(addR.body.data.items[0].id);
      }
      progress['DELETE /api/v1/customer/wishlist/items/:id'] = await runMeasuredEndpoint({
        method: 'DELETE',
        route: '/api/v1/customer/wishlist/items/:id',
        module: 'customer/wishlist',
        scenario: 'Remove item from customer wishlist by item id',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .delete(`/api/v1/customer/wishlist/items/${delIds[i]}`)
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return { res, verifyDb: async () => res.body?.data?.itemCount === 0 };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/customer/wishlist/merge']?.classification !== 'Successfully benchmarked') {
      const guestWlIds: string[] = [];
      for (let i = 0; i < 5; i++) {
        const gRes = await request(app)
          .post('/api/v1/customer/wishlist/items')
          .set('Cookie', csrf.cookie)
          .set('X-CSRF-Token', csrf.token)
          .send({ productId: p1.id });
        const gwCookie = gRes.headers['set-cookie']?.find((c: string) => c.startsWith('rr_guest_wishlist_id='));
        guestWlIds.push(gwCookie!.split(';')[0].split('=')[1]);
      }
      progress['POST /api/v1/customer/wishlist/merge'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/customer/wishlist/merge',
        module: 'customer/wishlist',
        scenario: 'Merge guest wishlist items into customer account wishlist',
        authRole: 'CUSTOMER',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/customer/wishlist/merge')
            .set('Cookie', `${customers[i].cookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ guestSessionId: guestWlIds[i] });
          return { res };
        },
      });
      onBatchSave();
    }
  } finally {
    const custIds = customers.map((c) => c.id);
    // Clean up temporary customer entities cleanly in FK-safe order
    const retIds = (await prisma.returnRequest.findMany({ where: { customerId: { in: custIds } }, select: { id: true } })).map((r) => r.id);
    if (retIds.length > 0) {
      await prisma.exchangeRequest.deleteMany({ where: { returnRequestId: { in: retIds } } }).catch(() => {});
      await prisma.returnItem.deleteMany({ where: { returnRequestId: { in: retIds } } }).catch(() => {});
      await prisma.refundRecord.deleteMany({ where: { retailOrder: { customerId: { in: custIds } } } }).catch(() => {});
      await prisma.returnRequest.deleteMany({ where: { id: { in: retIds } } }).catch(() => {});
    }
    const ordIds = (await prisma.retailOrder.findMany({ where: { customerId: { in: custIds } }, select: { id: true } })).map((o) => o.id);
    if (ordIds.length > 0) {
      await prisma.paymentSimulation.deleteMany({ where: { orderId: { in: ordIds } } }).catch(() => {});
      await prisma.stockReservation.deleteMany({ where: { orderId: { in: ordIds } } }).catch(() => {});
      await prisma.orderItem.deleteMany({ where: { orderId: { in: ordIds } } }).catch(() => {});
      await prisma.retailOrder.deleteMany({ where: { id: { in: ordIds } } }).catch(() => {});
    }
    await prisma.wishlistItem.deleteMany({ where: { wishlist: { customerId: { in: custIds } } } }).catch(() => {});
    await prisma.wishlist.deleteMany({ where: { customerId: { in: custIds } } }).catch(() => {});
    await prisma.cartItem.deleteMany({ where: { cart: { customerId: { in: custIds } } } }).catch(() => {});
    await prisma.cart.deleteMany({ where: { customerId: { in: custIds } } }).catch(() => {});
    await prisma.customerAddress.deleteMany({ where: { customerId: { in: custIds } } }).catch(() => {});
    await prisma.session.deleteMany({ where: { customerId: { in: custIds } } }).catch(() => {});
    await prisma.customer.deleteMany({ where: { id: { in: custIds } } }).catch(() => {});
  }
}
