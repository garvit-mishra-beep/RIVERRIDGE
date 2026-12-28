import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { prisma } from '../../../apps/api/src/lib/prisma';
import { discoverAllEndpoints, DiscoveredEndpoint } from '../api-inventory';
import {
  CompleteEndpointRecord,
  getCsrf,
  runMeasuredEndpoint,
} from '../benchmark-core';

export async function benchmarkAllReadEndpoints(
  app: Express,
  ownerCookie: string,
  customerCookie: string,
  customerId: string,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void
): Promise<void> {
  const gets = discoverAllEndpoints().filter((e) => e.method === 'GET');
  const pendingGets = gets.filter((ep) => progress[`${ep.method} ${ep.path}`]?.classification !== 'Successfully benchmarked');
  if (pendingGets.length === 0) return;

  // Prepare read fixtures cleanly outside measured request intervals
  const [
    product,
    variant,
    category,
    collection,
    order,
    retReq,
    refundRec,
    warehouse,
    stockPos,
    batch,
    po,
    supplier,
    material,
    boms,
    worker,
    role,
    wsOrder,
    transfer,
    count,
    run,
    roll,
    prodOrder,
  ] = await Promise.all([
    prisma.product.findFirst({ where: { status: 'PUBLISHED' }, select: { id: true, slug: true } }),
    prisma.productVariant.findFirst({
      where: { status: 'PUBLISHED', product: { status: 'PUBLISHED' }, stockPositions: { some: { pool: 'ONLINE', available: { gt: 2 } } } },
      select: { id: true, sku: true, productId: true },
    }),
    prisma.category.findFirst({ where: { isActive: true }, select: { id: true, slug: true } }),
    prisma.collection.findFirst({ where: { isPublished: true }, select: { id: true, slug: true } }),
    prisma.retailOrder.findFirst({ where: { customerId }, select: { id: true, orderNumber: true } }),
    prisma.returnRequest.findFirst({ where: { customerId }, select: { id: true, returnNumber: true } }),
    prisma.refundRecord.findFirst({ where: { retailOrder: { customerId } }, select: { id: true, refundNumber: true } }),
    prisma.warehouse.findFirst({ select: { id: true } }),
    prisma.stockPosition.findFirst({ select: { id: true } }),
    prisma.manufacturingBatch.findFirst({ select: { id: true } }),
    prisma.purchaseOrder.findFirst({ select: { id: true } }),
    prisma.supplier.findFirst({ select: { id: true } }),
    prisma.rawMaterial.findFirst({ select: { id: true } }),
    prisma.bOM.findMany({ include: { versions: { take: 2 } }, take: 2 }),
    prisma.worker.findFirst({ select: { id: true } }),
    prisma.role.findFirst({ select: { id: true } }),
    prisma.wholesaleOrder.findFirst({ select: { id: true } }),
    prisma.stockTransfer.findFirst({ select: { id: true } }),
    prisma.stockCount.findFirst({ select: { id: true } }),
    prisma.planningRun.findFirst({ select: { id: true } }),
    prisma.fabricRoll.findFirst({ select: { id: true, rollCode: true } }),
    prisma.productionOrder.findFirst({ select: { id: true } }),
  ]);

  // Ensure a real ProductMedia with valid on-disk WebP file exists for published product
  let mediaId = '';
  const existingMedia = await prisma.productMedia.findFirst({
    where: { product: { status: 'PUBLISHED' }, storageKey: { not: null } },
    select: { id: true, storageKey: true },
  });
  if (existingMedia) {
    mediaId = existingMedia.id;
  } else if (product) {
    const csrf = await getCsrf(app);
    const imgPath = path.resolve(__dirname, '../../../apps/storefront/public/images/prod-oxford-shirt.jpg');
    const imgBuf = fs.readFileSync(imgPath);
    const up = await request(app)
      .post(`/api/v1/worker/catalogue/products/${product.id}/media`)
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .field('altText', 'Benchmark Studio Oxford')
      .attach('file', imgBuf, { filename: 'bench-oxford.jpg', contentType: 'image/jpeg' });
    mediaId = up.body?.data?.id || '';
  }

  // Ensure a checkoutSessionId exists for customer
  let checkoutSessionId = '';
  if (variant) {
    const csrf = await getCsrf(app);
    await request(app)
      .post('/api/v1/customer/cart/items')
      .set('Cookie', `${customerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({ variantId: variant.id, quantity: 1 });
    const init = await request(app)
      .post('/api/v1/customer/checkout/initiate')
      .set('Cookie', `${customerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token);
    checkoutSessionId = init.body?.data?.checkoutId || '';
  }

  // Ensure returnNumber & refundNumber exist for customer
  let effectiveReturnNumber = retReq?.returnNumber || '';
  let effectiveReturnId = retReq?.id || '';
  let effectiveRefundNumber = refundRec?.refundNumber || '';

  if ((!effectiveReturnNumber || !effectiveRefundNumber) && order) {
    const ordItem = await prisma.orderItem.findFirst({ where: { retailOrderId: order.id } });
    if (ordItem && !effectiveReturnNumber) {
      const createdRet = await prisma.returnRequest.create({
        data: {
          returnNumber: `RET-P18R-${randomUUID().slice(0, 6).toUpperCase()}`,
          retailOrderId: order.id,
          customerId,
          status: 'REQUESTED',
          returnType: 'RETURN_FOR_REFUND',
          reason: 'Read benchmark fixture',
          items: { create: { orderItemId: ordItem.id, quantity: 1, reason: 'Fit check' } },
        },
      });
      effectiveReturnNumber = createdRet.returnNumber;
      effectiveReturnId = createdRet.id;
    }
    if (!effectiveRefundNumber) {
      const refSuf = randomUUID().slice(0, 6).toUpperCase();
      const createdRef = await prisma.refundRecord.create({
        data: {
          refundNumber: `REF-P18R-${refSuf}`,
          retailOrderId: order.id,
          returnRequestId: effectiveReturnId || null,
          amountPaise: 10000,
          refundMethod: 'ORIGINAL_PAYMENT',
          transactionReference: `TXN-P18R-${refSuf}`,
          status: 'COMPLETED',
          completedAt: new Date(),
        },
      });
      effectiveRefundNumber = createdRef.refundNumber;
    }
  }
  if (!effectiveReturnId) {
    const anyRet = await prisma.returnRequest.findFirst({ select: { id: true } });
    effectiveReturnId = anyRet?.id || '';
  }

  // BOM versions for compare
  const allBomVersions = await prisma.bOMVersion.findMany({ take: 2, select: { id: true } });
  const v1 = boms[0]?.versions?.[0]?.id || allBomVersions[0]?.id || '';
  const v2 = allBomVersions[1]?.id || v1;

  const fx = {
    productId: product?.id || '',
    productSlug: product?.slug || '',
    variantId: variant?.id || '',
    sku: variant?.sku || '',
    categorySlug: category?.slug || 'shirts',
    collectionId: collection?.id || '',
    collectionSlug: collection?.slug || 'sovereign',
    orderId: order?.id || '',
    orderNumber: order?.orderNumber || '',
    returnId: effectiveReturnId,
    returnNumber: effectiveReturnNumber,
    refundNumber: effectiveRefundNumber,
    warehouseId: warehouse?.id || '',
    stockId: stockPos?.id || '',
    batchId: batch?.id || '',
    poId: po?.id || '',
    supplierId: supplier?.id || '',
    materialId: material?.id || '',
    bomId: boms[0]?.id || '',
    bomVersionId: v1,
    v2,
    workerId: worker?.id || '',
    roleId: role?.id || '',
    wsOrderId: wsOrder?.id || '',
    transferId: transfer?.id || '',
    countId: count?.id || '',
    runId: run?.id || '',
    rollCode: roll?.rollCode || '',
    prodOrderId: prodOrder?.id || '',
    mediaId,
    checkoutSessionId,
  };

  function resolveGetUrl(ep: DiscoveredEndpoint): string {
    let p = ep.path;
    if (p.includes(':slug')) {
      p = p.includes('/collections/') ? p.replace(':slug', fx.collectionSlug) : p.replace(':slug', fx.productSlug);
    }
    if (p.includes(':sku')) p = p.replace(':sku', fx.sku);
    if (p.includes(':productId')) p = p.replace(':productId', fx.productId);
    if (p.includes(':variantId')) p = p.replace(':variantId', fx.variantId);
    if (p.includes(':collectionId')) p = p.replace(':collectionId', fx.collectionId);
    if (p.includes(':orderNumber')) p = p.replace(':orderNumber', fx.orderNumber);
    if (p.includes(':returnNumber')) p = p.replace(':returnNumber', fx.returnNumber);
    if (p.includes(':refundNumber')) p = p.replace(':refundNumber', fx.refundNumber);
    if (p.includes(':materialId')) p = p.replace(':materialId', fx.materialId);
    if (p.includes(':versionId')) p = p.replace(':versionId', fx.bomVersionId);
    if (p.includes(':rollCode')) p = p.replace(':rollCode', fx.rollCode);
    if (p.includes(':mediaId')) p = p.replace(':mediaId', fx.mediaId);
    if (p.includes(':checkoutSessionId')) p = p.replace(':checkoutSessionId', fx.checkoutSessionId);
    if (p.includes(':id')) {
      if (p.includes('/boms/')) p = p.replace(':id', fx.bomId);
      else if (p.includes('/batches/')) p = p.replace(':id', fx.batchId);
      else if (p.includes('/purchase-orders/')) p = p.replace(':id', fx.poId);
      else if (p.includes('/suppliers/')) p = p.replace(':id', fx.supplierId);
      else if (p.includes('/raw-materials/')) p = p.replace(':id', fx.materialId);
      else if (p.includes('/warehouses/')) p = p.replace(':id', fx.warehouseId);
      else if (p.includes('/stock/')) p = p.replace(':id', fx.stockId);
      else if (p.includes('/transfers/')) p = p.replace(':id', fx.transferId);
      else if (p.includes('/counts/')) p = p.replace(':id', fx.countId);
      else if (p.includes('/workers/')) p = p.replace(':id', fx.workerId);
      else if (p.includes('/wholesale/orders/')) p = p.replace(':id', fx.wsOrderId);
      else if (p.includes('/fulfilment/orders/')) p = p.replace(':id', fx.orderId);
      else if (p.includes('/planning/orders/')) p = p.replace(':id', fx.prodOrderId);
      else if (p.includes('/mes/orders/')) p = p.replace(':id', fx.prodOrderId);
      else if (p.includes('/returns/')) p = p.replace(':id', fx.returnId);
    }

    // Query params for query-requiring GET endpoints
    if (p === '/api/v1/public/catalog/search' || p === '/api/v1/public/search') p += '?q=shirt';
    else if (p === '/api/v1/public/catalog/search/suggestions' || p === '/api/v1/public/search/suggestions') p += '?q=sh';
    else if (p === '/api/v1/worker/dashboard/search') p += '?q=RR';
    else if (p === '/api/v1/worker/engineering/boms/compare') p += `?v1=${fx.bomVersionId}&v2=${fx.v2}`;
    else if (p === '/api/v1/worker/engineering/bom-versions/' + fx.bomVersionId + '/explode') p += '?quantity=10';

    return p;
  }

  for (const ep of pendingGets) {
    const key = `${ep.method} ${ep.path}`;

    const targetUrl = resolveGetUrl(ep);
    const cookie = ep.audience === 'WORKER' ? ownerCookie : ep.audience === 'CUSTOMER' ? customerCookie : '';
    const authRole = ep.audience === 'WORKER' ? 'WORKER (EMP-001)' : ep.audience === 'CUSTOMER' ? 'CUSTOMER (arjun.sharma)' : 'PUBLIC';

    const rec = await runMeasuredEndpoint({
      method: ep.method,
      route: ep.path,
      module: ep.module,
      scenario: `Read ${ep.path}`,
      authRole,
      expectedStatus: 200,
      sampleSize: 20,
      beforeBaselines,
      execIteration: async () => {
        const req = request(app).get(targetUrl);
        if (cookie) req.set('Cookie', cookie);
        const res = await req;
        return { res };
      },
    });
    progress[key] = rec;
    onBatchSave();
  }
}
