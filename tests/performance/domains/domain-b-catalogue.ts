import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { prisma } from '../../../apps/api/src/lib/prisma';
import { discoverAllEndpoints } from '../api-inventory';
import {
  CompleteEndpointRecord,
  getCsrf,
  runMeasuredEndpoint,
} from '../benchmark-core';

export async function benchmarkDomainCatalogue(
  app: Express,
  ownerCookie: string,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void
): Promise<void> {
  const catMuts = discoverAllEndpoints().filter((e) => e.module === 'worker/catalogue' && e.isMutation);
  if (catMuts.every((e) => progress[`${e.method} ${e.path}`]?.classification === 'Successfully benchmarked')) {
    return;
  }
  const csrf = await getCsrf(app);
  const category = await prisma.category.findFirstOrThrow({ where: { isActive: true } });
  const colors = await prisma.productColorAttribute.findMany({ where: { isActive: true }, take: 5 });
  const sizes = await prisma.productSizeAttribute.findMany({
    where: { isActive: true, OR: [{ categoryId: null }, { categoryId: category.id }] },
    take: 5,
  });
  const imgBuf = fs.readFileSync(
    path.resolve(__dirname, '../../../apps/storefront/public/images/prod-oxford-shirt.jpg')
  );

  const createdProductIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdColorIds: string[] = [];
  const createdSizeIds: string[] = [];
  const createdSizeGuideIds: string[] = [];
  const createdCollectionIds: string[] = [];
  const createdCouponIds: string[] = [];
  const suf = randomUUID().slice(0, 6).toUpperCase();

  try {
    // 1. POST /api/v1/worker/catalogue/products
    const draftProductIds: string[] = [];
    if (progress['POST /api/v1/worker/catalogue/products']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/products'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/products',
        module: 'worker/catalogue',
        scenario: 'Create DRAFT product with taxonomy & audit event',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const code = `RR-B-${suf}-${i}`;
          const res = await request(app)
            .post('/api/v1/worker/catalogue/products')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              productCode: code,
              name: `Bench Oxford Shirt ${suf} ${i}`,
              slug: `bench-oxford-${suf.toLowerCase()}-${i}`,
              categoryId: category.id,
              description: 'Performance benchmark Menswear Supima cotton shirt crafted cleanly.',
              fabricInfo: '100% Cotton',
              fit: 'Tailored Fit',
            });
          const id = res.body?.data?.id as string | undefined;
          if (id) {
            draftProductIds.push(id);
            createdProductIds.push(id);
          }
          return {
            res,
            verifyDb: async () => !!(id && (await prisma.product.findUnique({ where: { id } }))),
          };
        },
      });
      onBatchSave();
    }

    // Ensure 5 products ready
    while (draftProductIds.length < 5) {
      const idx = draftProductIds.length;
      const p = await prisma.product.create({
        data: {
          productCode: `RR-BFX-${suf}-${idx}`,
          name: `Bench Fix Shirt ${suf} ${idx}`,
          slug: `bench-fix-${suf.toLowerCase()}-${idx}`,
          categoryId: category.id,
          description: 'Benchmark shirt fixture.',
          status: 'DRAFT',
        },
      });
      draftProductIds.push(p.id);
      createdProductIds.push(p.id);
    }

    // 2. PATCH /api/v1/worker/catalogue/products/:productId
    if (progress['PATCH /api/v1/worker/catalogue/products/:productId']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/products/:productId'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/products/:productId',
        module: 'worker/catalogue',
        scenario: 'Update product metadata with optimistic concurrency lock',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const pId = draftProductIds[i];
          const cur = await prisma.product.findUniqueOrThrow({ where: { id: pId }, select: { version: true } });
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/products/${pId}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ expectedVersion: cur.version, fit: 'Classic Fit' });
          return {
            res,
            verifyDb: async () => {
              const row = await prisma.product.findUnique({ where: { id: pId } });
              return row?.fit === 'Classic Fit';
            },
          };
        },
      });
      onBatchSave();
    }

    // 3. POST /api/v1/worker/catalogue/products/:productId/duplicate
    const dupProductIds: string[] = [];
    if (progress['POST /api/v1/worker/catalogue/products/:productId/duplicate']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/products/:productId/duplicate'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/products/:productId/duplicate',
        module: 'worker/catalogue',
        scenario: 'Duplicate product into fresh DRAFT copy with zero stock',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/worker/catalogue/products/${draftProductIds[i]}/duplicate`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              newProductCode: `RR-DUP-${suf}-${i}`,
              newName: `Bench Dup ${suf} ${i}`,
              newSlug: `bench-dup-${suf.toLowerCase()}-${i}`,
              copyVariants: false,
              copyMedia: false,
            });
          const id = res.body?.data?.id as string | undefined;
          if (id) {
            dupProductIds.push(id);
            createdProductIds.push(id);
          }
          return {
            res,
            verifyDb: async () => !!(id && (await prisma.product.findUnique({ where: { id } }))?.status === 'DRAFT'),
          };
        },
      });
      onBatchSave();
    }

    // 4. POST /api/v1/worker/catalogue/products/:productId/variants/generate
    const generatedVariants: Array<{ id: string; productId: string; version: number }> = [];
    if (progress['POST /api/v1/worker/catalogue/products/:productId/variants/generate']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/products/:productId/variants/generate'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/products/:productId/variants/generate',
        module: 'worker/catalogue',
        scenario: 'Generate SKUs and initial 3-pool zero-stock positions',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/worker/catalogue/products/${draftProductIds[i]}/variants/generate`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              combinations: [
                {
                  colorCode: colors[0].code,
                  sizeCode: sizes[0].code,
                  mrpPaise: 399900,
                  retailPricePaise: 329900,
                  weightGrams: 260,
                },
              ],
            });
          const first = res.body?.data?.[0];
          if (first) generatedVariants.push({ id: first.id, productId: draftProductIds[i], version: first.version });
          return {
            res,
            verifyDb: async () => (await prisma.productVariant.count({ where: { productId: draftProductIds[i] } })) >= 1,
          };
        },
      });
      onBatchSave();
    }

    while (generatedVariants.length < 5) {
      const idx = generatedVariants.length;
      const v = await prisma.productVariant.create({
        data: {
          productId: draftProductIds[idx],
          sku: `RR-BV-${suf}-${idx}`,
          color: colors[0].name,
          colorHex: colors[0].hexCode,
          size: sizes[0].code,
          mrpPaise: 399900,
          retailPricePaise: 329900,
          wholesalePricePaise: 160000,
          status: 'DRAFT',
        },
      });
      generatedVariants.push({ id: v.id, productId: draftProductIds[idx], version: v.version });
    }

    // 5. PATCH /api/v1/worker/catalogue/variants/:variantId (publish variants so product can publish)
    if (progress['PATCH /api/v1/worker/catalogue/variants/:variantId']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/variants/:variantId'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/variants/:variantId',
        module: 'worker/catalogue',
        scenario: 'Update variant status to PUBLISHED with optimistic lock',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const v = generatedVariants[i];
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/variants/${v.id}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ expectedVersion: v.version, status: 'PUBLISHED' });
          return {
            res,
            verifyDb: async () => (await prisma.productVariant.findUnique({ where: { id: v.id } }))?.status === 'PUBLISHED',
          };
        },
      });
      onBatchSave();
    }

    // 6. PATCH /api/v1/worker/catalogue/variants/:variantId/retail-price
    if (progress['PATCH /api/v1/worker/catalogue/variants/:variantId/retail-price']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/variants/:variantId/retail-price'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/variants/:variantId/retail-price',
        module: 'worker/catalogue',
        scenario: 'Update retail selling price and MRP with audit',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/variants/${generatedVariants[i].id}/retail-price`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ mrpPaise: 399900, retailPricePaise: 319900 });
          return {
            res,
            verifyDb: async () =>
              (await prisma.productVariant.findUnique({ where: { id: generatedVariants[i].id } }))?.retailPricePaise === 319900,
          };
        },
      });
      onBatchSave();
    }

    // 7. PUT /api/v1/worker/catalogue/variants/:variantId/wholesale-price
    if (progress['PUT /api/v1/worker/catalogue/variants/:variantId/wholesale-price']?.classification !== 'Successfully benchmarked') {
      progress['PUT /api/v1/worker/catalogue/variants/:variantId/wholesale-price'] = await runMeasuredEndpoint({
        method: 'PUT',
        route: '/api/v1/worker/catalogue/variants/:variantId/wholesale-price',
        module: 'worker/catalogue',
        scenario: 'Configure private wholesale pricing and volume tiers',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .put(`/api/v1/worker/catalogue/variants/${generatedVariants[i].id}/wholesale-price`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              wholesalePricePaise: 155000,
              tiers: [{ buyerTier: 'TIER_1', minQuantity: 20, unitPricePaise: 145000, isActive: true }],
            });
          return {
            res,
            verifyDb: async () =>
              (await prisma.productVariant.findUnique({ where: { id: generatedVariants[i].id } }))?.wholesalePricePaise === 155000,
          };
        },
      });
      onBatchSave();
    }

    // 8. POST /api/v1/worker/catalogue/products/:productId/media
    const uploadedMediaIds: string[] = [];
    if (progress['POST /api/v1/worker/catalogue/products/:productId/media']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/products/:productId/media'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/products/:productId/media',
        module: 'worker/catalogue',
        scenario: 'Upload image, validate magic bytes, and transcode to WebP',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post(`/api/v1/worker/catalogue/products/${draftProductIds[i]}/media`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .field('altText', `Bench Studio Image ${i}`)
            .field('isPrimary', 'true')
            .attach('file', imgBuf, { filename: `bench-${i}.jpg`, contentType: 'image/jpeg' });
          const mId = res.body?.data?.id as string | undefined;
          if (mId) uploadedMediaIds.push(mId);
          return {
            res,
            verifyDb: async () => !!(mId && (await prisma.productMedia.findUnique({ where: { id: mId } }))),
          };
        },
      });
      onBatchSave();
    }

    // 9. PATCH /api/v1/worker/catalogue/products/:productId/media/reorder
    if (progress['PATCH /api/v1/worker/catalogue/products/:productId/media/reorder']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/products/:productId/media/reorder'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/products/:productId/media/reorder',
        module: 'worker/catalogue',
        scenario: 'Reorder product gallery media items',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const pId = draftProductIds[i];
          const mId = uploadedMediaIds[i];
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/products/${pId}/media/reorder`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ mediaIds: [mId] });
          return { res };
        },
      });
      onBatchSave();
    }

    // 10. PATCH /api/v1/worker/catalogue/products/:productId/media/:mediaId
    if (progress['PATCH /api/v1/worker/catalogue/products/:productId/media/:mediaId']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/products/:productId/media/:mediaId'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/products/:productId/media/:mediaId',
        module: 'worker/catalogue',
        scenario: 'Update product media altText and metadata',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const pId = draftProductIds[i];
          const mId = uploadedMediaIds[i];
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/products/${pId}/media/${mId}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ altText: `Updated Alt Studio ${i}` });
          return {
            res,
            verifyDb: async () => (await prisma.productMedia.findUnique({ where: { id: mId } }))?.altText === `Updated Alt Studio ${i}`,
          };
        },
      });
      onBatchSave();
    }

    // 11. submit-approval -> publish -> unpublish -> archive -> delete (and delete media on dup copy!)
    if (progress['POST /api/v1/worker/catalogue/products/:productId/submit-approval']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/products/:productId/submit-approval'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/products/:productId/submit-approval',
        module: 'worker/catalogue',
        scenario: 'Submit ready product for catalog publication approval',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const pId = draftProductIds[i];
          const res = await request(app)
            .post(`/api/v1/worker/catalogue/products/${pId}/submit-approval`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () => (await prisma.product.findUnique({ where: { id: pId } }))?.status === 'PENDING_APPROVAL',
          };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/worker/catalogue/products/:productId/publish']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/products/:productId/publish'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/products/:productId/publish',
        module: 'worker/catalogue',
        scenario: 'Approve and publish product to storefront',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const pId = draftProductIds[i];
          const res = await request(app)
            .post(`/api/v1/worker/catalogue/products/${pId}/publish`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () => (await prisma.product.findUnique({ where: { id: pId } }))?.status === 'PUBLISHED',
          };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/worker/catalogue/products/:productId/unpublish']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/products/:productId/unpublish'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/products/:productId/unpublish',
        module: 'worker/catalogue',
        scenario: 'Unpublish live product from storefront',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const pId = draftProductIds[i];
          const res = await request(app)
            .post(`/api/v1/worker/catalogue/products/${pId}/unpublish`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () => (await prisma.product.findUnique({ where: { id: pId } }))?.status === 'UNPUBLISHED',
          };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/worker/catalogue/products/bulk']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/products/bulk'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/products/bulk',
        module: 'worker/catalogue',
        scenario: 'Bulk publish/unpublish catalog products with audit',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/worker/catalogue/products/bulk')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ productIds: [draftProductIds[i]], action: 'UNPUBLISH' });
          return { res };
        },
      });
      onBatchSave();
    }

    if (progress['POST /api/v1/worker/catalogue/products/:productId/archive']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/products/:productId/archive'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/products/:productId/archive',
        module: 'worker/catalogue',
        scenario: 'Archive product cleanly',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const pId = draftProductIds[i];
          const res = await request(app)
            .post(`/api/v1/worker/catalogue/products/${pId}/archive`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () => (await prisma.product.findUnique({ where: { id: pId } }))?.status === 'ARCHIVED',
          };
        },
      });
      onBatchSave();
    }

    // Delete media (from uploadedMediaIds[i])
    if (progress['DELETE /api/v1/worker/catalogue/products/:productId/media/:mediaId']?.classification !== 'Successfully benchmarked') {
      progress['DELETE /api/v1/worker/catalogue/products/:productId/media/:mediaId'] = await runMeasuredEndpoint({
        method: 'DELETE',
        route: '/api/v1/worker/catalogue/products/:productId/media/:mediaId',
        module: 'worker/catalogue',
        scenario: 'Remove product media record and safely orphan-check file',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .delete(`/api/v1/worker/catalogue/products/${draftProductIds[i]}/media/${uploadedMediaIds[i]}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () => !(await prisma.productMedia.findUnique({ where: { id: uploadedMediaIds[i] } })),
          };
        },
      });
      onBatchSave();
    }

    // Delete DRAFT duplicate products
    if (progress['DELETE /api/v1/worker/catalogue/products/:productId']?.classification !== 'Successfully benchmarked') {
      while (dupProductIds.length < 5) {
        const idx = dupProductIds.length;
        const p = await prisma.product.create({
          data: {
            productCode: `RR-DEL-${suf}-${idx}`,
            name: `Del Draft ${idx}`,
            slug: `del-draft-${suf.toLowerCase()}-${idx}`,
            categoryId: category.id,
            description: 'Temp draft for delete bench',
            status: 'DRAFT',
          },
        });
        dupProductIds.push(p.id);
      }
      progress['DELETE /api/v1/worker/catalogue/products/:productId'] = await runMeasuredEndpoint({
        method: 'DELETE',
        route: '/api/v1/worker/catalogue/products/:productId',
        module: 'worker/catalogue',
        scenario: 'Hard-delete unreferenced DRAFT product',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const pId = dupProductIds[i];
          const res = await request(app)
            .delete(`/api/v1/worker/catalogue/products/${pId}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token);
          return {
            res,
            verifyDb: async () => !(await prisma.product.findUnique({ where: { id: pId } })),
          };
        },
      });
      onBatchSave();
    }

    // 12. Categories POST & PATCH
    const catIds: string[] = [];
    if (progress['POST /api/v1/worker/catalogue/categories']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/categories'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/categories',
        module: 'worker/catalogue',
        scenario: 'Create product taxonomy category',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/worker/catalogue/categories')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ name: `Bench Cat ${suf} ${i}`, slug: `bench-cat-${suf.toLowerCase()}-${i}` });
          const id = res.body?.data?.id as string | undefined;
          if (id) {
            catIds.push(id);
            createdCategoryIds.push(id);
          }
          return { res, verifyDb: async () => !!(id && (await prisma.category.findUnique({ where: { id } }))) };
        },
      });
      onBatchSave();
    }
    // Ensure 5 temp categories exist for PATCH even if resumed
    while (catIds.length < 5) {
      const idx = catIds.length;
      const c = await prisma.category.create({
        data: { name: `Bench Cat FX ${suf} ${idx}`, slug: `bench-cat-fx-${suf.toLowerCase()}-${idx}` },
      });
      catIds.push(c.id);
      createdCategoryIds.push(c.id);
    }

    if (progress['PATCH /api/v1/worker/catalogue/categories/:categoryId']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/categories/:categoryId'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/categories/:categoryId',
        module: 'worker/catalogue',
        scenario: 'Update category description',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/categories/${catIds[i]}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ description: `Updated cat desc ${i}` });
          return { res };
        },
      });
      onBatchSave();
    }

    // 13. Colors & Sizes POST & PATCH status
    const colorIds: string[] = [];
    if (progress['POST /api/v1/worker/catalogue/attributes/colors']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/attributes/colors'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/attributes/colors',
        module: 'worker/catalogue',
        scenario: 'Create color swatch attribute',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/worker/catalogue/attributes/colors')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ code: `BC${suf.slice(0, 4)}${i}`, name: `Bench Color ${suf} ${i}`, hexCode: '#1A2B3C' });
          const id = res.body?.data?.id as string | undefined;
          if (id) {
            colorIds.push(id);
            createdColorIds.push(id);
          }
          return { res, verifyDb: async () => !!(id && (await prisma.productColorAttribute.findUnique({ where: { id } }))) };
        },
      });
      onBatchSave();
    }
    if (progress['PATCH /api/v1/worker/catalogue/attributes/colors/:colorId/status']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/attributes/colors/:colorId/status'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/attributes/colors/:colorId/status',
        module: 'worker/catalogue',
        scenario: 'Toggle color attribute status',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/attributes/colors/${colorIds[i]}/status`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ isActive: false });
          return { res };
        },
      });
      onBatchSave();
    }

    const sizeIds: string[] = [];
    if (progress['POST /api/v1/worker/catalogue/attributes/sizes']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/attributes/sizes'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/attributes/sizes',
        module: 'worker/catalogue',
        scenario: 'Create size attribute',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/worker/catalogue/attributes/sizes')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ code: `BSZ${suf}${i}`, displayLabel: `Bench Size ${i}`, categoryId: category.id });
          const id = res.body?.data?.id as string | undefined;
          if (id) {
            sizeIds.push(id);
            createdSizeIds.push(id);
          }
          return { res, verifyDb: async () => !!(id && (await prisma.productSizeAttribute.findUnique({ where: { id } }))) };
        },
      });
      onBatchSave();
    }
    if (progress['PATCH /api/v1/worker/catalogue/attributes/sizes/:sizeId/status']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/attributes/sizes/:sizeId/status'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/attributes/sizes/:sizeId/status',
        module: 'worker/catalogue',
        scenario: 'Toggle size attribute status',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/attributes/sizes/${sizeIds[i]}/status`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ isActive: false });
          return { res };
        },
      });
      onBatchSave();
    }

    // 14. Size Guides POST & PATCH
    const sgIds: string[] = [];
    if (progress['POST /api/v1/worker/catalogue/size-guides']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/size-guides'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/size-guides',
        module: 'worker/catalogue',
        scenario: 'Create garment size guide specification',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/worker/catalogue/size-guides')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              name: `Bench Size Guide ${suf} ${i}`,
              categoryId: catIds[i] || undefined,
              unit: 'INCHES',
              measurementsJson: [{ size: 'M', chest: 40, length: 29 }],
            });
          const id = res.body?.data?.id as string | undefined;
          if (id) {
            sgIds.push(id);
            createdSizeGuideIds.push(id);
          }
          return { res, verifyDb: async () => !!(id && (await prisma.sizeGuide.findUnique({ where: { id } }))) };
        },
      });
      onBatchSave();
    }
    if (progress['PATCH /api/v1/worker/catalogue/size-guides/:sizeGuideId']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/size-guides/:sizeGuideId'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/size-guides/:sizeGuideId',
        module: 'worker/catalogue',
        scenario: 'Update garment size guide measurements',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/size-guides/${sgIds[i]}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              name: `Bench Size Guide Updated ${suf} ${i}`,
              unit: 'CM',
              measurementsJson: [{ size: 'M', chest: 102, length: 74 }],
            });
          return { res };
        },
      });
      onBatchSave();
    }

    // 15. Collections POST, PATCH & PUT products
    const colIds: string[] = [];
    if (progress['POST /api/v1/worker/catalogue/collections']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/collections'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/collections',
        module: 'worker/catalogue',
        scenario: 'Create curated product collection',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/worker/catalogue/collections')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              name: `Bench Collection ${suf} ${i}`,
              slug: `bench-col-${suf.toLowerCase()}-${i}`,
              isPublished: false,
            });
          const id = res.body?.data?.id as string | undefined;
          if (id) {
            colIds.push(id);
            createdCollectionIds.push(id);
          }
          return { res, verifyDb: async () => !!(id && (await prisma.collection.findUnique({ where: { id } }))) };
        },
      });
      onBatchSave();
    }
    if (progress['PATCH /api/v1/worker/catalogue/collections/:collectionId']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/collections/:collectionId'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/collections/:collectionId',
        module: 'worker/catalogue',
        scenario: 'Update curated collection metadata',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/collections/${colIds[i]}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ description: `Curated seasonal drop ${i}` });
          return { res };
        },
      });
      onBatchSave();
    }
    if (progress['PUT /api/v1/worker/catalogue/collections/:collectionId/products']?.classification !== 'Successfully benchmarked') {
      progress['PUT /api/v1/worker/catalogue/collections/:collectionId/products'] = await runMeasuredEndpoint({
        method: 'PUT',
        route: '/api/v1/worker/catalogue/collections/:collectionId/products',
        module: 'worker/catalogue',
        scenario: 'Replace collection product assignments',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .put(`/api/v1/worker/catalogue/collections/${colIds[i]}/products`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ products: [{ productId: draftProductIds[i], sortOrder: 0 }] });
          return { res };
        },
      });
      onBatchSave();
    }

    // 16. PUT /api/v1/worker/catalogue/merchandising
    if (progress['PUT /api/v1/worker/catalogue/merchandising']?.classification !== 'Successfully benchmarked') {
      const origCfg = await request(app).get('/api/v1/worker/catalogue/merchandising').set('Cookie', ownerCookie);
      const origHeroTitle = origCfg.body?.data?.heroTitle || 'Refined Menswear for Every Occasion';
      progress['PUT /api/v1/worker/catalogue/merchandising'] = await runMeasuredEndpoint({
        method: 'PUT',
        route: '/api/v1/worker/catalogue/merchandising',
        module: 'worker/catalogue',
        scenario: 'Update storefront merchandising configuration',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async () => {
          const res = await request(app)
            .put('/api/v1/worker/catalogue/merchandising')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ heroTitle: origHeroTitle });
          return { res };
        },
      });
      onBatchSave();
    }

    // 17. Coupons POST & PATCH
    const cpnIds: string[] = [];
    if (progress['POST /api/v1/worker/catalogue/coupons']?.classification !== 'Successfully benchmarked') {
      progress['POST /api/v1/worker/catalogue/coupons'] = await runMeasuredEndpoint({
        method: 'POST',
        route: '/api/v1/worker/catalogue/coupons',
        module: 'worker/catalogue',
        scenario: 'Create promotional discount coupon',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 201,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .post('/api/v1/worker/catalogue/coupons')
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({
              code: `BENCHCPN${suf}${i}`,
              discountType: 'PERCENTAGE',
              discountValue: 10,
              minOrderValuePaise: 100000,
              usageLimit: 50,
            });
          const id = res.body?.data?.id as string | undefined;
          if (id) {
            cpnIds.push(id);
            createdCouponIds.push(id);
          }
          return { res, verifyDb: async () => !!(id && (await prisma.coupon.findUnique({ where: { id } }))) };
        },
      });
      onBatchSave();
    }
    if (progress['PATCH /api/v1/worker/catalogue/coupons/:couponId']?.classification !== 'Successfully benchmarked') {
      progress['PATCH /api/v1/worker/catalogue/coupons/:couponId'] = await runMeasuredEndpoint({
        method: 'PATCH',
        route: '/api/v1/worker/catalogue/coupons/:couponId',
        module: 'worker/catalogue',
        scenario: 'Update coupon configuration while preserving usageCount',
        authRole: 'WORKER (EMP-001)',
        expectedStatus: 200,
        sampleSize: 5,
        beforeBaselines,
        execIteration: async (i) => {
          const res = await request(app)
            .patch(`/api/v1/worker/catalogue/coupons/${cpnIds[i]}`)
            .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
            .set('X-CSRF-Token', csrf.token)
            .send({ discountValue: 15 });
          return {
            res,
            verifyDb: async () => (await prisma.coupon.findUnique({ where: { id: cpnIds[i] } }))?.discountValue === 15,
          };
        },
      });
      onBatchSave();
    }
  } finally {
    // Cleanup temporary catalog objects cleanly
    if (createdCollectionIds.length > 0) {
      await prisma.collectionProduct.deleteMany({ where: { collectionId: { in: createdCollectionIds } } });
      await prisma.collection.deleteMany({ where: { id: { in: createdCollectionIds } } });
    }
    if (createdCouponIds.length > 0) {
      await prisma.coupon.deleteMany({ where: { id: { in: createdCouponIds } } });
    }
    if (createdSizeGuideIds.length > 0) {
      await prisma.sizeGuide.deleteMany({ where: { id: { in: createdSizeGuideIds } } });
    }
    if (createdProductIds.length > 0) {
      await prisma.collectionProduct.deleteMany({ where: { productId: { in: createdProductIds } } });
      await prisma.productMedia.deleteMany({ where: { productId: { in: createdProductIds } } });
      await prisma.stockPosition.deleteMany({ where: { variant: { productId: { in: createdProductIds } } } });
      await prisma.wholesalePricing.deleteMany({ where: { variant: { productId: { in: createdProductIds } } } });
      await prisma.productVariant.deleteMany({ where: { productId: { in: createdProductIds } } });
      await prisma.product.deleteMany({ where: { id: { in: createdProductIds } } });
    }
    if (createdCategoryIds.length > 0) {
      await prisma.category.deleteMany({ where: { id: { in: createdCategoryIds } } });
    }
    if (createdColorIds.length > 0) {
      await prisma.productColorAttribute.deleteMany({ where: { id: { in: createdColorIds } } });
    }
    if (createdSizeIds.length > 0) {
      await prisma.productSizeAttribute.deleteMany({ where: { id: { in: createdSizeIds } } });
    }
  }
}
