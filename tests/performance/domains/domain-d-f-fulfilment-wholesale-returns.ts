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

export async function benchmarkDomainFulfilmentWholesaleReturns(
  app: Express,
  ownerCookie: string,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void
): Promise<void> {
  const dfMuts = discoverAllEndpoints().filter(
    (e) =>
      (e.module === 'worker/fulfilment' || e.module === 'worker/wholesale' || e.module === 'worker/returns') &&
      e.isMutation
  );
  if (dfMuts.every((e) => progress[`${e.method} ${e.path}`]?.classification === 'Successfully benchmarked')) {
    return;
  }
  const csrf = await getCsrf(app);
  const suf = randomUUID().slice(0, 6).toUpperCase();
  const wh = await prisma.warehouse.findFirstOrThrow({
    where: { isActive: true, stockPositions: { some: { pool: 'ONLINE' } } },
    orderBy: { code: 'asc' },
  });
  const customer = await prisma.customer.findUniqueOrThrow({ where: { email: 'arjun.sharma@example.com' } });

  let onlinePos = await prisma.stockPosition.findFirst({
    where: { warehouseId: wh.id, pool: 'ONLINE', available: { gte: 25 } },
    include: { variant: { include: { product: true } } },
  });
  if (!onlinePos) {
    onlinePos = await prisma.stockPosition.findFirstOrThrow({
      where: { warehouseId: wh.id, pool: 'ONLINE' },
      include: { variant: { include: { product: true } } },
    });
    await prisma.stockPosition.update({
      where: { id: onlinePos.id },
      data: { saleableOnHand: { increment: 50 }, available: { increment: 50 } },
    });
  }
  let wsPos = await prisma.stockPosition.findFirst({
    where: { warehouseId: wh.id, pool: 'WHOLESALE', available: { gte: 25 } },
    include: { variant: { include: { product: true } } },
  });
  if (!wsPos) {
    wsPos = await prisma.stockPosition.findFirstOrThrow({
      where: { warehouseId: wh.id, pool: 'WHOLESALE' },
      include: { variant: { include: { product: true } } },
    });
    await prisma.stockPosition.update({
      where: { id: wsPos.id },
      data: { saleableOnHand: { increment: 50 }, available: { increment: 50 } },
    });
  }

  // 1. Create 5 COD CONFIRMED orders (dispatchable) + 5 CONFIRMED orders (cancellable)
  const dispOrders: Array<{ id: string; totalAmountPaise: number }> = [];
  const cancelOrders: string[] = [];

  for (let i = 0; i < 5; i++) {
    const o = await prisma.retailOrder.create({
      data: {
        orderNumber: `ORD-P18F-${suf}-${i}`,
        customerId: customer.id,
        orderStatus: 'CONFIRMED',
        paymentStatus: 'COD_PENDING',
        fulfilmentStatus: 'UNFULFILLED',
        subtotalPaise: onlinePos.variant.retailPricePaise,
        totalAmountPaise: onlinePos.variant.retailPricePaise,
        paymentMethod: 'COD',
        shippingAddressJson: { city: 'Bengaluru' },
        billingAddressJson: { city: 'Bengaluru' },
        confirmedAt: new Date(),
        items: {
          create: {
            variantId: onlinePos.variantId,
            productName: onlinePos.variant.product.name,
            sku: onlinePos.variant.sku,
            color: onlinePos.variant.color,
            size: onlinePos.variant.size,
            unitPricePaise: onlinePos.variant.retailPricePaise,
            quantity: 1,
            totalAmountPaise: onlinePos.variant.retailPricePaise,
          },
        },
      },
    });
    await prisma.$executeRaw`UPDATE stock_positions SET committed = committed + 1, available = available - 1 WHERE id = ${onlinePos.id}`;
    dispOrders.push({ id: o.id, totalAmountPaise: o.totalAmountPaise });

    const co = await prisma.retailOrder.create({
      data: {
        orderNumber: `ORD-P18C-${suf}-${i}`,
        customerId: customer.id,
        orderStatus: 'CONFIRMED',
        paymentStatus: 'COD_PENDING',
        fulfilmentStatus: 'UNFULFILLED',
        subtotalPaise: onlinePos.variant.retailPricePaise,
        totalAmountPaise: onlinePos.variant.retailPricePaise,
        paymentMethod: 'COD',
        shippingAddressJson: { city: 'Bengaluru' },
        billingAddressJson: { city: 'Bengaluru' },
        confirmedAt: new Date(),
        items: {
          create: {
            variantId: onlinePos.variantId,
            productName: onlinePos.variant.product.name,
            sku: onlinePos.variant.sku,
            color: onlinePos.variant.color,
            size: onlinePos.variant.size,
            unitPricePaise: onlinePos.variant.retailPricePaise,
            quantity: 1,
            totalAmountPaise: onlinePos.variant.retailPricePaise,
          },
        },
      },
    });
    cancelOrders.push(co.id);
  }

  // --- DOMAIN D: FULFILMENT (5 mutations) ---
  if (progress['POST /api/v1/worker/fulfilment/orders/:id/pick-pack']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/fulfilment/orders/:id/pick-pack'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/fulfilment/orders/:id/pick-pack',
      module: 'worker/fulfilment',
      scenario: 'Pick & pack retail order without premature physical stock deduction',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/fulfilment/orders/${dispOrders[i].id}/pick-pack`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ warehouseId: wh.id, stage: 'PACKED' });
        return { res };
      },
    });
    onBatchSave();
  }

  const shipmentIds: string[] = [];
  if (progress['POST /api/v1/worker/fulfilment/orders/:id/dispatch']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/fulfilment/orders/:id/dispatch'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/fulfilment/orders/:id/dispatch',
      module: 'worker/fulfilment',
      scenario: 'Dispatch packed retail order and deduct physical on-hand inventory once',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/fulfilment/orders/${dispOrders[i].id}/dispatch`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            warehouseId: wh.id,
            carrierName: 'BlueDart Express',
            shippingMethod: 'EXPRESS',
            idempotencyKey: `disp-${dispOrders[i].id}`,
          });
        const sid = res.body?.data?.fulfilments?.[0]?.shipments?.[0]?.id;
        if (sid) shipmentIds.push(sid);
        return { res, verifyDb: async () => res.body?.data?.orderStatus === 'SHIPPED' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/fulfilment/shipments/:shipmentId/deliver']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/fulfilment/shipments/:shipmentId/deliver'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/fulfilment/shipments/:shipmentId/deliver',
      module: 'worker/fulfilment',
      scenario: 'Mark retail shipment delivered with tracking event',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/fulfilment/shipments/${shipmentIds[i]}/deliver`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ location: 'Bengaluru', description: 'Delivered in bench' });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/fulfilment/orders/:id/cod-collect']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/fulfilment/orders/:id/cod-collect'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/fulfilment/orders/:id/cod-collect',
      module: 'worker/fulfilment',
      scenario: 'Record COD payment collection and reconcile financial settlement',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/fulfilment/orders/${dispOrders[i].id}/cod-collect`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ amountPaise: dispOrders[i].totalAmountPaise });
        return {
          res,
          verifyDb: async () => (await prisma.retailOrder.findUnique({ where: { id: dispOrders[i].id } }))?.paymentStatus === 'PAID',
        };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/fulfilment/orders/:id/cancel']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/fulfilment/orders/:id/cancel'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/fulfilment/orders/:id/cancel',
      module: 'worker/fulfilment',
      scenario: 'Worker cancellation of pre-dispatch retail order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/fulfilment/orders/${cancelOrders[i]}/cancel`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ reason: 'Stock discrepancy verification' });
        return {
          res,
          verifyDb: async () => (await prisma.retailOrder.findUnique({ where: { id: cancelOrders[i] } }))?.orderStatus === 'CANCELLED',
        };
      },
    });
    onBatchSave();
  }

  // --- DOMAIN E: WHOLESALE (6 mutations) ---
  const buyerIds: string[] = [];
  if (progress['POST /api/v1/worker/wholesale/buyers']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/wholesale/buyers'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/wholesale/buyers',
      module: 'worker/wholesale',
      scenario: 'Create B2B wholesale buyer account with credit terms',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/wholesale/buyers')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            buyerCode: `WB-B-${suf}-${i}`,
            businessName: `Bench Menswear B2B ${suf} ${i}`,
            contactName: 'Rohan Mehta',
            email: `wb.${suf.toLowerCase()}.${i}@example.in`,
            phone: '9876543210',
            billingAddress: '100 MG Road, Bengaluru',
            shippingAddress: '100 MG Road, Bengaluru',
            buyerTier: 'TIER_1',
          });
        if (res.body?.data?.id) buyerIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  while (buyerIds.length < 5) {
    const b = await prisma.wholesaleBuyer.create({
      data: {
        buyerCode: `WB-FX-${suf}-${buyerIds.length}`,
        businessName: `Bench B2B FX ${buyerIds.length}`,
        contactName: 'Rohan',
        email: `wbfx.${suf.toLowerCase()}.${buyerIds.length}@example.in`,
        phone: '9876543210',
        billingAddress: 'Bengaluru',
        shippingAddress: 'Bengaluru',
        buyerTier: 'TIER_1',
      },
    });
    buyerIds.push(b.id);
  }

  const wsOrders: Array<{ id: string; totalAmountPaise: number }> = [];
  if (progress['POST /api/v1/worker/wholesale/orders']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/wholesale/orders'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/wholesale/orders',
      module: 'worker/wholesale',
      scenario: 'Create draft wholesale B2B order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/wholesale/orders')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ buyerId: buyerIds[i], items: [{ variantId: wsPos.variantId, quantity: 2 }] });
        if (res.body?.data?.id) wsOrders.push({ id: res.body.data.id, totalAmountPaise: res.body.data.totalAmountPaise });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/wholesale/orders/:id/confirm']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/wholesale/orders/:id/confirm'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/wholesale/orders/:id/confirm',
      module: 'worker/wholesale',
      scenario: 'Confirm wholesale order and commit WHOLESALE/SHARED stock',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/wholesale/orders/${wsOrders[i].id}/confirm`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.orderStatus === 'CONFIRMED' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/wholesale/orders/:id/dispatch']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/wholesale/orders/:id/dispatch'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/wholesale/orders/:id/dispatch',
      module: 'worker/wholesale',
      scenario: 'Dispatch wholesale order and deduct physical on-hand stock',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/wholesale/orders/${wsOrders[i].id}/dispatch`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ warehouseId: wh.id, carrierName: 'Riverridge Freight', shippingMethod: 'FREIGHT' });
        if (res.body?.data?.totalAmountPaise) wsOrders[i].totalAmountPaise = res.body.data.totalAmountPaise;
        return { res, verifyDb: async () => res.body?.data?.orderStatus === 'DISPATCHED' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/wholesale/orders/:id/payment']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/wholesale/orders/:id/payment'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/wholesale/orders/:id/payment',
      module: 'worker/wholesale',
      scenario: 'Record B2B invoice payment against dispatched wholesale order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/wholesale/orders/${wsOrders[i].id}/payment`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ amountPaise: wsOrders[i].totalAmountPaise, reference: `UTR-${suf}-${i}` });
        return { res, verifyDb: async () => res.body?.data?.paymentStatus === 'PAID' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/wholesale/orders/:id/cancel']?.classification !== 'Successfully benchmarked') {
    const cancelWsIds: string[] = [];
    for (let i = 0; i < 5; i++) {
      const r = await request(app)
        .post('/api/v1/worker/wholesale/orders')
        .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
        .set('X-CSRF-Token', csrf.token)
        .send({ buyerId: buyerIds[i], items: [{ variantId: wsPos.variantId, quantity: 1 }] });
      cancelWsIds.push(r.body.data.id);
    }
    progress['POST /api/v1/worker/wholesale/orders/:id/cancel'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/wholesale/orders/:id/cancel',
      module: 'worker/wholesale',
      scenario: 'Cancel pre-dispatch wholesale order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/wholesale/orders/${cancelWsIds[i]}/cancel`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ reason: 'Buyer deferred order' });
        return { res, verifyDb: async () => res.body?.data?.orderStatus === 'CANCELLED' };
      },
    });
    onBatchSave();
  }

  // --- DOMAIN F (Worker Returns: 5 mutations: approve, receive, inspect, refund, reject) ---
  const retWorker = await prisma.worker.findUniqueOrThrow({ where: { employeeCode: 'EMP-001' } });
  const appReturns: Array<{ id: string; itemId: string }> = [];
  const rejReturns: string[] = [];

  for (let i = 0; i < 5; i++) {
    const unitPrice = onlinePos.variant.retailPricePaise;
    const retOrd = await prisma.retailOrder.create({
      data: {
        orderNumber: `ORD-P18RET-${suf}-${i}`,
        customerId: customer.id,
        orderStatus: 'DELIVERED',
        paymentStatus: 'PAID',
        fulfilmentStatus: 'FULFILLED',
        subtotalPaise: unitPrice * 4,
        totalAmountPaise: unitPrice * 4,
        paymentMethod: 'CARD',
        shippingAddressJson: { city: 'Mumbai', postalCode: '400001' },
        billingAddressJson: { city: 'Mumbai', postalCode: '400001' },
        confirmedAt: new Date(),
        items: {
          create: [
            {
              variantId: onlinePos.variantId,
              productName: onlinePos.variant.product.name,
              sku: onlinePos.variant.sku,
              color: onlinePos.variant.color,
              size: onlinePos.variant.size,
              unitPricePaise: unitPrice,
              quantity: 2,
              totalAmountPaise: unitPrice * 2,
              fulfilledQuantity: 2,
              returnedQuantity: 0,
            },
            {
              variantId: onlinePos.variantId,
              productName: onlinePos.variant.product.name,
              sku: onlinePos.variant.sku,
              color: onlinePos.variant.color,
              size: onlinePos.variant.size,
              unitPricePaise: unitPrice,
              quantity: 2,
              totalAmountPaise: unitPrice * 2,
              fulfilledQuantity: 2,
              returnedQuantity: 0,
            },
          ],
        },
      },
      include: { items: true },
    });

    const rApp = await prisma.returnRequest.create({
      data: {
        returnNumber: `RET-P18A-${suf}-${i}`,
        retailOrderId: retOrd.id,
        customerId: customer.id,
        status: 'REQUESTED',
        returnType: 'RETURN_FOR_REFUND',
        reason: 'Bench size check',
        items: { create: { orderItemId: retOrd.items[0].id, quantity: 1, reason: 'Fit' } },
      },
      include: { items: true },
    });
    appReturns.push({ id: rApp.id, itemId: rApp.items[0].id });

    const rRej = await prisma.returnRequest.create({
      data: {
        returnNumber: `RET-P18J-${suf}-${i}`,
        retailOrderId: retOrd.id,
        customerId: customer.id,
        status: 'REQUESTED',
        returnType: 'RETURN_FOR_REFUND',
        reason: 'Bench reject check',
        items: { create: { orderItemId: retOrd.items[1].id, quantity: 1, reason: 'Invalid claim' } },
      },
    });
    rejReturns.push(rRej.id);
  }

  if (progress['POST /api/v1/worker/returns/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/returns/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/returns/:id/approve',
      module: 'worker/returns',
      scenario: 'Approve customer return request',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/returns/${appReturns[i].id}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'APPROVED' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/returns/:id/reject']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/returns/:id/reject'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/returns/:id/reject',
      module: 'worker/returns',
      scenario: 'Reject ineligible return request',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/returns/${rejReturns[i]}/reject`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ rejectionReason: 'Past return window / missing tags' });
        return { res, verifyDb: async () => res.body?.data?.status === 'REJECTED' };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/returns/:id/receive']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/returns/:id/receive'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/returns/:id/receive',
      module: 'worker/returns',
      scenario: 'Receive return parcel into warehouse quarantine',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/returns/${appReturns[i].id}/receive`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ warehouseId: wh.id, receivedQuantity: 1 });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/returns/:id/inspect']?.classification !== 'Successfully benchmarked') {
    // If approve/receive were already marked benchmarked in a prior run, advance these fixtures to RECEIVED with quarantine stock
    for (let i = 0; i < appReturns.length; i++) {
      const cur = await prisma.returnRequest.findUnique({ where: { id: appReturns[i].id } });
      if (cur && cur.status !== 'RECEIVED') {
        await prisma.returnRequest.update({ where: { id: cur.id }, data: { status: 'RECEIVED' } });
        await prisma.returnReceipt.create({
          data: {
            receiptNumber: `RREC-P18-${suf}-${i}`,
            returnRequestId: cur.id,
            warehouseId: wh.id,
            receivedQuantity: 1,
            receivedByWorkerId: retWorker.id,
            quarantineStatus: 'QUARANTINED',
          },
        });
        await prisma.stockPosition.updateMany({
          where: { warehouseId: wh.id, variantId: onlinePos.variantId, pool: 'SHARED' },
          data: { quarantined: { increment: 1 } },
        });
      }
    }
    progress['POST /api/v1/worker/returns/:id/inspect'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/returns/:id/inspect',
      module: 'worker/returns',
      scenario: 'Inspect returned garment and restock/scrap disposition',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/returns/${appReturns[i].id}/inspect`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            returnItemId: appReturns[i].itemId,
            restockApprovedQuantity: 1,
            damagedQuantity: 0,
            scrapQuantity: 0,
            disposition: 'RESTOCK_SHARED',
          });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/returns/:id/refund']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/returns/:id/refund'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/returns/:id/refund',
      module: 'worker/returns',
      scenario: 'Execute simulated refund with idempotent financial record',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/returns/${appReturns[i].id}/refund`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            amountPaise: 10000,
            refundMethod: 'ORIGINAL_PAYMENT',
            idempotencyKey: `ref-${appReturns[i].id}`,
          });
        return { res };
      },
    });
    onBatchSave();
  }
}
