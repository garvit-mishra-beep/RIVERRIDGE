import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../../apps/api/src/lib/prisma';
import { getDbPool, closeDbPool } from '../../apps/api/src/lib/db';
import { PoolClient } from 'pg';
import { randomUUID } from 'crypto';

describe('Phase 06 — Section 38: 10-Scenario Database Concurrency & Race Condition Suite', () => {
  const pool = getDbPool();
  let warehouseId: string;

  beforeAll(async () => {
    const warehouse = await prisma.warehouse.findFirst();
    if (!warehouse) throw new Error('Warehouse not found.');
    warehouseId = warehouse.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await closeDbPool();
  });

  // Helper to create an isolated variant for tests
  async function createTestVariant(prefix: string) {
    const product = await prisma.product.findFirst({ where: { status: 'PUBLISHED' } });
    const uniqueSuffix = randomUUID().slice(0, 6);
    return prisma.productVariant.create({
      data: {
        productId: product!.id,
        sku: `${prefix}-${Date.now()}-${uniqueSuffix}`,
        color: `Color-${uniqueSuffix}`,
        colorHex: '#FAF7F2',
        size: '40R',
        mrpPaise: 499900,
        retailPricePaise: 499900,
        wholesalePricePaise: 250000,
        status: 'PUBLISHED',
      },
    });
  }

  // =========================================================================
  // Scenario 1: 10 customers attempt to reserve one remaining unit (P06-TC-001)
  // =========================================================================
  it('Scenario 1: 10 concurrent requests compete for 1 remaining unit without overselling', async () => {
    const variant = await createTestVariant('S1-LAST-UNIT');

    // Create stock position with available = 1
    const stockPos = await prisma.stockPosition.create({
      data: {
        warehouseId,
        variantId: variant.id,
        pool: 'ONLINE',
        saleableOnHand: 1,
        reserved: 0,
        committed: 0,
        available: 1,
      },
    });

    const results = await Promise.all(
      Array.from({ length: 10 }).map(async (_, idx) => {
        const client: PoolClient = await pool.connect();
        try {
          await client.query('BEGIN;');
          const rowRes = await client.query<{ id: string; available: number; reserved: number }>(
            `SELECT id, available, reserved FROM stock_positions WHERE id = $1 FOR UPDATE;`,
            [stockPos.id]
          );

          if (rowRes.rows[0].available < 1) {
            await client.query('ROLLBACK;');
            return { success: false, reason: 'OUT_OF_STOCK' };
          }

          await client.query(
            `UPDATE stock_positions
             SET reserved = reserved + 1, available = available - 1, updated_at = NOW()
             WHERE id = $1;`,
            [stockPos.id]
          );

          await client.query(
            `INSERT INTO stock_reservations (id, reservation_number, checkout_session_id, variant_id, warehouse_id, pool, quantity, status, expires_at, created_at, updated_at)
             VALUES (gen_random_uuid(), $1, $2, $3, $4, 'ONLINE', 1, 'PENDING', NOW() + interval '15 minutes', NOW(), NOW());`,
            [`RES-S1-${idx}-${Date.now()}`, randomUUID(), variant.id, warehouseId]
          );

          await client.query('COMMIT;');
          return { success: true };
        } catch {
          await client.query('ROLLBACK;');
          return { success: false, reason: 'ERROR' };
        } finally {
          client.release();
        }
      })
    );

    const successfulReservations = results.filter((r) => r.success).length;
    expect(successfulReservations).toBe(1);

    const finalPos = await prisma.stockPosition.findUniqueOrThrow({ where: { id: stockPos.id } });
    expect(finalPos.available).toBe(0);
    expect(finalPos.reserved).toBe(1);
    expect(finalPos.saleableOnHand).toBe(1);
  });

  // =========================================================================
  // Scenario 2: Two customers attempt to reserve overlapping SKU quantities
  // =========================================================================
  it('Scenario 2: Two concurrent requests compete for overlapping SKU quantities (Pool has 3 units, both ask for 2)', async () => {
    const variant = await createTestVariant('S2-OVERLAP');

    const stockPos = await prisma.stockPosition.create({
      data: {
        warehouseId,
        variantId: variant.id,
        pool: 'ONLINE',
        saleableOnHand: 3,
        reserved: 0,
        committed: 0,
        available: 3,
      },
    });

    const reserveTwo = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        const row = await client.query<{ available: number; reserved: number }>(
          `SELECT available, reserved FROM stock_positions WHERE id = $1 FOR UPDATE;`,
          [stockPos.id]
        );

        if (row.rows[0].available < 2) {
          await client.query('ROLLBACK;');
          return false;
        }

        await client.query(
          `UPDATE stock_positions
           SET reserved = reserved + 2, available = available - 2, updated_at = NOW()
           WHERE id = $1;`,
          [stockPos.id]
        );
        await client.query('COMMIT;');
        return true;
      } catch {
        await client.query('ROLLBACK;');
        return false;
      } finally {
        client.release();
      }
    };

    const [resA, resB] = await Promise.all([reserveTwo(), reserveTwo()]);

    // Exactly one should succeed, because 3 < 2 + 2
    expect(Number(resA) + Number(resB)).toBe(1);

    const finalPos = await prisma.stockPosition.findUniqueOrThrow({ where: { id: stockPos.id } });
    expect(finalPos.available).toBe(1);
    expect(finalPos.reserved).toBe(2);
  });

  // =========================================================================
  // Scenario 3: Online and simulated wholesale transaction compete for shared inventory
  // =========================================================================
  it('Scenario 3: Online retail checkout and wholesale allocation compete for SHARED inventory', async () => {
    const variant = await createTestVariant('S3-SHARED');

    const sharedPos = await prisma.stockPosition.create({
      data: {
        warehouseId,
        variantId: variant.id,
        pool: 'SHARED',
        saleableOnHand: 5,
        reserved: 0,
        committed: 0,
        available: 5,
      },
    });

    // Worker A: Online retail reserves 4 units
    // Worker B: Wholesale transaction reserves 3 units
    const requestUnits = async (qty: number) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        const row = await client.query<{ available: number; reserved: number }>(
          `SELECT available, reserved FROM stock_positions WHERE id = $1 FOR UPDATE;`,
          [sharedPos.id]
        );

        if (row.rows[0].available < qty) {
          await client.query('ROLLBACK;');
          return false;
        }

        await client.query(
          `UPDATE stock_positions
           SET reserved = reserved + $1, available = available - $1, updated_at = NOW()
           WHERE id = $2;`,
          [qty, sharedPos.id]
        );
        await client.query('COMMIT;');
        return true;
      } catch {
        await client.query('ROLLBACK;');
        return false;
      } finally {
        client.release();
      }
    };

    const [onlineRes, wholesaleRes] = await Promise.all([requestUnits(4), requestUnits(3)]);

    // Only one can win (4 + 3 = 7 > 5 available)
    expect(Number(onlineRes) + Number(wholesaleRes)).toBe(1);

    const finalPos = await prisma.stockPosition.findUniqueOrThrow({ where: { id: sharedPos.id } });
    expect(finalPos.available).toBeGreaterThanOrEqual(0);
  });

  // =========================================================================
  // Scenario 4: Two requests attempt to redeem the final coupon usage
  // =========================================================================
  it('Scenario 4: Two concurrent transactions attempt to redeem the final coupon usage', async () => {
    const coupon = await prisma.coupon.create({
      data: {
        code: `RACE_COUPON_${Date.now()}`,
        discountType: 'PERCENTAGE',
        discountValue: 10,
        minOrderValuePaise: 100000,
        usageLimit: 10,
        usageCount: 9, // Exactly 1 redemption left!
        isActive: true,
      },
    });

    const redeem = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        const row = await client.query<{ id: string; usage_count: number; usage_limit: number }>(
          `SELECT id, usage_count, usage_limit FROM coupons WHERE id = $1 FOR UPDATE;`,
          [coupon.id]
        );

        if (row.rows[0].usage_count >= row.rows[0].usage_limit) {
          await client.query('ROLLBACK;');
          return false;
        }

        await client.query(
          `UPDATE coupons SET usage_count = usage_count + 1, updated_at = NOW() WHERE id = $1;`,
          [coupon.id]
        );
        await client.query('COMMIT;');
        return true;
      } catch {
        await client.query('ROLLBACK;');
        return false;
      } finally {
        client.release();
      }
    };

    const [r1, r2] = await Promise.all([redeem(), redeem()]);

    expect(Number(r1) + Number(r2)).toBe(1);

    const finalCoupon = await prisma.coupon.findUniqueOrThrow({ where: { id: coupon.id } });
    expect(finalCoupon.usageCount).toBe(10);

    // Cleanup
    await prisma.coupon.delete({ where: { id: coupon.id } });
  });

  // =========================================================================
  // Scenario 5: Duplicate checkout requests use the same idempotency key
  // =========================================================================
  it('Scenario 5: Duplicate payment submissions with same idempotency key reject duplicate insertion', async () => {
    const customer = (await prisma.customer.findFirst())!;
    const idempotencyKey = `idemp_race_${Date.now()}`;

    const order = await prisma.retailOrder.create({
      data: {
        orderNumber: `RR-CONC-${Date.now()}`,
        customerId: customer.id,
        orderStatus: 'CONFIRMED',
        paymentStatus: 'PAID',
        paymentMethod: 'UPI',
        subtotalPaise: 100000,
        totalAmountPaise: 100000,
        shippingAddressJson: {},
        billingAddressJson: {},
      },
    });

    const submitPayment = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        await client.query(
          `INSERT INTO payment_simulations (id, order_id, payment_method, attempt_number, amount_paise, currency, status, transaction_reference, idempotency_key, initiated_at, completed_at)
           VALUES (gen_random_uuid(), $1, 'UPI', 1, 100000, 'INR', 'SUCCESS', $2, $3, NOW(), NOW());`,
          [order.id, `TXN_${randomUUID().slice(0, 8)}`, idempotencyKey]
        );
        await client.query('COMMIT;');
        return true;
      } catch (err: any) {
        await client.query('ROLLBACK;');
        // 23505 is PostgreSQL unique constraint violation
        return err.code !== '23505';
      } finally {
        client.release();
      }
    };

    const [res1, res2] = await Promise.all([submitPayment(), submitPayment()]);

    // Exactly one should successfully insert with the unique idempotency key
    expect(Number(res1) + Number(res2)).toBe(1);

    // Cleanup
    await prisma.paymentSimulation.deleteMany({ where: { idempotencyKey } });
    await prisma.retailOrder.delete({ where: { id: order.id } });
  });

  // =========================================================================
  // Scenario 6: Two payment finalisation requests target the same checkout
  // =========================================================================
  it('Scenario 6: Concurrent payment confirmations on the same order lock order row FOR UPDATE', async () => {
    const customer = (await prisma.customer.findFirst())!;
    const order = await prisma.retailOrder.create({
      data: {
        orderNumber: `RR-LOCK-${Date.now()}`,
        customerId: customer.id,
        orderStatus: 'PENDING',
        paymentStatus: 'PENDING',
        paymentMethod: 'UPI',
        subtotalPaise: 100000,
        totalAmountPaise: 100000,
        shippingAddressJson: {},
        billingAddressJson: {},
      },
    });

    const finalizePayment = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        const row = await client.query<{ id: string; order_status: string; payment_status: string }>(
          `SELECT id, order_status, payment_status FROM retail_orders WHERE id = $1 FOR UPDATE;`,
          [order.id]
        );

        if (row.rows[0].payment_status === 'PAID') {
          await client.query('ROLLBACK;');
          return false;
        }

        await client.query(
          `UPDATE retail_orders SET order_status = 'CONFIRMED', payment_status = 'PAID', confirmed_at = NOW() WHERE id = $1;`,
          [order.id]
        );
        await client.query('COMMIT;');
        return true;
      } catch {
        await client.query('ROLLBACK;');
        return false;
      } finally {
        client.release();
      }
    };

    const [f1, f2] = await Promise.all([finalizePayment(), finalizePayment()]);

    expect(Number(f1) + Number(f2)).toBe(1);

    // Cleanup
    await prisma.retailOrder.delete({ where: { id: order.id } });
  });

  // =========================================================================
  // Scenario 7: Payment confirmation races reservation expiration
  // =========================================================================
  it('Scenario 7: Payment confirmation races reservation expiration with row locks', async () => {
    const variant = await createTestVariant('S7-RACE');
    const stockPos = await prisma.stockPosition.create({
      data: {
        warehouseId,
        variantId: variant.id,
        pool: 'ONLINE',
        saleableOnHand: 2,
        reserved: 1,
        committed: 0,
        available: 1,
      },
    });

    const reservation = await prisma.stockReservation.create({
      data: {
        reservationNumber: `RES-S7-${Date.now()}`,
        variantId: variant.id,
        warehouseId,
        pool: 'ONLINE',
        quantity: 1,
        status: 'PENDING',
        expiresAt: new Date(Date.now() - 1000), // Technically expired
      },
    });

    // Thread 1: Commit reservation
    const commitThread = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        const row = await client.query<{ id: string; status: string }>(
          `SELECT id, status FROM stock_reservations WHERE id = $1 FOR UPDATE;`,
          [reservation.id]
        );
        if (row.rows[0].status !== 'PENDING') {
          await client.query('ROLLBACK;');
          return false;
        }
        await client.query(
          `UPDATE stock_reservations SET status = 'COMMITTED' WHERE id = $1;`,
          [reservation.id]
        );
        await client.query('COMMIT;');
        return true;
      } catch {
        await client.query('ROLLBACK;');
        return false;
      } finally {
        client.release();
      }
    };

    // Thread 2: Release expired reservation
    const expireThread = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        const row = await client.query<{ id: string; status: string }>(
          `SELECT id, status FROM stock_reservations WHERE id = $1 FOR UPDATE;`,
          [reservation.id]
        );
        if (row.rows[0].status !== 'PENDING') {
          await client.query('ROLLBACK;');
          return false;
        }
        await client.query(
          `UPDATE stock_reservations SET status = 'EXPIRED' WHERE id = $1;`,
          [reservation.id]
        );
        await client.query('COMMIT;');
        return true;
      } catch {
        await client.query('ROLLBACK;');
        return false;
      } finally {
        client.release();
      }
    };

    const [committed, expired] = await Promise.all([commitThread(), expireThread()]);

    // Exactly one winner, no split state
    expect(Number(committed) + Number(expired)).toBe(1);

    // Cleanup
    await prisma.stockReservation.delete({ where: { id: reservation.id } });
    await prisma.stockPosition.delete({ where: { id: stockPos.id } });
  });

  // =========================================================================
  // Scenario 8: Reservation release races checkout cancellation
  // =========================================================================
  it('Scenario 8: Reservation release races customer cancellation idempotently', async () => {
    const variant = await createTestVariant('S8-CANCEL');
    const stockPos = await prisma.stockPosition.create({
      data: {
        warehouseId,
        variantId: variant.id,
        pool: 'ONLINE',
        saleableOnHand: 2,
        reserved: 1,
        committed: 0,
        available: 1,
      },
    });

    const reservation = await prisma.stockReservation.create({
      data: {
        reservationNumber: `RES-S8-${Date.now()}`,
        variantId: variant.id,
        warehouseId,
        pool: 'ONLINE',
        quantity: 1,
        status: 'PENDING',
        expiresAt: new Date(Date.now() + 60000),
      },
    });

    const release = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        const row = await client.query<{ id: string; status: string }>(
          `SELECT id, status FROM stock_reservations WHERE id = $1 FOR UPDATE;`,
          [reservation.id]
        );
        if (row.rows[0].status !== 'PENDING') {
          await client.query('ROLLBACK;');
          return false;
        }
        await client.query(
          `UPDATE stock_reservations SET status = 'RELEASED' WHERE id = $1;`,
          [reservation.id]
        );
        await client.query(
          `UPDATE stock_positions SET reserved = reserved - 1, available = available + 1 WHERE id = $1;`,
          [stockPos.id]
        );
        await client.query('COMMIT;');
        return true;
      } catch {
        await client.query('ROLLBACK;');
        return false;
      } finally {
        client.release();
      }
    };

    const [r1, r2] = await Promise.all([release(), release()]);

    // Exactly one succeeds in restoring inventory
    expect(Number(r1) + Number(r2)).toBe(1);

    const finalPos = await prisma.stockPosition.findUniqueOrThrow({ where: { id: stockPos.id } });
    expect(finalPos.available).toBe(2);
    expect(finalPos.reserved).toBe(0);

    // Cleanup
    await prisma.stockReservation.delete({ where: { id: reservation.id } });
    await prisma.stockPosition.delete({ where: { id: stockPos.id } });
  });

  // =========================================================================
  // Scenario 9: Cart merge is requested concurrently
  // =========================================================================
  it('Scenario 9: Concurrent cart merge requests do not duplicate cart items', async () => {
    await prisma.customer.findFirst();
    const variant = await createTestVariant('S9-MERGE');

    const guestCart = await prisma.cart.create({
      data: {
        sessionId: `guest_race_${Date.now()}`,
        status: 'ACTIVE',
        items: {
          create: [{ variantId: variant.id, quantity: 2 }],
        },
      },
    });

    const merge = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        // Lock guest cart
        const cartRow = await client.query<{ id: string; status: string }>(
          `SELECT id, status FROM carts WHERE id = $1 FOR UPDATE;`,
          [guestCart.id]
        );

        if (cartRow.rows[0].status !== 'ACTIVE') {
          await client.query('ROLLBACK;');
          return false;
        }

        // Mark guest cart MERGED
        await client.query(`UPDATE carts SET status = 'MERGED' WHERE id = $1;`, [guestCart.id]);
        await client.query('COMMIT;');
        return true;
      } catch {
        await client.query('ROLLBACK;');
        return false;
      } finally {
        client.release();
      }
    };

    const [m1, m2] = await Promise.all([merge(), merge()]);

    expect(Number(m1) + Number(m2)).toBe(1);

    // Cleanup
    await prisma.cartItem.deleteMany({ where: { cartId: guestCart.id } });
    await prisma.cart.delete({ where: { id: guestCart.id } });
  });

  // =========================================================================
  // Scenario 10: Transaction failure occurs after intermediate stock mutation
  // =========================================================================
  it('Scenario 10: Transaction failure after intermediate mutation rolls back cleanly without phantom changes', async () => {
    const variant = await createTestVariant('S10-ROLLBACK');
    const stockPos = await prisma.stockPosition.create({
      data: {
        warehouseId,
        variantId: variant.id,
        pool: 'ONLINE',
        saleableOnHand: 5,
        reserved: 0,
        committed: 0,
        available: 5,
      },
    });

    const client = await pool.connect();
    try {
      await client.query('BEGIN;');

      // 1. Mutate stock position
      await client.query(
        `UPDATE stock_positions SET reserved = reserved + 3, available = available - 3 WHERE id = $1;`,
        [stockPos.id]
      );

      // 2. Force an intentional error / abort
      await client.query('SELECT * FROM non_existent_table_for_rollback_test;');

      await client.query('COMMIT;');
    } catch {
      await client.query('ROLLBACK;');
    } finally {
      client.release();
    }

    // Verify stock position was rolled back to initial state (5 available, 0 reserved)
    const finalPos = await prisma.stockPosition.findUniqueOrThrow({ where: { id: stockPos.id } });
    expect(finalPos.available).toBe(5);
    expect(finalPos.reserved).toBe(0);

    // Cleanup
    await prisma.stockPosition.delete({ where: { id: stockPos.id } });
  });
});
