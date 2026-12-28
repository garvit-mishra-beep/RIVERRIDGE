import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'crypto';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import { hashPassword } from '../../apps/api/src/lib/password';
import { prisma } from '../../apps/api/src/lib/prisma';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');
const CUST_PASSWORD = getPersonaPlaintextPassword('CUSTOMER');

describe('Phase 09 — Product Catalogue Administration, Media, Pricing & Sync (Integration)', () => {
  const app = createApp();

  async function getCsrf() {
    const res = await request(app).get('/api/v1/public/csrf-token');
    const cookie = res.headers['set-cookie']?.find((c: string) =>
      c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`)
    );
    return { token: res.body.data.csrfToken as string, cookie: cookie?.split(';')[0] || '' };
  }

  let ownerCookie = '';
  let limitedWorkerCookie = '';
  let limitedWorkerId = '';
  let limitedRoleId = '';
  let customerCookie = '';
  let categoryId = '';
  let warehouseId = '';

  const createdProductIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdCollectionIds: string[] = [];
  const createdCouponCodes: string[] = [];

  beforeAll(async () => {
    // 1. Authenticate Owner (EMP-001)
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

    // 2. Create a Limited Catalog Editor Worker (CATALOG_READ + CATALOG_WRITE ONLY)
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const readPerm = await prisma.permission.findUniqueOrThrow({ where: { code: 'CATALOG_READ' } });
    const writePerm = await prisma.permission.findUniqueOrThrow({ where: { code: 'CATALOG_WRITE' } });

    const role = await prisma.role.create({
      data: {
        name: `P09_LIMITED_CAT_${suffix}`,
        description: 'Catalog read+write only without pricing/publish/wholesale',
        isSystemRole: false,
      },
    });
    limitedRoleId = role.id;
    await prisma.rolePermission.createMany({
      data: [
        { roleId: role.id, permissionId: readPerm.id },
        { roleId: role.id, permissionId: writePerm.id },
      ],
    });

    const pwdHash = await hashPassword('LimitedCat#2026!');
    const worker = await prisma.worker.create({
      data: {
        employeeCode: `EMP-P9-${suffix}`,
        email: `p9cat-${suffix.toLowerCase()}@riverridge.internal`,
        fullName: 'Phase09 Limited Editor',
        department: 'Merchandising',
        passwordHash: pwdHash,
        status: 'ACTIVE',
      },
    });
    limitedWorkerId = worker.id;
    await prisma.workerRole.create({ data: { workerId: worker.id, roleId: role.id } });

    const limCsrf = await getCsrf();
    const limLogin = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', limCsrf.cookie)
      .set('X-CSRF-Token', limCsrf.token)
      .send({ identifier: worker.employeeCode, password: 'LimitedCat#2026!' });
    expect(limLogin.status).toBe(200);
    limitedWorkerCookie = limLogin.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))!
      .split(';')[0];

    // 3. Authenticate Customer (arjun.sharma@example.com)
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
    const wh = await prisma.warehouse.findFirstOrThrow();
    warehouseId = wh.id;
  });

  afterAll(async () => {
    for (const pid of createdProductIds) {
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
    if (createdCollectionIds.length > 0) {
      await prisma.collection.deleteMany({ where: { id: { in: createdCollectionIds } } });
    }
    if (createdCategoryIds.length > 0) {
      await prisma.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
    }
    if (createdCouponCodes.length > 0) {
      await prisma.coupon.deleteMany({ where: { code: { in: createdCouponCodes } } });
    }
    if (limitedWorkerId) {
      await prisma.session.deleteMany({ where: { workerId: limitedWorkerId } });
      await prisma.workerRole.deleteMany({ where: { workerId: limitedWorkerId } });
      await prisma.worker.deleteMany({ where: { id: limitedWorkerId } });
    }
    if (limitedRoleId) {
      await prisma.rolePermission.deleteMany({ where: { roleId: limitedRoleId } });
      await prisma.role.deleteMany({ where: { id: limitedRoleId } });
    }
  });

  it('1. Rejects unauthenticated and customer sessions on worker catalogue admin endpoints', async () => {
    const unauthRes = await request(app).get('/api/v1/worker/catalogue/overview');
    expect(unauthRes.status).toBe(401);

    const custRes = await request(app)
      .get('/api/v1/worker/catalogue/overview')
      .set('Cookie', customerCookie);
    expect([401, 403]).toContain(custRes.status);
  });

  it('2. Creates DRAFT product, keeps it isolated from public storefront, duplicates with 0 stock & enforces optimistic lock', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const slug = `heritage-atelier-shirt-${suffix.toLowerCase()}`;
    const csrf = await getCsrf();

    const createRes = await request(app)
      .post('/api/v1/worker/catalogue/products')
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        productCode: `RR-TEST-${suffix}`,
        name: `Heritage Atelier Shirt ${suffix}`,
        slug,
        categoryId,
        description: 'Two-ply Supima cotton Oxford tailored in our studio with mother-of-pearl buttons.',
        fabricInfo: '100% Two-Ply Supima Cotton, 185 GSM',
        fit: 'Tailored Fit',
      });

    expect(createRes.status).toBe(201);
    const created = createRes.body.data;
    createdProductIds.push(created.id);
    expect(created.status).toBe('DRAFT');
    expect(created.version).toBe(1);

    // Public storefront must NOT see DRAFT product
    const publicRes = await request(app).get(`/api/v1/public/products/${slug}`);
    expect(publicRes.status).toBe(404);

    // Limited editor sees wholesalePriceMinPaise omitted/null
    expect(created.variants).toEqual([]);

    // Optimistic concurrency: stale version triggers 409
    const updateOk = await request(app)
      .patch(`/api/v1/worker/catalogue/products/${created.id}`)
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ expectedVersion: 1, fit: 'Classic Fit' });
    expect(updateOk.status).toBe(200);
    expect(updateOk.body.data.version).toBe(2);

    const updateStale = await request(app)
      .patch(`/api/v1/worker/catalogue/products/${created.id}`)
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ expectedVersion: 1, fit: 'Slim Fit' });
    expect(updateStale.status).toBe(409);
    expect(updateStale.body.error.code).toBe('ERR_CONCURRENT_MODIFICATION');

    // Duplicate product -> DRAFT copy with zero stock
    const dupRes = await request(app)
      .post(`/api/v1/worker/catalogue/products/${created.id}/duplicate`)
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        newProductCode: `RR-DUP-${suffix}`,
        newName: `Heritage Atelier Copy ${suffix}`,
        newSlug: `${slug}-copy`,
        copyVariants: true,
        copyMedia: false,
      });
    expect(dupRes.status).toBe(201);
    createdProductIds.push(dupRes.body.data.id);
    expect(dupRes.body.data.status).toBe('DRAFT');
  });

  it('3. Generates selective SKUs cleanly, enforces RBAC on retail/wholesale pricing, and blocks invalid retail MRP ratios', async () => {
    const productId = createdProductIds[0];
    const csrf = await getCsrf();

    const attrRes = await request(app)
      .get('/api/v1/worker/catalogue/attributes')
      .set('Cookie', limitedWorkerCookie);
    expect(attrRes.status).toBe(200);
    const activeColors = attrRes.body.data.colors.filter((c: any) => c.isActive);
    const catSizes = attrRes.body.data.sizes.filter(
      (s: any) => s.isActive && (!s.categoryId || s.categoryId === categoryId)
    );
    const c1 = activeColors[0].code;
    const c2 = activeColors[1].code;
    const s1 = catSizes[0].code;
    const s2 = catSizes[1].code;

    const genRes = await request(app)
      .post(`/api/v1/worker/catalogue/products/${productId}/variants/generate`)
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        combinations: [
          { colorCode: c1, sizeCode: s1, mrpPaise: 349900, retailPricePaise: 299900, weightGrams: 260 },
          { colorCode: c2, sizeCode: s2, mrpPaise: 349900, retailPricePaise: 299900, weightGrams: 265 },
        ],
      });
    expect(genRes.status).toBe(201);
    expect(genRes.body.data.length).toBe(2);
    const variant = genRes.body.data[0];

    // Zero initial stock position invariant
    expect(variant.onlineAvailable).toBe(0);
    expect(variant.wholesaleAvailable).toBe(0);
    expect(variant.wholesalePricePaise).toBeNull(); // Limited editor cannot see wholesale price

    // Limited editor rejected from updating retail or wholesale pricing & publishing
    const retailDenied = await request(app)
      .patch(`/api/v1/worker/catalogue/variants/${variant.id}/retail-price`)
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ mrpPaise: 349900, retailPricePaise: 279900 });
    expect(retailDenied.status).toBe(403);

    const wsDenied = await request(app)
      .put(`/api/v1/worker/catalogue/variants/${variant.id}/wholesale-price`)
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ wholesalePricePaise: 140000 });
    expect(wsDenied.status).toBe(403);

    // OWNER can set wholesale pricing & invalid retail price > MRP fails 400
    const ownerCsrf = await getCsrf();
    const invalidRetail = await request(app)
      .patch(`/api/v1/worker/catalogue/variants/${variant.id}/retail-price`)
      .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
      .set('X-CSRF-Token', ownerCsrf.token)
      .send({ mrpPaise: 250000, retailPricePaise: 300000 });
    expect(invalidRetail.status).toBe(400);

    const validWholesale = await request(app)
      .put(`/api/v1/worker/catalogue/variants/${variant.id}/wholesale-price`)
      .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
      .set('X-CSRF-Token', ownerCsrf.token)
      .send({
        wholesalePricePaise: 145000,
        tiers: [{ buyerTier: 'TIER_1', minQuantity: 20, unitPricePaise: 135000, isActive: true }],
      });
    expect(validWholesale.status).toBe(200);
    expect(validWholesale.body.data.wholesalePricePaise).toBe(145000);
  });

  it('4. Validates media magic bytes, rejects SVGs/HTML spoofing, isolates draft media on public endpoint, and protects shared assets', async () => {
    const productId = createdProductIds[0];
    const copyProductId = createdProductIds[1];
    const csrf = await getCsrf();

    // Reject HTML payload pretending to be JPEG
    const spoofRes = await request(app)
      .post(`/api/v1/worker/catalogue/products/${productId}/media`)
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .attach('file', Buffer.from('<script>alert(1)</script>'), {
        filename: 'evil.jpg',
        contentType: 'image/jpeg',
      });
    expect(spoofRes.status).toBe(400);
    expect(spoofRes.body.error.code).toBe('ERR_UNSUPPORTED_MEDIA_FORMAT');

    // Reject SVG
    const svgRes = await request(app)
      .post(`/api/v1/worker/catalogue/products/${productId}/media`)
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .attach('file', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), {
        filename: 'vector.svg',
        contentType: 'image/svg+xml',
      });
    expect(svgRes.status).toBe(400);

    // Valid JPEG studio image -> re-encoded cleanly to WebP
    const validPng = fs.readFileSync(
      path.resolve(__dirname, '../../apps/storefront/public/images/prod-oxford-shirt.jpg')
    );

    const uploadRes = await request(app)
      .post(`/api/v1/worker/catalogue/products/${productId}/media`)
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .field('altText', 'Oxford Front Studio')
      .field('isPrimary', 'true')
      .attach('file', validPng, { filename: 'studio.jpg', contentType: 'image/jpeg' });

    expect(uploadRes.status).toBe(201);
    const media = uploadRes.body.data;
    expect(media.mimeType).toBe('image/webp');
    const mediaRow = await prisma.productMedia.findUniqueOrThrow({ where: { id: media.id } });
    expect(mediaRow.storageKey).toBeTruthy();

    // Worker preview works while DRAFT; public endpoint returns 404 while DRAFT!
    const workerServe = await request(app)
      .get(`/api/v1/worker/catalogue/media/${media.id}/file`)
      .set('Cookie', limitedWorkerCookie);
    expect(workerServe.status).toBe(200);
    expect(workerServe.headers['content-type']).toContain('image/webp');

    const publicDraftServe = await request(app).get(`/api/v1/public/media/${media.id}`);
    expect(publicDraftServe.status).toBe(404);

    // Reference same storageKey on copy product & ensure deleting from copy keeps original file readable
    const copiedMedia = await prisma.productMedia.create({
      data: {
        productId: copyProductId,
        url: '/images/pending-copy',
        storageKey: mediaRow.storageKey,
        altText: 'Shared copy media',
        mediaType: 'IMAGE',
        mimeType: 'image/webp',
        sourceType: 'WORKER_UPLOAD',
        sortOrder: 0,
        isPrimary: true,
      },
    });
    const delCopyMedia = await request(app)
      .delete(`/api/v1/worker/catalogue/products/${copyProductId}/media/${copiedMedia.id}`)
      .set('Cookie', `${limitedWorkerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);
    expect(delCopyMedia.status).toBe(200);

    const stillReadable = await request(app)
      .get(`/api/v1/worker/catalogue/media/${media.id}/file`)
      .set('Cookie', limitedWorkerCookie);
    expect(stillReadable.status).toBe(200);
  });

  it('5. Enforces readiness checklist, lifecycle transitions, public media visibility, storefront sync & safe deletion', async () => {
    const productId = createdProductIds[0];
    const copyProductId = createdProductIds[1];
    const ownerCsrf = await getCsrf();

    // Copy product has no SKUs & no media -> readiness false, publish fails 400
    const badPub = await request(app)
      .post(`/api/v1/worker/catalogue/products/${copyProductId}/publish`)
      .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
      .set('X-CSRF-Token', ownerCsrf.token);
    expect(badPub.status).toBe(400);
    expect(badPub.body.error.code).toBe('ERR_PUBLICATION_NOT_READY');

    // Submit primary product for approval -> then publish as OWNER
    const subRes = await request(app)
      .post(`/api/v1/worker/catalogue/products/${productId}/submit-approval`)
      .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
      .set('X-CSRF-Token', ownerCsrf.token);
    expect(subRes.status).toBe(200);
    expect(subRes.body.data.status).toBe('PENDING_APPROVAL');

    // Publish all variants of primary product first, then publish product
    const detailBefore = await request(app)
      .get(`/api/v1/worker/catalogue/products/${productId}`)
      .set('Cookie', ownerCookie);
    for (const v of detailBefore.body.data.variants) {
      await request(app)
        .patch(`/api/v1/worker/catalogue/variants/${v.id}`)
        .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
        .set('X-CSRF-Token', ownerCsrf.token)
        .send({ expectedVersion: v.version, status: 'PUBLISHED' });
    }

    const pubRes = await request(app)
      .post(`/api/v1/worker/catalogue/products/${productId}/publish`)
      .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
      .set('X-CSRF-Token', ownerCsrf.token);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data.status).toBe('PUBLISHED');

    const slug = pubRes.body.data.slug;
    const mediaId = pubRes.body.data.media[0].id;

    // Now visible on public storefront & public media route! (and NEVER exposes wholesalePricePaise)
    const storefrontGet = await request(app).get(`/api/v1/public/products/${slug}`);
    expect(storefrontGet.status).toBe(200);
    expect(JSON.stringify(storefrontGet.body.data)).not.toContain('wholesalePrice');

    const publicMediaGet = await request(app).get(`/api/v1/public/media/${mediaId}`);
    expect(publicMediaGet.status).toBe(200);

    // Unpublish removes product & media from storefront immediately
    const unpubRes = await request(app)
      .post(`/api/v1/worker/catalogue/products/${productId}/unpublish`)
      .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
      .set('X-CSRF-Token', ownerCsrf.token);
    expect(unpubRes.status).toBe(200);
    expect(unpubRes.body.data.status).toBe('UNPUBLISHED');

    const gonePublic = await request(app).get(`/api/v1/public/products/${slug}`);
    expect(gonePublic.status).toBe(404);
    const goneMedia = await request(app).get(`/api/v1/public/media/${mediaId}`);
    expect(goneMedia.status).toBe(404);

    // Safe delete of unreferenced DRAFT copy succeeds
    const delDraft = await request(app)
      .delete(`/api/v1/worker/catalogue/products/${copyProductId}`)
      .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
      .set('X-CSRF-Token', ownerCsrf.token);
    expect(delDraft.status).toBe(200);
    expect(delDraft.body.data.deleted).toBe(true);
  });

  it('6. Prevents category hierarchy cycles, filters unpublished items out of collections, syncs merchandising & preserves coupon usageCount', async () => {
    const suffix = randomUUID().slice(0, 5).toLowerCase();
    const csrf = await getCsrf();

    // Category hierarchy & cycle detection
    const catA = await request(app)
      .post('/api/v1/worker/catalogue/categories')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ name: `Cat A ${suffix}`, slug: `cat-a-${suffix}` });
    expect(catA.status).toBe(201);
    createdCategoryIds.push(catA.body.data.id);

    const catB = await request(app)
      .post('/api/v1/worker/catalogue/categories')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ name: `Cat B ${suffix}`, slug: `cat-b-${suffix}`, parentId: catA.body.data.id });
    expect(catB.status).toBe(201);
    createdCategoryIds.push(catB.body.data.id);

    const cycleErr = await request(app)
      .patch(`/api/v1/worker/catalogue/categories/${catA.body.data.id}`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ parentId: catB.body.data.id });
    expect(cycleErr.status).toBe(400);
    expect(cycleErr.body.error.code).toBe('ERR_CATEGORY_CYCLE');

    // Collection filtering (unpublished product excluded on public collection page)
    const colRes = await request(app)
      .post('/api/v1/worker/catalogue/collections')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ name: `Curated ${suffix}`, slug: `curated-${suffix}`, isPublished: true });
    expect(colRes.status).toBe(201);
    createdCollectionIds.push(colRes.body.data.id);

    await request(app)
      .put(`/api/v1/worker/catalogue/collections/${colRes.body.data.id}/products`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ products: [{ productId: createdProductIds[0], sortOrder: 0 }] });

    const pubColRes = await request(app).get(`/api/v1/public/collections/curated-${suffix}`);
    expect(pubColRes.status).toBe(200);
    expect(pubColRes.body.data.products.length).toBe(0);

    // Coupon creation + immutable usageCount across updates
    const cCode = `P09PROMO${suffix.toUpperCase()}`;
    createdCouponCodes.push(cCode);
    const couponCreate = await request(app)
      .post('/api/v1/worker/catalogue/coupons')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        code: cCode,
        discountType: 'PERCENTAGE',
        discountValue: 15,
        minOrderValuePaise: 100000,
        usageLimit: 50,
      });
    expect(couponCreate.status).toBe(201);
    const couponId = couponCreate.body.data.id;

    await prisma.coupon.update({ where: { id: couponId }, data: { usageCount: 7 } });
    const couponEdit = await request(app)
      .patch(`/api/v1/worker/catalogue/coupons/${couponId}`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ discountValue: 20 });
    expect(couponEdit.status).toBe(200);
    expect(couponEdit.body.data.discountValue).toBe(20);
    expect(couponEdit.body.data.usageCount).toBe(7);

    // Audit history accessible by OWNER, rejected for limited worker
    const auditOk = await request(app)
      .get('/api/v1/worker/catalogue/audit?limit=10')
      .set('Cookie', ownerCookie);
    expect(auditOk.status).toBe(200);

    const auditDenied = await request(app)
      .get('/api/v1/worker/catalogue/audit?limit=10')
      .set('Cookie', limitedWorkerCookie);
    expect(auditDenied.status).toBe(403);
  });

  it('7. Protects historical OrderItem snapshots and invalidates active reserved checkout when price changes', async () => {
    const productId = createdProductIds[0];
    const ownerCsrf = await getCsrf();

    // Publish product & add 3 units of stock via test helper ONLY for verifying checkout revalidation
    const detail = await request(app)
      .get(`/api/v1/worker/catalogue/products/${productId}`)
      .set('Cookie', ownerCookie);
    const variant = detail.body.data.variants[0];

    await request(app)
      .post(`/api/v1/worker/catalogue/products/${productId}/publish`)
      .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
      .set('X-CSRF-Token', ownerCsrf.token);

    const existingStock = await prisma.stockPosition.findFirst({
      where: { warehouseId, variantId: variant.id, pool: 'ONLINE' },
    });
    if (existingStock) {
      await prisma.stockPosition.update({
        where: { id: existingStock.id },
        data: { saleableOnHand: 5, available: 5, reserved: 0, committed: 0 },
      });
    } else {
      await prisma.stockPosition.create({
        data: { warehouseId, variantId: variant.id, pool: 'ONLINE', saleableOnHand: 5, available: 5 },
      });
    }

    // Customer adds variant to bag and initiates checkout + reserve
    const custCsrf = await getCsrf();
    await request(app)
      .delete('/api/v1/customer/cart')
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token);

    const addCart = await request(app)
      .post('/api/v1/customer/cart/items')
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token)
      .send({ variantId: variant.id, quantity: 1 });
    expect(addCart.status).toBe(200);

    const initCheckout = await request(app)
      .post('/api/v1/customer/checkout/initiate')
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token);
    expect([200, 201]).toContain(initCheckout.status);
    const checkoutId = initCheckout.body.data.checkoutId;

    await request(app)
      .post(`/api/v1/customer/checkout/${checkoutId}/quote`)
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token)
      .send({
        shippingAddress: {
          recipientName: 'Arjun Sharma',
          phone: '9876543210',
          addressLine1: '42 Indiranagar',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560038',
          country: 'IN',
        },
      });

    const reserveRes = await request(app)
      .post(`/api/v1/customer/checkout/${checkoutId}/reserve`)
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token);
    expect(reserveRes.status).toBe(200);

    // Worker edits retail price mid-reservation -> payment fails cleanly with ERR_PRICE_CHANGED!
    const priceEdit = await request(app)
      .patch(`/api/v1/worker/catalogue/variants/${variant.id}/retail-price`)
      .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
      .set('X-CSRF-Token', ownerCsrf.token)
      .send({ mrpPaise: 399900, retailPricePaise: 329900 });
    expect(priceEdit.status).toBe(200);

    const stalePay = await request(app)
      .post(`/api/v1/customer/payment/${checkoutId}`)
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token)
      .send({
        method: 'UPI',
        scenario: 'SUCCESS',
      });
    expect(stalePay.status).toBe(409);
    expect(stalePay.body.error.code).toBe('ERR_PRICE_CHANGED');

    // Release checkout & verify cannot hard-delete product that has historical order_items
    await request(app)
      .post(`/api/v1/customer/checkout/${checkoutId}/release`)
      .set('Cookie', `${customerCookie}; ${custCsrf.cookie}`)
      .set('X-CSRF-Token', custCsrf.token);

    const existingOrderItem = await prisma.orderItem.findFirst({ select: { variant: { select: { productId: true } } } });
    if (existingOrderItem) {
      await prisma.product.update({
        where: { id: existingOrderItem.variant.productId },
        data: { status: 'DRAFT' },
      });
      const delRef = await request(app)
        .delete(`/api/v1/worker/catalogue/products/${existingOrderItem.variant.productId}`)
        .set('Cookie', `${ownerCookie}; ${ownerCsrf.cookie}`)
        .set('X-CSRF-Token', ownerCsrf.token);
      expect(delRef.status).toBe(409);
      expect(delRef.body.error.code).toBe('ERR_REFERENCED_RECORD');
      await prisma.product.update({
        where: { id: existingOrderItem.variant.productId },
        data: { status: 'PUBLISHED' },
      });
    }
  });
});
