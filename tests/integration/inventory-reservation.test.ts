import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { ReservationService } from '../../apps/api/src/modules/inventory/reservation.service';
import { prisma } from '../../apps/api/src/lib/prisma';
import { closeDbPool } from '../../apps/api/src/lib/db';
import { randomUUID } from 'crypto';

describe('Phase 06 — 3-Pool Inventory & Stock Reservation Test Suite', () => {
  const reservationService = new ReservationService();
  let testVariantId: string;
  let warehouseId: string;

  beforeAll(async () => {
    // Find warehouse
    const warehouse = await prisma.warehouse.findFirst();
    if (!warehouse) throw new Error('Warehouse not found.');
    warehouseId = warehouse.id;

    // Create an isolated test variant to avoid mutating seeded product positions
    const product = await prisma.product.findFirst({ where: { status: 'PUBLISHED' } });
    if (!product) throw new Error('Published product not found.');

    const variant = await prisma.productVariant.create({
      data: {
        productId: product.id,
        sku: `TEST-RES-${Date.now()}`,
        color: 'Oxford Navy',
        colorHex: '#002147',
        size: '40R',
        mrpPaise: 499900,
        retailPricePaise: 499900,
        wholesalePricePaise: 250000,
        status: 'PUBLISHED',
      },
    });
    testVariantId = variant.id;

    // Create 3 distinct stock positions: ONLINE (3 units), SHARED (2 units), WHOLESALE (10 units)
    await prisma.stockPosition.createMany({
      data: [
        {
          warehouseId,
          variantId: testVariantId,
          pool: 'ONLINE',
          saleableOnHand: 3,
          reserved: 0,
          committed: 0,
          available: 3,
        },
        {
          warehouseId,
          variantId: testVariantId,
          pool: 'SHARED',
          saleableOnHand: 2,
          reserved: 0,
          committed: 0,
          available: 2,
        },
        {
          warehouseId,
          variantId: testVariantId,
          pool: 'WHOLESALE',
          saleableOnHand: 10,
          reserved: 0,
          committed: 0,
          available: 10,
        },
      ],
    });
  });

  afterAll(async () => {
    // Cleanup test data
    await prisma.stockMovement.deleteMany({ where: { variantId: testVariantId } });
    await prisma.stockReservation.deleteMany({ where: { variantId: testVariantId } });
    await prisma.stockPosition.deleteMany({ where: { variantId: testVariantId } });
    await prisma.productVariant.delete({ where: { id: testVariantId } });

    await prisma.$disconnect();
    await closeDbPool();
  });

  it('draws inventory from ONLINE pool first before consuming SHARED pool', async () => {
    const checkoutSessionId = randomUUID();

    // Reserve 4 units (should take 3 from ONLINE and 1 from SHARED)
    const reservations = await reservationService.reserveStock(checkoutSessionId, [
      { variantId: testVariantId, quantity: 4 },
    ]);

    expect(reservations.length).toBe(2);

    const onlineRes = reservations.find((r) => r.pool === 'ONLINE');
    const sharedRes = reservations.find((r) => r.pool === 'SHARED');

    expect(onlineRes).toBeDefined();
    expect(onlineRes!.quantity).toBe(3);

    expect(sharedRes).toBeDefined();
    expect(sharedRes!.quantity).toBe(1);

    // Verify stock positions in DB
    const onlinePos = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId, variantId: testVariantId, pool: 'ONLINE' } },
    });
    expect(onlinePos.available).toBe(0);
    expect(onlinePos.reserved).toBe(3);

    const sharedPos = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId, variantId: testVariantId, pool: 'SHARED' } },
    });
    expect(sharedPos.available).toBe(1);
    expect(sharedPos.reserved).toBe(1);

    // Verify WHOLESALE pool is untouched
    const wholesalePos = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId, variantId: testVariantId, pool: 'WHOLESALE' } },
    });
    expect(wholesalePos.available).toBe(10);
    expect(wholesalePos.reserved).toBe(0);

    // Verify StockMovements created
    const movements = await prisma.stockMovement.findMany({
      where: { variantId: testVariantId, movementType: 'RESERVATION' },
    });
    expect(movements.length).toBe(2);
  });

  it('strictly protects WHOLESALE pool: rejects reservation exceeding ONLINE + SHARED stock', async () => {
    const checkoutSessionId = randomUUID();

    // Currently: ONLINE has 0 available, SHARED has 1 available, WHOLESALE has 10 available.
    // Requesting 5 units should fail because retail checkout cannot consume WHOLESALE stock!
    await expect(
      reservationService.reserveStock(checkoutSessionId, [{ variantId: testVariantId, quantity: 5 }])
    ).rejects.toThrow(/Insufficient stock/);

    // Verify WHOLESALE pool remains 10 available
    const wholesalePos = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId, variantId: testVariantId, pool: 'WHOLESALE' } },
    });
    expect(wholesalePos.available).toBe(10);
  });

  it('releases reservations and restores stock availability upon cancellation or failure', async () => {
    // Release existing reservations from the previous test
    const pending = await prisma.stockReservation.findMany({
      where: { variantId: testVariantId, status: 'PENDING' },
    });

    for (const res of pending) {
      await reservationService.releaseReservation(res.id, 'TEST_CANCELLATION');
    }

    // Verify availability restored to 3 in ONLINE and 2 in SHARED
    const onlinePos = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId, variantId: testVariantId, pool: 'ONLINE' } },
    });
    expect(onlinePos.available).toBe(3);
    expect(onlinePos.reserved).toBe(0);

    const sharedPos = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId, variantId: testVariantId, pool: 'SHARED' } },
    });
    expect(sharedPos.available).toBe(2);
    expect(sharedPos.reserved).toBe(0);

    // Verify StockMovements recorded for release
    const releaseMovements = await prisma.stockMovement.findMany({
      where: { variantId: testVariantId, movementType: 'RESERVATION_RELEASE' },
    });
    expect(releaseMovements.length).toBe(2);
  });

  it('commits reservations atomically upon order confirmation without deducting on-hand stock', async () => {
    const checkoutSessionId = randomUUID();

    // 1. Reserve 2 units from ONLINE pool
    await reservationService.reserveStock(checkoutSessionId, [
      { variantId: testVariantId, quantity: 2 },
    ]);

    // 2. Commit reservations for a confirmed order
    const order = await prisma.retailOrder.create({
      data: {
        orderNumber: `TEST-ORD-${Date.now()}`,
        customerId: (await prisma.customer.findFirst())!.id,
        orderStatus: 'CONFIRMED',
        paymentStatus: 'PAID',
        paymentMethod: 'UPI',
        subtotalPaise: 499900,
        totalAmountPaise: 499900,
        shippingAddressJson: {},
        billingAddressJson: {},
      },
    });

    await prisma.$transaction(async (tx) => {
      await reservationService.commitReservationsForOrder(order.id, checkoutSessionId, tx);
    });

    // 3. Verify stock quantities:
    // reserved decreased from 2 to 0, committed increased to 2, saleableOnHand remains 3!
    const onlinePos = await prisma.stockPosition.findUniqueOrThrow({
      where: { warehouseId_variantId_pool: { warehouseId, variantId: testVariantId, pool: 'ONLINE' } },
    });

    expect(onlinePos.saleableOnHand).toBe(3); // Invariant: On-hand physical stock is NEVER deducted at checkout!
    expect(onlinePos.reserved).toBe(0);
    expect(onlinePos.committed).toBe(2);
    expect(onlinePos.available).toBe(1); // 3 - 0 - 2 = 1

    // 4. Verify StockMovement COMMITMENT recorded
    const commitMovements = await prisma.stockMovement.findMany({
      where: { variantId: testVariantId, movementType: 'COMMITMENT' },
    });
    expect(commitMovements.length).toBeGreaterThan(0);

    // Cleanup order
    await prisma.retailOrder.delete({ where: { id: order.id } });
  });
});
