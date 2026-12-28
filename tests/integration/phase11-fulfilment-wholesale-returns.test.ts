import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'crypto';
import { createApp } from '../../apps/api/src/app';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import { hashPassword } from '../../apps/api/src/lib/password';
import { prisma } from '../../apps/api/src/lib/prisma';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');
const CUST_PASSWORD = getPersonaPlaintextPassword('CUSTOMER');

describe('Phase 11 — Retail Fulfilment, Wholesale, COD, Logistics & Returns (Integration)', () => {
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
  let limitedCookie = '';
  let limitedWorkerId = '';
  let limitedRoleId = '';
  let customerId = '';
  let warehouseId = '';
  let variantId = '';
  let createdBuyerId = '';

  beforeAll(async () => {
    const csrf1 = await getCsrf();
    const loginRes = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', csrf1.cookie)
      .set('X-CSRF-Token', csrf1.token)
      .send({ identifier: 'EMP-001', password: OWNER_PASSWORD });
    expect(loginRes.status).toBe(200);
    ownerCookie = loginRes.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))!
      .split(';')[0];

    const csrf2 = await getCsrf();
    const custLogin = await request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', csrf2.cookie)
      .set('X-CSRF-Token', csrf2.token)
      .send({ email: 'arjun.sharma@example.com', password: CUST_PASSWORD });
    expect(custLogin.status).toBe(200);
    customerCookie = custLogin.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))!
      .split(';')[0];
    const cust = await prisma.customer.findUniqueOrThrow({ where: { email: 'arjun.sharma@example.com' } });
    customerId = cust.id;

    // Limited worker with FULFILMENT_READ only
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const readPerm = await prisma.permission.findUniqueOrThrow({ where: { code: 'FULFILMENT_READ' } });
    const role = await prisma.role.create({ data: { name: `P11_RO_${suffix}`, description: 'Read only fulfilment' } });
    limitedRoleId = role.id;
    await prisma.rolePermission.create({ data: { roleId: role.id, permissionId: readPerm.id } });
    const pwHash = await hashPassword('TestWorker#2026!');
    const worker = await prisma.worker.create({
      data: {
        employeeCode: `EMP-P11-${suffix}`,
        email: `p11.ro.${suffix.toLowerCase()}@riverridge.internal`,
        passwordHash: pwHash,
        fullName: 'P11 ReadOnly',
        department: 'Logistics',
      },
    });
    limitedWorkerId = worker.id;
    await prisma.workerRole.create({ data: { workerId: worker.id, roleId: role.id } });

    const csrf3 = await getCsrf();
    const roLogin = await request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', csrf3.cookie)
      .set('X-CSRF-Token', csrf3.token)
      .send({ identifier: worker.employeeCode, password: 'TestWorker#2026!' });
    limitedCookie = roLogin.headers['set-cookie']
      .find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))!
      .split(';')[0];

    const wh = await prisma.warehouse.findFirstOrThrow({ orderBy: { code: 'asc' } });
    warehouseId = wh.id;
    const pos = await prisma.stockPosition.findFirstOrThrow({
      where: { warehouseId, pool: 'WHOLESALE', available: { gte: 10 } },
    });
    variantId = pos.variantId;
  });

  afterAll(async () => {
    if (limitedWorkerId) {
      await prisma.session.deleteMany({ where: { workerId: limitedWorkerId } });
      await prisma.workerRole.deleteMany({ where: { workerId: limitedWorkerId } });
      await prisma.worker.deleteMany({ where: { id: limitedWorkerId } });
    }
    if (limitedRoleId) {
      await prisma.rolePermission.deleteMany({ where: { roleId: limitedRoleId } });
      await prisma.role.deleteMany({ where: { id: limitedRoleId } });
    }
    if (createdBuyerId) {
      await prisma.wholesaleOrder.deleteMany({ where: { buyerId: createdBuyerId } });
      await prisma.wholesaleBuyer.deleteMany({ where: { id: createdBuyerId } });
    }
  });

  it('01. Customer session cannot access worker fulfilment/wholesale/returns endpoints (401)', async () => {
    const r1 = await request(app).get('/api/v1/worker/fulfilment/orders').set('Cookie', customerCookie);
    expect(r1.status).toBe(401);
    const r2 = await request(app).get('/api/v1/worker/wholesale/orders').set('Cookie', customerCookie);
    expect(r2.status).toBe(401);
    const r3 = await request(app).get('/api/v1/worker/returns').set('Cookie', customerCookie);
    expect(r3.status).toBe(401);
  });

  it('02. Retail pick/pack preserves physical stock; dispatch deducts physical & committed once; COD & deliver work', async () => {
    // Create a fresh confirmed COD retail order with committed ONLINE stock
    const onlinePos = await prisma.stockPosition.findFirstOrThrow({
      where: { warehouseId, pool: 'ONLINE', available: { gte: 5 } },
      include: { variant: { include: { product: true } } },
    });
    const orderNumber = `ORD-P11-${randomUUID().slice(0, 6).toUpperCase()}`;
    const order = await prisma.retailOrder.create({
      data: {
        orderNumber,
        customerId,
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
    await prisma.$executeRaw`
      UPDATE stock_positions SET committed = committed + 1, available = available - 1 WHERE id = ${onlinePos.id}
    `;

    const beforePos = await prisma.stockPosition.findUniqueOrThrow({ where: { id: onlinePos.id } });

    // Limited worker cannot dispatch (403)
    const csrfLim = await getCsrf();
    const forbRes = await request(app)
      .post(`/api/v1/worker/fulfilment/orders/${order.id}/dispatch`)
      .set('Cookie', `${limitedCookie}; ${csrfLim.cookie}`)
      .set('X-CSRF-Token', csrfLim.token)
      .send({ warehouseId, carrierName: 'BlueDart', shippingMethod: 'STANDARD' });
    expect(forbRes.status).toBe(403);

    // Pick & Pack (physical on-hand MUST stay unchanged!)
    const csrf1 = await getCsrf();
    const packRes = await request(app)
      .post(`/api/v1/worker/fulfilment/orders/${order.id}/pick-pack`)
      .set('Cookie', `${ownerCookie}; ${csrf1.cookie}`)
      .set('X-CSRF-Token', csrf1.token)
      .send({ warehouseId, stage: 'PACKED' });
    expect(packRes.status).toBe(200);
    const afterPackPos = await prisma.stockPosition.findUniqueOrThrow({ where: { id: onlinePos.id } });
    expect(afterPackPos.saleableOnHand).toBe(beforePos.saleableOnHand);

    // Dispatch (deducts physical saleableOnHand -= 1 and committed -= 1)
    const csrf2 = await getCsrf();
    const dispRes = await request(app)
      .post(`/api/v1/worker/fulfilment/orders/${order.id}/dispatch`)
      .set('Cookie', `${ownerCookie}; ${csrf2.cookie}`)
      .set('X-CSRF-Token', csrf2.token)
      .send({ warehouseId, carrierName: 'BlueDart Express', shippingMethod: 'EXPRESS', idempotencyKey: `disp-${order.id}` });
    expect(dispRes.status).toBe(200);
    expect(dispRes.body.data.orderStatus).toBe('SHIPPED');
    const afterDispPos = await prisma.stockPosition.findUniqueOrThrow({ where: { id: onlinePos.id } });
    expect(afterDispPos.saleableOnHand).toBe(beforePos.saleableOnHand - 1);
    expect(afterDispPos.committed).toBe(beforePos.committed - 1);

    // Deliver shipment & Collect COD
    const shipmentId = dispRes.body.data.fulfilments[0].shipments[0].id;
    const csrf3 = await getCsrf();
    const delRes = await request(app)
      .post(`/api/v1/worker/fulfilment/shipments/${shipmentId}/deliver`)
      .set('Cookie', `${ownerCookie}; ${csrf3.cookie}`)
      .set('X-CSRF-Token', csrf3.token)
      .send({ location: 'Bengaluru', description: 'Delivered' });
    expect(delRes.status).toBe(200);

    const csrf4 = await getCsrf();
    const codRes = await request(app)
      .post(`/api/v1/worker/fulfilment/orders/${order.id}/cod-collect`)
      .set('Cookie', `${ownerCookie}; ${csrf4.cookie}`)
      .set('X-CSRF-Token', csrf4.token)
      .send({ amountPaise: order.totalAmountPaise });
    expect(codRes.status).toBe(200);
    expect(codRes.body.data.paymentStatus).toBe('PAID');
  });

  it('03. Wholesale buyer & bulk order commits WHOLESALE+SHARED stock, dispatches, and records payment', async () => {
    const suffix = randomUUID().slice(0, 5).toUpperCase();
    const csrf1 = await getCsrf();
    const buyerRes = await request(app)
      .post('/api/v1/worker/wholesale/buyers')
      .set('Cookie', `${ownerCookie}; ${csrf1.cookie}`)
      .set('X-CSRF-Token', csrf1.token)
      .send({
        buyerCode: `WB-P11-${suffix}`,
        businessName: `P11 Menswear Emporium ${suffix}`,
        contactName: 'Rohan Mehta',
        email: `rohan.${suffix.toLowerCase()}@example.in`,
        phone: '9876543210',
        billingAddress: '100 MG Road, Bengaluru',
        shippingAddress: '100 MG Road, Bengaluru',
        buyerTier: 'TIER_1',
      });
    expect(buyerRes.status).toBe(201);
    createdBuyerId = buyerRes.body.data.id;

    const csrf2 = await getCsrf();
    const ordRes = await request(app)
      .post('/api/v1/worker/wholesale/orders')
      .set('Cookie', `${ownerCookie}; ${csrf2.cookie}`)
      .set('X-CSRF-Token', csrf2.token)
      .send({ buyerId: createdBuyerId, items: [{ variantId, quantity: 2 }] });
    expect(ordRes.status).toBe(201);
    const wsOrderId = ordRes.body.data.id;

    const csrf3 = await getCsrf();
    const confRes = await request(app)
      .post(`/api/v1/worker/wholesale/orders/${wsOrderId}/confirm`)
      .set('Cookie', `${ownerCookie}; ${csrf3.cookie}`)
      .set('X-CSRF-Token', csrf3.token);
    expect(confRes.status).toBe(200);
    expect(confRes.body.data.orderStatus).toBe('CONFIRMED');

    const csrf4 = await getCsrf();
    const dispRes = await request(app)
      .post(`/api/v1/worker/wholesale/orders/${wsOrderId}/dispatch`)
      .set('Cookie', `${ownerCookie}; ${csrf4.cookie}`)
      .set('X-CSRF-Token', csrf4.token)
      .send({ warehouseId, carrierName: 'Riverridge Freight', shippingMethod: 'FREIGHT' });
    expect(dispRes.status).toBe(200);
    expect(dispRes.body.data.orderStatus).toBe('DISPATCHED');

    const csrf5 = await getCsrf();
    const payRes = await request(app)
      .post(`/api/v1/worker/wholesale/orders/${wsOrderId}/payment`)
      .set('Cookie', `${ownerCookie}; ${csrf5.cookie}`)
      .set('X-CSRF-Token', csrf5.token)
      .send({ amountPaise: dispRes.body.data.totalAmountPaise, reference: `UTR-${suffix}` });
    expect(payRes.status).toBe(200);
    expect(payRes.body.data.paymentStatus).toBe('PAID');
  });

  it('04. Return lifecycle: Approve -> Receive into Quarantine -> Inspect -> Simulated Refund', async () => {
    const order = await prisma.retailOrder.findFirstOrThrow({
      where: { orderStatus: 'DELIVERED', paymentStatus: 'PAID' },
      include: { items: true },
    });
    const item = order.items[0];
    const ret = await prisma.returnRequest.create({
      data: {
        returnNumber: `RET-P11-${randomUUID().slice(0, 6).toUpperCase()}`,
        retailOrderId: order.id,
        customerId: order.customerId,
        status: 'REQUESTED',
        returnType: 'RETURN_FOR_REFUND',
        reason: 'Size fit preference',
        items: {
          create: { orderItemId: item.id, quantity: 1, reason: 'Too loose' },
        },
      },
      include: { items: true },
    });

    const csrf1 = await getCsrf();
    const appRes = await request(app)
      .post(`/api/v1/worker/returns/${ret.id}/approve`)
      .set('Cookie', `${ownerCookie}; ${csrf1.cookie}`)
      .set('X-CSRF-Token', csrf1.token);
    expect(appRes.status).toBe(200);
    expect(appRes.body.data.status).toBe('APPROVED');

    const sharedBefore = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId, variantId: item.variantId, pool: 'SHARED' } },
    });

    // Receive into Quarantine (must increment quarantined, NOT available)
    const csrf2 = await getCsrf();
    const recRes = await request(app)
      .post(`/api/v1/worker/returns/${ret.id}/receive`)
      .set('Cookie', `${ownerCookie}; ${csrf2.cookie}`)
      .set('X-CSRF-Token', csrf2.token)
      .send({ warehouseId, receivedQuantity: 1 });
    expect(recRes.status).toBe(200);
    expect(recRes.body.data.status).toBe('RECEIVED');

    const sharedMid = await prisma.stockPosition.findUniqueOrThrow({ where: { id: sharedBefore.id } });
    expect(sharedMid.quarantined).toBe(sharedBefore.quarantined + 1);
    expect(sharedMid.available).toBe(sharedBefore.available);

    // Inspect -> Restock to SHARED
    const csrf3 = await getCsrf();
    const inspRes = await request(app)
      .post(`/api/v1/worker/returns/${ret.id}/inspect`)
      .set('Cookie', `${ownerCookie}; ${csrf3.cookie}`)
      .set('X-CSRF-Token', csrf3.token)
      .send({
        returnItemId: ret.items[0].id,
        restockApprovedQuantity: 1,
        damagedQuantity: 0,
        scrapQuantity: 0,
        disposition: 'RESTOCK_SHARED',
      });
    expect(inspRes.status).toBe(200);
    expect(inspRes.body.data.status).toBe('INSPECTED');

    // Execute Refund
    const csrf4 = await getCsrf();
    const refRes = await request(app)
      .post(`/api/v1/worker/returns/${ret.id}/refund`)
      .set('Cookie', `${ownerCookie}; ${csrf4.cookie}`)
      .set('X-CSRF-Token', csrf4.token)
      .send({ amountPaise: Math.min(item.unitPricePaise, order.totalAmountPaise), refundMethod: 'ORIGINAL_PAYMENT' });
    expect(refRes.status).toBe(200);
    expect(refRes.body.data.status).toBe('REFUNDED');
  });
});
