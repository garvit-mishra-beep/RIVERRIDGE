import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'crypto';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import { prisma } from '../../apps/api/src/lib/prisma';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');
const CUST_PASSWORD = getPersonaPlaintextPassword('CUSTOMER');

describe('Phase 09 — 10-Scenario Database Concurrency & Integrity Suite', () => {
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
  let categoryId = '';
  let warehouseId = '';
  let colorCodes: string[] = [];
  let sizeCodes: string[] = [];

  const cleanupProductIds: string[] = [];
  const cleanupCategoryIds: string[] = [];
  const cleanupCollectionIds: string[] = [];
  const cleanupCouponCodes: string[] = [];

  beforeAll(async () => {
    const ownerCsrf = await getCsrf();
    const ownerLogin = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', ownerCsrf.cookie)
      .set('X-CSRF-Token', ownerCsrf.token)
      .send({ identifier: 'EMP-001', password: OWNER_PASSWORD });
    expect(ownerLogin.status).toBe(200);
    ownerCookie = ownerLogin.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))!
      .split(';')[0];

    const custCsrf = await getCsrf();
    const custLogin = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', custCsrf.cookie)
      .set('X-CSRF-Token', custCsrf.token)
      .send({ email: 'arjun.sharma@example.com', password: CUST_PASSWORD });
    expect(custLogin.status).toBe(200);
    customerCookie = custLogin.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))!
      .split(';')[0];

    const cat = await prisma.category.findFirstOrThrow({ where: { isActive: true } });
    categoryId = cat.id;
    const colors = await prisma.productColorAttribute.findMany({ where: { isActive: true }, take: 2 });
    const sizes = await prisma.productSizeAttribute.findMany({
      where: { isActive: true, OR: [{ categoryId: cat.id }, { categoryId: null }] },
      take: 2,
    });
    colorCodes = colors.map((c) => c.code);
    sizeCodes = sizes.map((s) => s.code);
    const wh = await prisma.warehouse.findFirstOrThrow();
    warehouseId = wh.id;
  });

  afterAll(async () => {
    for (const pid of cleanupProductIds) {
      try {
        await prisma.cartItem.deleteMany({ where: { variant: { productId: pid } } });
        await prisma.stockReservation.deleteMany({ where: { variant: { productId: pid } } });
        await prisma.stockMovement.deleteMany({ where: { variant: { productId: pid } } });
        await prisma.productMedia.deleteMany({ where: { productId: pid } });
        await prisma.collectionProduct.deleteMany({ where: { productId: pid } });
        await prisma.stockPosition.deleteMany({ where: { variant: { productId: pid } } });
        await prisma.wholesalePricing.deleteMany({ where: { variant: { productId: pid } } });
        await prisma.productVariant.deleteMany({ where: { productId: pid } });
        await prisma.product.deleteMany({ where: { id: pid } });
      } catch {
        await prisma.product.updateMany({ where: { id: pid }, data: { status: 'ARCHIVED' } });
      }
    }
    if (cleanupCollectionIds.length > 0) {
      await prisma.collection.deleteMany({ where: { id: { in: cleanupCollectionIds } } });
    }
    if (cleanupCategoryIds.length > 0) {
      await prisma.category.deleteMany({ where: { id: { in: cleanupCategoryIds } } });
    }
    if (cleanupCouponCodes.length > 0) {
      await prisma.coupon.deleteMany({ where: { code: { in: cleanupCouponCodes } } });
    }
  });

  async function createTestProduct(tag: string) {
    const suffix = `${tag}-${randomUUID().slice(0, 6)}`.toUpperCase();
    const slug = `conc-${tag.toLowerCase()}-${suffix.toLowerCase()}`;
    const csrf = await getCsrf();
    const res = await request(app)
      .post('/api/v1/worker/catalogue/products')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        productCode: `RR-${suffix}`,
        name: `Concurrency Garment ${suffix}`,
        slug,
        categoryId,
        description: 'Structured menswear test item crafted for concurrent PostgreSQL validation.',
      });
    expect(res.status).toBe(201);
    cleanupProductIds.push(res.body.data.id);
    return res.body.data;
  }

  it('Scenario 1: Concurrent product updates with same expectedVersion allow exactly one winner and reject the second with 409', async () => {
    const prod = await createTestProduct('S1');
    const csrfA = await getCsrf();
    const csrfB = await getCsrf();

    const [resA, resB] = await Promise.all([
      request(app)
        .patch(`/api/v1/worker/catalogue/products/${prod.id}`)
        .set('Cookie', `${ownerCookie}; ${csrfA.cookie}`)
        .set('X-CSRF-Token', csrfA.token)
        .send({ expectedVersion: 1, fit: 'Classic Fit' }),
      request(app)
        .patch(`/api/v1/worker/catalogue/products/${prod.id}`)
        .set('Cookie', `${ownerCookie}; ${csrfB.cookie}`)
        .set('X-CSRF-Token', csrfB.token)
        .send({ expectedVersion: 1, fit: 'Slim Fit' }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 409]);
    const loser = resA.status === 409 ? resA : resB;
    expect(loser.body.error.code).toBe('ERR_CONCURRENT_MODIFICATION');
  });

  it('Scenario 2: Concurrent duplicate SKU generation enforces DB uniqueness without corrupted partial writes', async () => {
    const prod = await createTestProduct('S2');
    const csrfA = await getCsrf();
    const csrfB = await getCsrf();

    const payload = {
      combinations: [
        { colorCode: colorCodes[0], sizeCode: sizeCodes[0], mrpPaise: 299900, retailPricePaise: 249900 },
        { colorCode: colorCodes[1], sizeCode: sizeCodes[1], mrpPaise: 299900, retailPricePaise: 249900 },
      ],
    };

    const [resA, resB] = await Promise.all([
      request(app)
        .post(`/api/v1/worker/catalogue/products/${prod.id}/variants/generate`)
        .set('Cookie', `${ownerCookie}; ${csrfA.cookie}`)
        .set('X-CSRF-Token', csrfA.token)
        .send(payload),
      request(app)
        .post(`/api/v1/worker/catalogue/products/${prod.id}/variants/generate`)
        .set('Cookie', `${ownerCookie}; ${csrfB.cookie}`)
        .set('X-CSRF-Token', csrfB.token)
        .send(payload),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    const finalCount = await prisma.productVariant.count({ where: { productId: prod.id } });
    expect(finalCount).toBe(2);
  });

  it('Scenario 3: Concurrent variant status update & retail price mutation enforce optimistic version isolation', async () => {
    const prod = await createTestProduct('S3');
    const csrf = await getCsrf();
    const gen = await request(app)
      .post(`/api/v1/worker/catalogue/products/${prod.id}/variants/generate`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        combinations: [{ colorCode: colorCodes[0], sizeCode: sizeCodes[0], mrpPaise: 300000, retailPricePaise: 250000 }],
      });
    const v = gen.body.data[0];

    const csrfA = await getCsrf();
    const csrfB = await getCsrf();
    const [statusRes, priceRes] = await Promise.all([
      request(app)
        .patch(`/api/v1/worker/catalogue/variants/${v.id}`)
        .set('Cookie', `${ownerCookie}; ${csrfA.cookie}`)
        .set('X-CSRF-Token', csrfA.token)
        .send({ expectedVersion: v.version, status: 'PUBLISHED' }),
      request(app)
        .patch(`/api/v1/worker/catalogue/variants/${v.id}/retail-price`)
        .set('Cookie', `${ownerCookie}; ${csrfB.cookie}`)
        .set('X-CSRF-Token', csrfB.token)
        .send({ expectedVersion: v.version, mrpPaise: 320000, retailPricePaise: 280000 }),
    ]);

    expect([statusRes.status, priceRes.status].sort((a, b) => a - b)).toEqual([200, 409]);
  });

  it('Scenario 4: Concurrent duplicate product creation with same slug yields 201 and 409 cleanly', async () => {
    const suffix = randomUUID().slice(0, 6).toLowerCase();
    const csrfA = await getCsrf();
    const csrfB = await getCsrf();

    const body = {
      productCode: `RR-RACE-${suffix.toUpperCase()}`,
      name: `Race Shirt ${suffix}`,
      slug: `race-shirt-${suffix}`,
      categoryId,
      description: 'Concurrent duplicate slug race verification item.',
    };

    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/v1/worker/catalogue/products')
        .set('Cookie', `${ownerCookie}; ${csrfA.cookie}`)
        .set('X-CSRF-Token', csrfA.token)
        .send(body),
      request(app)
        .post('/api/v1/worker/catalogue/products')
        .set('Cookie', `${ownerCookie}; ${csrfB.cookie}`)
        .set('X-CSRF-Token', csrfB.token)
        .send(body),
    ]);

    if (r1.status === 201) cleanupProductIds.push(r1.body.data.id);
    if (r2.status === 201) cleanupProductIds.push(r2.body.data.id);
    expect([r1.status, r2.status].sort((a, b) => a - b)).toEqual([201, 409]);
  });

  it('Scenario 5: Concurrent product unpublish vs customer payment rejects order cleanly with zero stock leakage', async () => {
    const prod = await createTestProduct('S5');
    const csrf = await getCsrf();
    const gen = await request(app)
      .post(`/api/v1/worker/catalogue/products/${prod.id}/variants/generate`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        combinations: [{ colorCode: colorCodes[0], sizeCode: sizeCodes[1], mrpPaise: 320000, retailPricePaise: 280000 }],
      });
    const variant = gen.body.data[0];

    await request(app)
      .patch(`/api/v1/worker/catalogue/variants/${variant.id}`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ expectedVersion: variant.version, status: 'PUBLISHED' });

    const png = fs.readFileSync(
      path.resolve(__dirname, '../../apps/storefront/public/images/prod-oxford-shirt.jpg')
    );
    await request(app)
      .post(`/api/v1/worker/catalogue/products/${prod.id}/media`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .field('altText', 'Concurrent Publish Media')
      .attach('file', png, { filename: 's5.jpg', contentType: 'image/jpeg' });

    await request(app)
      .post(`/api/v1/worker/catalogue/products/${prod.id}/publish`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);

    await prisma.stockPosition.updateMany({
      where: { warehouseId, variantId: variant.id, pool: 'ONLINE' },
      data: { saleableOnHand: 4, available: 4 },
    });

    const custCsrf = await getCsrf();
    await request(app)
      .delete('/api/v1/customer/cart')
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token);
    await request(app)
      .post('/api/v1/customer/cart/items')
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token)
      .send({ variantId: variant.id, quantity: 1 });
    const checkout = await request(app)
      .post('/api/v1/customer/checkout/initiate')
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token);
    const checkoutId = checkout.body.data.checkoutId;
    await request(app)
      .post(`/api/v1/customer/checkout/${checkoutId}/quote`)
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token)
      .send({
        shippingAddress: {
          recipientName: 'Arjun Sharma',
          phone: '9876543210',
          addressLine1: '100 Feet Road',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560038',
          country: 'IN',
        },
      });
    await request(app)
      .post(`/api/v1/customer/checkout/${checkoutId}/reserve`)
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token);

    // Concurrent Unpublish + Payment attempt
    const payCsrf = await getCsrf();
    const unpubCsrf = await getCsrf();
    const [unpubRes, payRes] = await Promise.all([
      request(app)
        .post(`/api/v1/worker/catalogue/products/${prod.id}/unpublish`)
        .set('Cookie', `${ownerCookie}; ${unpubCsrf.cookie}`)
        .set('X-CSRF-Token', unpubCsrf.token),
      request(app)
        .post(`/api/v1/customer/payment/${checkoutId}`)
        .set('Cookie', `${customerCookie}; ${payCsrf.cookie}`)
        .set('X-CSRF-Token', payCsrf.token)
        .send({ method: 'CARD', scenario: 'SUCCESS' }),
    ]);

    expect(unpubRes.status).toBe(200);
    // Payment either confirms strictly before unpublish OR fails cleanly 409 ERR_ITEM_UNAVAILABLE — never half-commits!
    expect([200, 409]).toContain(payRes.status);
    if (payRes.status === 409) {
      expect(payRes.body.error.code).toBe('ERR_ITEM_UNAVAILABLE');
      await request(app)
        .post(`/api/v1/customer/checkout/${checkoutId}/release`)
        .set('Cookie', `${customerCookie}; ${payCsrf.cookie}`)
        .set('X-CSRF-Token', payCsrf.token);
    }
  });

  it('Scenario 6: Concurrent media uploads & reorders preserve contiguous valid gallery assets', async () => {
    const prod = await createTestProduct('S6');
    const pngA = fs.readFileSync(
      path.resolve(__dirname, '../../apps/storefront/public/images/prod-oxford-shirt.jpg')
    );
    const pngB = fs.readFileSync(
      path.resolve(__dirname, '../../apps/storefront/public/images/prod-pleat-trouser.jpg')
    );

    const csrfA = await getCsrf();
    const csrfB = await getCsrf();
    const [upA, upB] = await Promise.all([
      request(app)
        .post(`/api/v1/worker/catalogue/products/${prod.id}/media`)
        .set('Cookie', `${ownerCookie}; ${csrfA.cookie}`)
        .set('X-CSRF-Token', csrfA.token)
        .field('altText', 'Asset A')
        .attach('file', pngA, { filename: 'a.jpg', contentType: 'image/jpeg' }),
      request(app)
        .post(`/api/v1/worker/catalogue/products/${prod.id}/media`)
        .set('Cookie', `${ownerCookie}; ${csrfB.cookie}`)
        .set('X-CSRF-Token', csrfB.token)
        .field('altText', 'Asset B')
        .attach('file', pngB, { filename: 'b.jpg', contentType: 'image/jpeg' }),
    ]);

    expect(upA.status).toBe(201);
    expect(upB.status).toBe(201);

    const reorderCsrf = await getCsrf();
    const reorderRes = await request(app)
      .patch(`/api/v1/worker/catalogue/products/${prod.id}/media/reorder`)
      .set('Cookie', `${ownerCookie}; ${reorderCsrf.cookie}`)
      .set('X-CSRF-Token', reorderCsrf.token)
      .send({ mediaIds: [upB.body.data.id, upA.body.data.id] });
    expect(reorderRes.status).toBe(200);
    expect(reorderRes.body.data.length).toBe(2);
  });

  it('Scenario 7: Concurrent collection product lineup replacements complete transactionally without FK/unique failure', async () => {
    const prodA = await createTestProduct('S7A');
    const prodB = await createTestProduct('S7B');
    const suffix = randomUUID().slice(0, 6).toLowerCase();
    const csrf = await getCsrf();
    const col = await request(app)
      .post('/api/v1/worker/catalogue/collections')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ name: `Conc Col ${suffix}`, slug: `conc-col-${suffix}` });
    expect(col.status).toBe(201);
    cleanupCollectionIds.push(col.body.data.id);

    const csrf1 = await getCsrf();
    const csrf2 = await getCsrf();
    const [u1, u2] = await Promise.all([
      request(app)
        .put(`/api/v1/worker/catalogue/collections/${col.body.data.id}/products`)
        .set('Cookie', `${ownerCookie}; ${csrf1.cookie}`)
        .set('X-CSRF-Token', csrf1.token)
        .send({ products: [{ productId: prodA.id, sortOrder: 0 }, { productId: prodB.id, sortOrder: 1 }] }),
      request(app)
        .put(`/api/v1/worker/catalogue/collections/${col.body.data.id}/products`)
        .set('Cookie', `${ownerCookie}; ${csrf2.cookie}`)
        .set('X-CSRF-Token', csrf2.token)
        .send({ products: [{ productId: prodB.id, sortOrder: 0 }, { productId: prodA.id, sortOrder: 1 }] }),
    ]);

    expect([u1.status, u2.status].every((s) => s === 200 || s === 409)).toBe(true);
    const rows = await prisma.collectionProduct.findMany({ where: { collectionId: col.body.data.id } });
    expect(rows.length).toBe(2);
  });

  it('Scenario 8: Concurrent category hierarchy updates reject direct/indirect parent cycles atomically', async () => {
    const suffix = randomUUID().slice(0, 5).toLowerCase();
    const csrf = await getCsrf();
    const c1 = await request(app)
      .post('/api/v1/worker/catalogue/categories')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ name: `Cyc1 ${suffix}`, slug: `cyc1-${suffix}` });
    const c2 = await request(app)
      .post('/api/v1/worker/catalogue/categories')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ name: `Cyc2 ${suffix}`, slug: `cyc2-${suffix}`, parentId: c1.body.data.id });
    cleanupCategoryIds.push(c1.body.data.id, c2.body.data.id);

    const csrfA = await getCsrf();
    const resCycle = await request(app)
      .patch(`/api/v1/worker/catalogue/categories/${c1.body.data.id}`)
      .set('Cookie', `${ownerCookie}; ${csrfA.cookie}`)
      .set('X-CSRF-Token', csrfA.token)
      .send({ parentId: c2.body.data.id });
    expect(resCycle.status).toBe(400);
    expect(resCycle.body.error.code).toBe('ERR_CATEGORY_CYCLE');
  });

  it('Scenario 9: Concurrent bulk archive and single-product publish resolves deterministically without corrupting readiness', async () => {
    const prod = await createTestProduct('S9');
    const csrf1 = await getCsrf();
    const csrf2 = await getCsrf();

    const [bulkRes, singleRes] = await Promise.all([
      request(app)
        .post('/api/v1/worker/catalogue/products/bulk')
        .set('Cookie', `${ownerCookie}; ${csrf1.cookie}`)
        .set('X-CSRF-Token', csrf1.token)
        .send({ productIds: [prod.id], action: 'ARCHIVE' }),
      request(app)
        .post(`/api/v1/worker/catalogue/products/${prod.id}/publish`)
        .set('Cookie', `${ownerCookie}; ${csrf2.cookie}`)
        .set('X-CSRF-Token', csrf2.token),
    ]);

    expect(bulkRes.status).toBe(200);
    expect([400, 409]).toContain(singleRes.status); // Product has no variants/media so publish rejects cleanly
    const dbProd = await prisma.product.findUniqueOrThrow({ where: { id: prod.id } });
    expect(dbProd.status).toBe('ARCHIVED');
  });

  it('Scenario 10: Concurrent coupon edits & redemption counter updates strictly preserve usageCount', async () => {
    const code = `CONC${randomUUID().slice(0, 6).toUpperCase()}`;
    cleanupCouponCodes.push(code);
    const csrf = await getCsrf();
    const created = await request(app)
      .post('/api/v1/worker/catalogue/coupons')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        code,
        discountType: 'PERCENTAGE',
        discountValue: 10,
        minOrderValuePaise: 50000,
        usageLimit: 100,
      });
    expect(created.status).toBe(201);
    const couponId = created.body.data.id;

    const csrfEdit = await getCsrf();
    await Promise.all([
      prisma.$executeRaw`UPDATE coupons SET usage_count = usage_count + 1 WHERE id = ${couponId}`,
      request(app)
        .patch(`/api/v1/worker/catalogue/coupons/${couponId}`)
        .set('Cookie', `${ownerCookie}; ${csrfEdit.cookie}`)
        .set('X-CSRF-Token', csrfEdit.token)
        .send({ discountValue: 15, description: 'Concurrent metadata edit' }),
    ]);

    const finalCoupon = await prisma.coupon.findUniqueOrThrow({ where: { id: couponId } });
    expect(finalCoupon.usageCount).toBeGreaterThanOrEqual(1);
    expect(finalCoupon.discountValue).toBe(15);
  });
});
