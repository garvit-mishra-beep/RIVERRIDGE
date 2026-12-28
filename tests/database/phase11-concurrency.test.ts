import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'crypto';
import { prisma } from '../../apps/api/src/lib/prisma';
import { fulfilmentService } from '../../apps/api/src/modules/fulfilment/fulfilment.service';
import { wholesaleService } from '../../apps/api/src/modules/wholesale/wholesale.service';
import { afterSalesService } from '../../apps/api/src/modules/after-sales/after-sales.service';

describe('Phase 11 — Fulfilment, Wholesale & Refund Concurrency (PostgreSQL)', () => {
  let workerId = '';
  let warehouseId = '';
  let customerId = '';

  beforeAll(async () => {
    const w = await prisma.worker.findUniqueOrThrow({ where: { employeeCode: 'EMP-001' } });
    workerId = w.id;
    const wh = await prisma.warehouse.findFirstOrThrow({ orderBy: { code: 'asc' } });
    warehouseId = wh.id;
    const c = await prisma.customer.findUniqueOrThrow({ where: { email: 'arjun.sharma@example.com' } });
    customerId = c.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('C01: Concurrent retail dispatch attempts execute once only (no double stock deduction)', async () => {
    const pos = await prisma.stockPosition.findFirstOrThrow({
      where: { warehouseId, pool: 'ONLINE', available: { gte: 5 } },
      include: { variant: { include: { product: true } } },
    });
    const order = await prisma.retailOrder.create({
      data: {
        orderNumber: `ORD-C11-${randomUUID().slice(0, 6).toUpperCase()}`,
        customerId,
        orderStatus: 'CONFIRMED',
        paymentStatus: 'PAID',
        fulfilmentStatus: 'UNFULFILLED',
        subtotalPaise: pos.variant.retailPricePaise,
        totalAmountPaise: pos.variant.retailPricePaise,
        paymentMethod: 'UPI',
        shippingAddressJson: { city: 'Bengaluru' },
        billingAddressJson: { city: 'Bengaluru' },
        confirmedAt: new Date(),
        items: {
          create: {
            variantId: pos.variantId,
            productName: pos.variant.product.name,
            sku: pos.variant.sku,
            color: pos.variant.color,
            size: pos.variant.size,
            unitPricePaise: pos.variant.retailPricePaise,
            quantity: 1,
            totalAmountPaise: pos.variant.retailPricePaise,
          },
        },
      },
    });
    await prisma.$executeRaw`
      UPDATE stock_positions SET committed = committed + 1, available = available - 1 WHERE id = ${pos.id}
    `;
    const before = await prisma.stockPosition.findUniqueOrThrow({ where: { id: pos.id } });

    const res = await Promise.allSettled([
      fulfilmentService.dispatchRetailOrder(workerId, order.id, {
        warehouseId,
        carrierName: 'BlueDart',
        shippingMethod: 'STANDARD',
      }),
      fulfilmentService.dispatchRetailOrder(workerId, order.id, {
        warehouseId,
        carrierName: 'Delhivery',
        shippingMethod: 'STANDARD',
      }),
    ]);
    expect(res.filter((r) => r.status === 'fulfilled')).toHaveLength(1);

    const after = await prisma.stockPosition.findUniqueOrThrow({ where: { id: pos.id } });
    expect(after.saleableOnHand).toBe(before.saleableOnHand - 1);
  });

  it('C02: Concurrent refund execution on same return executes once only', async () => {
    const order = await prisma.retailOrder.findFirstOrThrow({
      where: { orderStatus: 'DELIVERED', paymentStatus: 'PAID' },
      include: { items: true },
    });
    const ret = await prisma.returnRequest.create({
      data: {
        returnNumber: `RET-C11-${randomUUID().slice(0, 6).toUpperCase()}`,
        retailOrderId: order.id,
        customerId: order.customerId,
        status: 'INSPECTED',
        returnType: 'RETURN_FOR_REFUND',
        reason: 'Concurrent refund guard',
        items: { create: { orderItemId: order.items[0].id, quantity: 1, reason: 'Test' } },
      },
    });

    const res = await Promise.allSettled([
      afterSalesService.executeRefund(workerId, ret.id, { amountPaise: 50000 }),
      afterSalesService.executeRefund(workerId, ret.id, { amountPaise: 50000 }),
    ]);
    expect(res.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('C03: Wholesale order confirmation never steals ONLINE-only stock', async () => {
    const buyer = await prisma.wholesaleBuyer.findFirstOrThrow();
    const pos = await prisma.stockPosition.findFirstOrThrow({
      where: { warehouseId, pool: 'ONLINE', available: { gte: 5 } },
    });
    const wsTotal = await prisma.stockPosition.aggregate({
      where: { variantId: pos.variantId, pool: { in: ['WHOLESALE', 'SHARED'] } },
      _sum: { available: true },
    });
    const tooMuch = (wsTotal._sum.available ?? 0) + 1;
    const ord = await wholesaleService.createOrder(workerId, {
      buyerId: buyer.id,
      items: [{ variantId: pos.variantId, quantity: tooMuch }],
    });
    await expect(wholesaleService.confirmOrder(workerId, ord.id)).rejects.toThrow(/INSUFFICIENT|Insufficient/i);
    await wholesaleService.cancelOrder(workerId, ord.id, 'Cleanup');
  });
});
