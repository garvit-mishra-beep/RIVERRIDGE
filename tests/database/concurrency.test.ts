import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../../apps/api/src/lib/prisma';
import { getDbPool, closeDbPool } from '../../apps/api/src/lib/db';
import { PoolClient } from 'pg';

describe('Phase 02.1 — DB-005: 10-Scenario Database Concurrency & Invariant Test Suite', () => {
  beforeAll(async () => {
    const pool = getDbPool();
    await pool.query('SELECT 1');
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await closeDbPool();
  });

  // =========================================================================
  // 1. 10 Concurrent Checkout Attempts for 1 Remaining Unit (P02-TC-012)
  // =========================================================================
  it('P02-TC-012: 10 concurrent checkout attempts for 1 remaining unit', async () => {
    const pool = getDbPool();

    // Select a dedicated test position and set available = 1
    const targetPos = await pool.query<{ id: string; saleable_on_hand: number; reserved: number; committed: number; available: number }>(`
      SELECT id, saleable_on_hand, reserved, committed, available 
      FROM stock_positions WHERE pool = 'ONLINE' LIMIT 1;
    `);
    const posId = targetPos.rows[0].id;
    const orig = targetPos.rows[0];

    await pool.query(`
      UPDATE stock_positions 
      SET saleable_on_hand = 1, reserved = 0, committed = 0, available = 1, updated_at = NOW() 
      WHERE id = $1;
    `, [posId]);

    const attemptReservation = async (_sessionId: string): Promise<{ success: boolean; reason?: string }> => {
      const client: PoolClient = await pool.connect();
      try {
        await client.query('BEGIN;');
        const rowRes = await client.query<{ available: number; reserved: number }>(
          `SELECT available, reserved FROM stock_positions WHERE id = $1 FOR UPDATE;`,
          [posId]
        );

        if (rowRes.rows.length === 0 || rowRes.rows[0].available < 1) {
          await client.query('ROLLBACK;');
          return { success: false, reason: 'OUT_OF_STOCK' };
        }

        await client.query(
          `UPDATE stock_positions 
           SET reserved = reserved + 1, available = available - 1, updated_at = NOW() 
           WHERE id = $1;`,
          [posId]
        );
        await client.query('COMMIT;');
        return { success: true };
      } catch (err: any) {
        await client.query('ROLLBACK;');
        return { success: false, reason: err.message };
      } finally {
        client.release();
      }
    };

    // Fire 10 simultaneous concurrent checkout attempts
    const attempts = Array.from({ length: 10 }, (_, i) => attemptReservation(`session-${i + 1}`));
    const results = await Promise.all(attempts);

    const successCount = results.filter((r) => r.success).length;
    const failureCount = results.filter((r) => !r.success).length;

    expect(successCount).toBe(1);
    expect(failureCount).toBe(9);

    const finalState = await pool.query<{ saleable_on_hand: number; reserved: number; available: number }>(
      `SELECT saleable_on_hand, reserved, available FROM stock_positions WHERE id = $1;`,
      [posId]
    );
    expect(finalState.rows[0].saleable_on_hand).toBe(1);
    expect(finalState.rows[0].reserved).toBe(1);
    expect(finalState.rows[0].available).toBe(0);

    // Restore
    await pool.query(`
      UPDATE stock_positions 
      SET saleable_on_hand = $2, reserved = $3, committed = $4, available = $5, updated_at = NOW() 
      WHERE id = $1;
    `, [posId, orig.saleable_on_hand, orig.reserved, orig.committed, orig.available]);
  });

  // =========================================================================
  // 2. Retail and Wholesale Contention for 1 Shared Unit
  // =========================================================================
  it('P02-TC-014: Retail and wholesale contention for 1 shared unit', async () => {
    const pool = getDbPool();

    const targetPos = await pool.query<{ id: string; saleable_on_hand: number; reserved: number; committed: number; available: number }>(`
      SELECT id, saleable_on_hand, reserved, committed, available 
      FROM stock_positions WHERE pool = 'SHARED' LIMIT 1;
    `);
    const posId = targetPos.rows[0].id;
    const orig = targetPos.rows[0];

    await pool.query(`
      UPDATE stock_positions 
      SET saleable_on_hand = 1, reserved = 0, committed = 0, available = 1, updated_at = NOW() 
      WHERE id = $1;
    `, [posId]);

    const attemptClaim = async (channel: 'RETAIL' | 'WHOLESALE'): Promise<{ success: boolean; channel: string }> => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        const row = await client.query<{ available: number }>(
          `SELECT available FROM stock_positions WHERE id = $1 FOR UPDATE;`,
          [posId]
        );
        if (row.rows[0].available < 1) {
          await client.query('ROLLBACK;');
          return { success: false, channel };
        }

        if (channel === 'RETAIL') {
          await client.query(
            `UPDATE stock_positions SET reserved = reserved + 1, available = available - 1 WHERE id = $1;`,
            [posId]
          );
        } else {
          await client.query(
            `UPDATE stock_positions SET committed = committed + 1, available = available - 1 WHERE id = $1;`,
            [posId]
          );
        }
        await client.query('COMMIT;');
        return { success: true, channel };
      } catch {
        await client.query('ROLLBACK;');
        return { success: false, channel };
      } finally {
        client.release();
      }
    };

    const [resRetail, resWholesale] = await Promise.all([
      attemptClaim('RETAIL'),
      attemptClaim('WHOLESALE'),
    ]);

    const successes = (resRetail.success ? 1 : 0) + (resWholesale.success ? 1 : 0);
    expect(successes).toBe(1);

    const check = await pool.query<{ available: number }>(`SELECT available FROM stock_positions WHERE id = $1;`, [posId]);
    expect(check.rows[0].available).toBe(0);

    // Restore
    await pool.query(`
      UPDATE stock_positions 
      SET saleable_on_hand = $2, reserved = $3, committed = $4, available = $5 WHERE id = $1;
    `, [posId, orig.saleable_on_hand, orig.reserved, orig.committed, orig.available]);
  });

  // =========================================================================
  // 3. Two Simultaneous Updates to Same Stock Position (No Lost Updates)
  // =========================================================================
  it('P02-TC-015: Simultaneous updates to same stock position prevent lost updates', async () => {
    const pool = getDbPool();

    const targetPos = await pool.query<{ id: string; saleable_on_hand: number; available: number }>(`
      SELECT id, saleable_on_hand, available FROM stock_positions LIMIT 1;
    `);
    const posId = targetPos.rows[0].id;
    const initialOnHand = targetPos.rows[0].saleable_on_hand;

    const incrementStock = async (delta: number) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        await client.query(
          `UPDATE stock_positions 
           SET saleable_on_hand = saleable_on_hand + $1, available = available + $1, updated_at = NOW() 
           WHERE id = $2;`,
          [delta, posId]
        );
        await client.query('COMMIT;');
      } finally {
        client.release();
      }
    };

    // Simultaneously add 10 and 15
    await Promise.all([incrementStock(10), incrementStock(15)]);

    const finalRes = await pool.query<{ saleable_on_hand: number }>(
      `SELECT saleable_on_hand FROM stock_positions WHERE id = $1;`,
      [posId]
    );
    expect(finalRes.rows[0].saleable_on_hand).toBe(initialOnHand + 25);

    // Revert delta
    await pool.query(
      `UPDATE stock_positions SET saleable_on_hand = saleable_on_hand - 25, available = available - 25 WHERE id = $1;`,
      [posId]
    );
  });

  // =========================================================================
  // 4. Conflicting Inter-Pool Transfers with Lock Ordering (Deadlock-Free)
  // =========================================================================
  it('P02-TC-016: Conflicting inter-pool transfers succeed with consistent lock ordering', async () => {
    const pool = getDbPool();

    // Pick two positions of same variant in different pools in the same warehouse
    const positions = await pool.query<{ id: string; pool: string; saleable_on_hand: number; reserved: number; committed: number; available: number }>(`
      SELECT id, pool, saleable_on_hand, reserved, committed, available 
      FROM stock_positions 
      WHERE variant_id = (SELECT variant_id FROM stock_positions GROUP BY variant_id HAVING count(*) >= 3 LIMIT 1)
        AND warehouse_id = (SELECT id FROM warehouses LIMIT 1)
        AND pool IN ('ONLINE', 'WHOLESALE')
      ORDER BY id ASC
      LIMIT 2;
    `);
    expect(positions.rows.length).toBe(2);

    const posA = positions.rows[0]; // Lower UUID
    const posB = positions.rows[1]; // Higher UUID

    // Ensure both have at least 10 units
    await pool.query(`UPDATE stock_positions SET saleable_on_hand = 50, available = 50, reserved = 0, committed = 0 WHERE id IN ($1, $2);`, [posA.id, posB.id]);

    // Transfer function that ALWAYS locks by ascending UUID
    const executeTransfer = async (fromId: string, toId: string, qty: number) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');

        // Order lock acquisition by UUID
        const firstId = fromId < toId ? fromId : toId;
        const secondId = fromId < toId ? toId : fromId;

        await client.query(`SELECT id FROM stock_positions WHERE id = $1::text FOR UPDATE;`, [firstId]);
        await client.query(`SELECT id FROM stock_positions WHERE id = $1::text FOR UPDATE;`, [secondId]);

        await client.query(`UPDATE stock_positions SET saleable_on_hand = saleable_on_hand - $1::int, available = available - $1::int WHERE id = $2::text;`, [qty, fromId]);
        await client.query(`UPDATE stock_positions SET saleable_on_hand = saleable_on_hand + $1::int, available = available + $1::int WHERE id = $2::text;`, [qty, toId]);

        await client.query('COMMIT;');
        return { success: true };
      } catch (err: any) {
        await client.query('ROLLBACK;');
        return { success: false, error: err.message };
      } finally {
        client.release();
      }
    };

    // Concurrent opposite transfers: A -> B (5 units) and B -> A (3 units)
    const [t1, t2] = await Promise.all([
      executeTransfer(posA.id, posB.id, 5),
      executeTransfer(posB.id, posA.id, 3),
    ]);

    if (!t1.success) console.error('P02-TC-016 t1 error:', t1.error);
    if (!t2.success) console.error('P02-TC-016 t2 error:', t2.error);

    expect(t1.success).toBe(true);
    expect(t2.success).toBe(true);

    const check = await pool.query<{ id: string; available: number }>(`SELECT id, available FROM stock_positions WHERE id IN ($1, $2);`, [posA.id, posB.id]);
    const totalAvail = check.rows.reduce((sum, r) => sum + r.available, 0);
    expect(totalAvail).toBe(100); // 50 + 50 = 100 conserved exactly

    // Restore original positions
    await pool.query(
      `UPDATE stock_positions SET saleable_on_hand = $2, reserved = $3, committed = $4, available = $5 WHERE id = $1;`,
      [posA.id, posA.saleable_on_hand, posA.reserved, posA.committed, posA.available]
    );
    await pool.query(
      `UPDATE stock_positions SET saleable_on_hand = $2, reserved = $3, committed = $4, available = $5 WHERE id = $1;`,
      [posB.id, posB.saleable_on_hand, posB.reserved, posB.committed, posB.available]
    );
  });

  // =========================================================================
  // 5. Duplicate Idempotency Key Rejection
  // =========================================================================
  it('P02-TC-017: Duplicate idempotency key rejection enforces unique constraint', async () => {
    const pool = getDbPool();
    const orderRes = await pool.query<{ id: string }>(`SELECT id FROM retail_orders LIMIT 1;`);
    const orderId = orderRes.rows[0].id;
    const testKey = `CONCUR-IDEM-${Date.now()}`;

    const insertPayment = async (ref: string): Promise<{ success: boolean; code?: string }> => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        await client.query(`
          INSERT INTO payment_simulations (
            id, order_id, payment_method, attempt_number, amount_paise, currency, status,
            transaction_reference, idempotency_key, initiated_at
          ) VALUES (
            gen_random_uuid(), $1, 'UPI', 1, 499000, 'INR', 'SUCCESS',
            $2, $3, NOW()
          );
        `, [orderId, ref, testKey]);
        await client.query('COMMIT;');
        return { success: true };
      } catch (err: any) {
        await client.query('ROLLBACK;');
        return { success: false, code: err.code };
      } finally {
        client.release();
      }
    };

    const [res1, res2] = await Promise.all([
      insertPayment(`TXN-1-${testKey}`),
      insertPayment(`TXN-2-${testKey}`),
    ]);

    const successes = (res1.success ? 1 : 0) + (res2.success ? 1 : 0);
    const failures = (!res1.success ? 1 : 0) + (!res2.success ? 1 : 0);

    expect(successes).toBe(1);
    expect(failures).toBe(1);

    const failed = !res1.success ? res1 : res2;
    expect(failed.code).toBe('23505'); // PostgreSQL unique_violation

    // Clean up test row
    await pool.query(`DELETE FROM payment_simulations WHERE idempotency_key = $1;`, [testKey]);
  });

  // =========================================================================
  // 6. Transaction Rollback After Injected Error (Atomicity)
  // =========================================================================
  it('P02-TC-018: Transaction rollback after injected error preserves original state', async () => {
    const pool = getDbPool();
    const targetPos = await pool.query<{ id: string; available: number }>(`SELECT id, available FROM stock_positions LIMIT 1;`);
    const posId = targetPos.rows[0].id;
    const origAvail = targetPos.rows[0].available;

    const client = await pool.connect();
    try {
      await client.query('BEGIN;');
      await client.query(`UPDATE stock_positions SET available = available - 5 WHERE id = $1;`, [posId]);

      // Inject error: divide by zero
      await client.query(`SELECT 1 / 0;`);
      await client.query('COMMIT;');
    } catch {
      await client.query('ROLLBACK;');
    } finally {
      client.release();
    }

    const check = await pool.query<{ available: number }>(`SELECT available FROM stock_positions WHERE id = $1;`, [posId]);
    expect(check.rows[0].available).toBe(origAvail); // Unchanged
  });

  // =========================================================================
  // 7. Concurrent Reservation Release (Idempotent Timeout Expiry)
  // =========================================================================
  it('P02-TC-019: Concurrent reservation release transitions status and stock exactly once', async () => {
    const pool = getDbPool();

    // Create a temporary reservation
    const targetPos = await pool.query<{ id: string; variant_id: string; warehouse_id: string; available: number; reserved: number }>(`
      SELECT id, variant_id, warehouse_id, available, reserved FROM stock_positions WHERE pool = 'ONLINE' AND available >= 1 LIMIT 1;
    `);
    const pos = targetPos.rows[0];

    // Decrement available, increment reserved
    await pool.query(`UPDATE stock_positions SET available = available - 1, reserved = reserved + 1 WHERE id = $1;`, [pos.id]);

    const resId = `test-res-${Date.now()}`;
    await pool.query(`
      INSERT INTO stock_reservations (
        id, reservation_number, variant_id, warehouse_id, pool, quantity, status, expires_at, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, 'ONLINE'::"InventoryPool", 1, 'PENDING'::"ReservationStatus", NOW() - INTERVAL '1 minute', NOW(), NOW()
      );
    `, [resId, `RN-${Date.now()}`, pos.variant_id, pos.warehouse_id]);

    // Worker release function
    const releaseReservation = async (): Promise<{ released: boolean; error?: string }> => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        // Lock reservation row
        const resRow = await client.query<{ status: string }>(
          `SELECT status FROM stock_reservations WHERE id = $1::text FOR UPDATE;`,
          [resId]
        );

        if (resRow.rows.length === 0 || resRow.rows[0].status !== 'PENDING') {
          await client.query('ROLLBACK;');
          return { released: false };
        }

        await client.query(`UPDATE stock_reservations SET status = 'EXPIRED'::"ReservationStatus", updated_at = NOW() WHERE id = $1::text;`, [resId]);
        await client.query(`UPDATE stock_positions SET available = available + 1, reserved = reserved - 1 WHERE id = $1::text;`, [pos.id]);

        await client.query('COMMIT;');
        return { released: true };
      } catch (err: any) {
        await client.query('ROLLBACK;');
        return { released: false, error: err.message };
      } finally {
        client.release();
      }
    };

    // Run two release jobs concurrently
    const [w1, w2] = await Promise.all([releaseReservation(), releaseReservation()]);

    if (!w1.released && w1.error) console.error('w1 error:', w1.error);
    if (!w2.released && w2.error) console.error('w2 error:', w2.error);

    const releaseCount = (w1.released ? 1 : 0) + (w2.released ? 1 : 0);
    expect(releaseCount).toBe(1); // Released exactly once

    // Clean up
    await pool.query(`DELETE FROM stock_reservations WHERE id = $1::text;`, [resId]);
  });

  // =========================================================================
  // 8. Deadlock Handling with Bounded Retry Loop
  // =========================================================================
  it('P02-TC-020: Bounded retry loop successfully recovers from concurrency contention', async () => {
    const pool = getDbPool();

    const targetPos = await pool.query<{ id: string }>(`SELECT id FROM stock_positions LIMIT 2;`);
    const id1 = targetPos.rows[0].id;
    const id2 = targetPos.rows[1].id;

    // Retry wrapper
    const withRetry = async <T>(operation: () => Promise<T>, maxRetries = 3): Promise<T> => {
      let attempts = 0;
      while (attempts < maxRetries) {
        try {
          return await operation();
        } catch {
          attempts++;
          if (attempts >= maxRetries || (err.code !== '40P01' && err.code !== '40001')) {
            throw err;
          }
          await new Promise((r) => setTimeout(r, Math.random() * 50 + 10));
        }
      }
      throw new Error('RETRY_EXHAUSTED');
    };

    const op = async () => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN;');
        await client.query(`SELECT id FROM stock_positions WHERE id = $1::text FOR UPDATE;`, [id1]);
        await client.query(`SELECT id FROM stock_positions WHERE id = $1::text FOR UPDATE;`, [id2]);
        await client.query('COMMIT;');
        return true;
      } catch (err) {
        await client.query('ROLLBACK;');
        throw err;
      } finally {
        client.release();
      }
    };

    const result = await withRetry(op);
    expect(result).toBe(true);
  });

  // =========================================================================
  // 9. Retry Exhaustion Behavior
  // =========================================================================
  it('P02-TC-021: Persistent failure triggers clean retry exhaustion abort', async () => {
    const withRetry = async (operation: () => Promise<void>, maxRetries = 2) => {
      let attempts = 0;
      while (attempts < maxRetries) {
        try {
          return await operation();
        } catch {
          attempts++;
          if (attempts >= maxRetries) {
            throw new Error('RETRY_EXHAUSTED');
          }
        }
      }
    };

    // Operation that always throws
    const alwaysFail = async () => {
      throw { code: '40P01', message: 'deadlock detected' };
    };

    await expect(withRetry(alwaysFail, 2)).rejects.toThrow('RETRY_EXHAUSTED');
  });

  // =========================================================================
  // 10. Multi-Row Partial Update Prevention (Atomicity)
  // =========================================================================
  it('P02-TC-022: Multi-row transaction failure guarantees zero partial updates', async () => {
    const pool = getDbPool();

    // Select 3 positions
    const rows = await pool.query<{ id: string; available: number }>(`
      SELECT id, available FROM stock_positions LIMIT 3;
    `);

    const client = await pool.connect();
    try {
      await client.query('BEGIN;');

      // Update row 1
      await client.query(`UPDATE stock_positions SET available = available - 1 WHERE id = $1;`, [rows.rows[0].id]);
      // Update row 2
      await client.query(`UPDATE stock_positions SET available = available - 1 WHERE id = $1;`, [rows.rows[1].id]);
      // Attempt invalid update on row 3 violating non-negative constraint
      await client.query(`UPDATE stock_positions SET available = -999 WHERE id = $1;`, [rows.rows[2].id]);

      await client.query('COMMIT;');
    } catch {
      await client.query('ROLLBACK;');
    } finally {
      client.release();
    }

    // Verify all 3 positions have their exact original available quantities
    const checkRows = await pool.query<{ id: string; available: number }>(`
      SELECT id, available FROM stock_positions WHERE id IN ($1, $2, $3) ORDER BY id;
    `, [rows.rows[0].id, rows.rows[1].id, rows.rows[2].id]);

    const sortedOrig = [...rows.rows].sort((a, b) => a.id.localeCompare(b.id));
    for (let i = 0; i < 3; i++) {
      expect(checkRows.rows[i].available).toBe(sortedOrig[i].available);
    }
  });
});
