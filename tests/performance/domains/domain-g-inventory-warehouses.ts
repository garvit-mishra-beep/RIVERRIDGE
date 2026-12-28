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

export async function benchmarkDomainInventoryWarehouses(
  app: Express,
  ownerCookie: string,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void
): Promise<void> {
  const gwMuts = discoverAllEndpoints().filter(
    (e) => (e.module === 'worker/inventory' || e.module === 'worker/warehouses') && e.isMutation
  );
  if (gwMuts.every((e) => progress[`${e.method} ${e.path}`]?.classification === 'Successfully benchmarked')) {
    return;
  }
  const csrf = await getCsrf(app);
  const suf = randomUUID().slice(0, 6).toUpperCase();
  const whs = await prisma.warehouse.findMany({
    where: { isActive: true, stockPositions: { some: {} } },
    orderBy: { code: 'asc' },
    take: 2,
  });
  const wh1Id = whs[0].id;
  const wh2Id = whs[1].id;

  let pos = await prisma.stockPosition.findFirst({
    where: { warehouseId: wh1Id, pool: 'SHARED', available: { gte: 50 } },
  });
  if (!pos) {
    pos = await prisma.stockPosition.findFirstOrThrow({
      where: { warehouseId: wh1Id, pool: 'SHARED' },
    });
    pos = await prisma.stockPosition.update({
      where: { id: pos.id },
      data: { saleableOnHand: { increment: 100 }, available: { increment: 100 } },
    });
  }
  const variantId = pos.variantId;
  const stockId = pos.id;

  // --- WAREHOUSES (4 mutations) ---
  const createdWhIds: string[] = [];
  if (progress['POST /api/v1/worker/warehouses']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/warehouses'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/warehouses',
      module: 'worker/warehouses',
      scenario: 'Create new warehouse facility record',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/warehouses')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            code: `WH-B-${suf}-${i}`,
            name: `Bench Hub ${suf} ${i}`,
            address: 'Plot 42 Industrial Park',
            warehouseType: 'REGIONAL',
          });
        if (res.body?.data?.id) createdWhIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  while (createdWhIds.length < 5) {
    const w = await prisma.warehouse.create({
      data: {
        code: `WH-X-${suf}-${createdWhIds.length}`,
        name: `Bench WH X ${createdWhIds.length}`,
        address: 'Industrial Park',
        warehouseType: 'REGIONAL',
      },
    });
    createdWhIds.push(w.id);
  }

  if (progress['PATCH /api/v1/worker/warehouses/:id']?.classification !== 'Successfully benchmarked') {
    progress['PATCH /api/v1/worker/warehouses/:id'] = await runMeasuredEndpoint({
      method: 'PATCH',
      route: '/api/v1/worker/warehouses/:id',
      module: 'worker/warehouses',
      scenario: 'Update warehouse metadata',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .patch(`/api/v1/worker/warehouses/${createdWhIds[i]}`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ notes: `Updated bench notes ${i}` });
        return { res };
      },
    });
    onBatchSave();
  }

  const zoneIds: string[] = [];
  if (progress['POST /api/v1/worker/warehouses/:id/zones']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/warehouses/:id/zones'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/warehouses/:id/zones',
      module: 'worker/warehouses',
      scenario: 'Add storage rack/shelf/bin zone to warehouse',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/warehouses/${createdWhIds[i]}/zones`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            code: `ZN-${suf}-${i}`,
            name: `Zone ${i}`,
            zoneType: 'FINISHED_GOODS',
            rack: 'R1',
            shelf: 'S1',
            bin: `B${i}`,
          });
        if (res.body?.data?.id) zoneIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['PATCH /api/v1/worker/warehouses/zones/:zoneId']?.classification !== 'Successfully benchmarked') {
    progress['PATCH /api/v1/worker/warehouses/zones/:zoneId'] = await runMeasuredEndpoint({
      method: 'PATCH',
      route: '/api/v1/worker/warehouses/zones/:zoneId',
      module: 'worker/warehouses',
      scenario: 'Update warehouse storage zone capacity',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .patch(`/api/v1/worker/warehouses/zones/${zoneIds[i]}`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ capacityUnits: 500 });
        return { res };
      },
    });
    onBatchSave();
  }

  // --- INVENTORY THRESHOLD & POOLS (4 mutations) ---
  if (progress['PATCH /api/v1/worker/inventory/stock/:stockId/threshold']?.classification !== 'Successfully benchmarked') {
    const origThreshold = pos.lowStockThreshold;
    progress['PATCH /api/v1/worker/inventory/stock/:stockId/threshold'] = await runMeasuredEndpoint({
      method: 'PATCH',
      route: '/api/v1/worker/inventory/stock/:stockId/threshold',
      module: 'worker/inventory',
      scenario: 'Update SKU warehouse low-stock alert threshold',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async () => {
        const res = await request(app)
          .patch(`/api/v1/worker/inventory/stock/${stockId}/threshold`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ lowStockThreshold: origThreshold });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/pools/transfer']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/pools/transfer'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/pools/transfer',
      module: 'worker/inventory',
      scenario: 'Atomically move stock between SHARED and WHOLESALE pools',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/inventory/pools/transfer')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            warehouseId: wh1Id,
            variantId,
            sourcePool: i % 2 === 0 ? 'SHARED' : 'WHOLESALE',
            destPool: i % 2 === 0 ? 'WHOLESALE' : 'SHARED',
            quantity: 1,
            reason: `Pool bench ${i}`,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  // Reallocation requests (requireApproval: true) -> 5 approve, 5 reject
  const reqAppIds: string[] = [];
  const reqRejIds: string[] = [];
  for (let i = 0; i < 5; i++) {
    const rA = await request(app)
      .post('/api/v1/worker/inventory/pools/transfer')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        warehouseId: wh1Id,
        variantId,
        sourcePool: 'SHARED',
        destPool: 'ONLINE',
        quantity: 1,
        reason: `Realloc App ${i}`,
        requireApproval: true,
      });
    if (rA.body?.data?.request?.id) reqAppIds.push(rA.body.data.request.id);
    else if (rA.body?.data?.id) reqAppIds.push(rA.body.data.id);

    const rR = await request(app)
      .post('/api/v1/worker/inventory/pools/transfer')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        warehouseId: wh1Id,
        variantId,
        sourcePool: 'SHARED',
        destPool: 'WHOLESALE',
        quantity: 1,
        reason: `Realloc Rej ${i}`,
        requireApproval: true,
      });
    if (rR.body?.data?.request?.id) reqRejIds.push(rR.body.data.request.id);
    else if (rR.body?.data?.id) reqRejIds.push(rR.body.data.id);
  }

  if (progress['POST /api/v1/worker/inventory/reallocations/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/reallocations/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/reallocations/:id/approve',
      module: 'worker/inventory',
      scenario: 'Approve pending 3-pool stock reallocation request',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/reallocations/${reqAppIds[i]}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/reallocations/:id/reject']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/reallocations/:id/reject'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/reallocations/:id/reject',
      module: 'worker/inventory',
      scenario: 'Reject pending 3-pool stock reallocation request',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/reallocations/${reqRejIds[i]}/reject`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ rejectionReason: 'Preserve shared buffer' });
        return { res };
      },
    });
    onBatchSave();
  }

  // --- INTER-WAREHOUSE TRANSFERS (6 mutations: create, submit, approve, dispatch, receive, cancel) ---
  const transfers: Array<{ id: string; itemId: string }> = [];
  const cancelTransfers: string[] = [];
  for (let i = 0; i < 5; i++) {
    const cRes = await request(app)
      .post('/api/v1/worker/inventory/transfers')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        sourceWarehouseId: wh1Id,
        destWarehouseId: wh2Id,
        reason: `Cancel transfer fixture ${i}`,
        submitImmediately: false,
        items: [{ variantId, sourcePool: 'SHARED', destPool: 'SHARED', requestedQty: 1 }],
      });
    cancelTransfers.push(cRes.body.data.id);
  }

  if (progress['POST /api/v1/worker/inventory/transfers']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/transfers'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/transfers',
      module: 'worker/inventory',
      scenario: 'Create draft inter-warehouse transfer order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/inventory/transfers')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            sourceWarehouseId: wh1Id,
            destWarehouseId: wh2Id,
            reason: `Hub rebalancing ${i}`,
            submitImmediately: false,
            items: [{ variantId, sourcePool: 'SHARED', destPool: 'SHARED', requestedQty: 1 }],
          });
        if (res.body?.data?.id) transfers.push({ id: res.body.data.id, itemId: res.body.data.items[0].id });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/transfers/:id/submit']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/transfers/:id/submit'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/transfers/:id/submit',
      module: 'worker/inventory',
      scenario: 'Submit draft inter-warehouse transfer for approval',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/transfers/${transfers[i].id}/submit`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/transfers/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/transfers/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/transfers/:id/approve',
      module: 'worker/inventory',
      scenario: 'Approve submitted inter-warehouse transfer',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/transfers/${transfers[i].id}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/transfers/:id/dispatch']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/transfers/:id/dispatch'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/transfers/:id/dispatch',
      module: 'worker/inventory',
      scenario: 'Dispatch transfer and move stock into IN_TRANSIT conservation state',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/transfers/${transfers[i].id}/dispatch`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'IN_TRANSIT' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/transfers/:id/receive']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/transfers/:id/receive'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/transfers/:id/receive',
      module: 'worker/inventory',
      scenario: 'Receive IN_TRANSIT transfer into destination warehouse',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/transfers/${transfers[i].id}/receive`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ items: [{ transferItemId: transfers[i].itemId, receivedQty: 1, damagedQty: 0 }] });
        return { res, verifyDb: async () => res.body?.data?.status === 'COMPLETED' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/transfers/:id/cancel']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/transfers/:id/cancel'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/transfers/:id/cancel',
      module: 'worker/inventory',
      scenario: 'Cancel pre-dispatch inter-warehouse transfer',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/transfers/${cancelTransfers[i]}/cancel`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'CANCELLED' };
      },
    });
    onBatchSave();
  }

  // --- STOCK ADJUSTMENTS (4 mutations: create, approve, reject, reverse) ---
  const adjAppIds: string[] = [];
  const adjRejIds: string[] = [];
  for (let i = 0; i < 5; i++) {
    const rejReq = await request(app)
      .post('/api/v1/worker/inventory/adjustments')
      .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
      .set('X-CSRF-Token', csrf.token)
      .send({
        warehouseId: wh1Id,
        variantId,
        pool: 'SHARED',
        adjustmentType: 'INCREASE',
        quantityDelta: 1,
        reason: `Reject adj fixture ${i}`,
      });
    adjRejIds.push(rejReq.body.data.id);
  }

  if (progress['POST /api/v1/worker/inventory/adjustments']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/adjustments'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/adjustments',
      module: 'worker/inventory',
      scenario: 'Request finished goods stock adjustment',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/inventory/adjustments')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            warehouseId: wh1Id,
            variantId,
            pool: 'SHARED',
            adjustmentType: 'INCREASE',
            quantityDelta: 1,
            reason: `Bench adjustment ${i}`,
          });
        if (res.body?.data?.id) adjAppIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/adjustments/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/adjustments/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/adjustments/:id/approve',
      module: 'worker/inventory',
      scenario: 'Approve stock adjustment and post immutable ledger movement',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/adjustments/${adjAppIds[i]}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'APPLIED' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/adjustments/:id/reverse']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/adjustments/:id/reverse'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/adjustments/:id/reverse',
      module: 'worker/inventory',
      scenario: 'Post compensating reversal for applied stock adjustment',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/adjustments/${adjAppIds[i]}/reverse`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ reason: 'Compensating reversal bench' });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/adjustments/:id/reject']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/adjustments/:id/reject'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/adjustments/:id/reject',
      module: 'worker/inventory',
      scenario: 'Reject pending stock adjustment request',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/adjustments/${adjRejIds[i]}/reject`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ rejectionReason: 'Duplicate adjustment claim' });
        return { res, verifyDb: async () => res.body?.data?.status === 'REJECTED' };
      },
    });
    onBatchSave();
  }

  // --- STOCK COUNTS (4 mutations: create, items, submit, approve) ---
  const counts: Array<{ id: string; itemId: string; expectedQty: number }> = [];
  if (progress['POST /api/v1/worker/inventory/counts']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/counts'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/counts',
      module: 'worker/inventory',
      scenario: 'Initiate cycle stock count with cutoff snapshot',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async () => {
        const res = await request(app)
          .post('/api/v1/worker/inventory/counts')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ warehouseId: wh1Id, countType: 'CYCLE', variantIds: [variantId], pool: 'SHARED' });
        const it = res.body?.data?.items?.[0];
        if (res.body?.data?.id && it) {
          counts.push({ id: res.body.data.id, itemId: it.id, expectedQty: it.expectedQtyAtCutoff });
        }
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/counts/:id/items']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/counts/:id/items'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/counts/:id/items',
      module: 'worker/inventory',
      scenario: 'Record physical cycle count quantities',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/counts/${counts[i].id}/items`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ items: [{ countItemId: counts[i].itemId, countedQty: counts[i].expectedQty }] });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/counts/:id/submit']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/counts/:id/submit'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/counts/:id/submit',
      module: 'worker/inventory',
      scenario: 'Submit cycle stock count for reconciliation',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/counts/${counts[i].id}/submit`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'SUBMITTED' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/inventory/counts/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/inventory/counts/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/inventory/counts/:id/approve',
      module: 'worker/inventory',
      scenario: 'Approve and finalize stock count reconciliation',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/inventory/counts/${counts[i].id}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'APPROVED' };
      },
    });
    onBatchSave();
  }
}
