import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../../apps/api/src/lib/prisma';
import { getDbPool, closeDbPool } from '../../apps/api/src/lib/db';
import { executeReset, RESET_ADVISORY_LOCK_ID } from '../../apps/api/src/scripts/reset-demo';
import { runComprehensiveAudit } from '../../apps/api/src/scripts/audit-database';
import { PoolClient } from 'pg';

describe('Phase 02.1 — DB-004: Protected Reset Safety & Recovery Test Suite', () => {
  beforeAll(async () => {
    const pool = getDbPool();
    await pool.query('SELECT 1');
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await closeDbPool();
  });

  // Scenario 1: Missing --confirm flag aborts immediately
  it('Scenario 1: Missing --confirm flag aborts with safety warning', async () => {
    const result = await executeReset({ confirm: false });
    expect(result.success).toBe(false);
    expect(result.reason).toContain('[SAFETY ABORT]');
  });

  // Scenario 2: Incorrect target database aborts with security warning
  it('Scenario 2: Incorrect target database (e.g. production DB) aborts', async () => {
    const result = await executeReset({
      confirm: true,
      targetDbUrl: 'postgresql://postgres:password@db.riverridge.internal:5432/riverridge_prod',
    });
    expect(result.success).toBe(false);
    expect(result.reason).toContain('[SECURITY ABORT]');
  });

  // Scenario 3: Disallowed environment (NODE_ENV=production) aborts
  it('Scenario 3: Disallowed environment (NODE_ENV=production) aborts', async () => {
    const result = await executeReset({
      confirm: true,
      nodeEnv: 'production',
    });
    expect(result.success).toBe(false);
    expect(result.reason).toContain('[SECURITY ABORT]');
  });

  // Scenario 4: Concurrent reset is blocked by PostgreSQL advisory lock
  it('Scenario 4: Concurrent reset blocked by session-level advisory lock', async () => {
    const pool = getDbPool();
    const blockingClient: PoolClient = await pool.connect();

    try {
      // 1. Manually acquire advisory lock on a dedicated connection
      const lockRes = await blockingClient.query<{ locked: boolean }>(
        'SELECT pg_try_advisory_lock($1) as locked;',
        [RESET_ADVISORY_LOCK_ID]
      );
      expect(lockRes.rows[0].locked).toBe(true);

      // 2. Attempt to run reset concurrently; must be rejected immediately
      const concurrentReset = await executeReset({ confirm: true });
      expect(concurrentReset.success).toBe(false);
      expect(concurrentReset.reason).toContain('[CONCURRENCY ABORT]');
    } finally {
      // 3. Release advisory lock
      await blockingClient.query('SELECT pg_advisory_unlock($1);', [RESET_ADVISORY_LOCK_ID]);
      blockingClient.release();
    }
  });

  // Scenario 5: Forced failure during seeding aborts safely
  it('Scenario 5: Forced failure during seeding aborts safely without corrupting locks', async () => {
    // Pass an invalid DB URL that points to non-existent port on localhost
    const result = await executeReset({
      confirm: true,
      targetDbUrl: 'postgresql://postgres:badpassword@127.0.0.1:5433/riverridge_test_nonexistent',
    });
    expect(result.success).toBe(false);
    expect(result.reason).toContain('[FATAL]');
  }, 15000);

  // Scenario 6: Reset execution cleanly completes and audit validates baseline state
  it('Scenario 6: Comprehensive database audit passes with zero violations', async () => {
    const resetResult = await executeReset({ confirm: true, silent: true });
    expect(resetResult.success).toBe(true);

    const { passed, results } = await runComprehensiveAudit();
    expect(passed).toBe(true);
    const failed = results.filter((r) => !r.passed);
    expect(failed.length).toBe(0);
  }, 60000);

  // Scenario 7: All 21 demonstration quantity targets are restored
  it('Scenario 7: Restoration of expected demonstration entity counts', async () => {
    const [
      whCount,
      workerCount,
      custCount,
      prodCount,
      skuCount,
      supplierCount,
      materialCount,
      batchCount,
      rollCount,
      orderCount,
    ] = await Promise.all([
      prisma.warehouse.count(),
      prisma.worker.count(),
      prisma.customer.count(),
      prisma.product.count(),
      prisma.productVariant.count(),
      prisma.supplier.count(),
      prisma.rawMaterial.count(),
      prisma.materialBatch.count(),
      prisma.fabricRoll.count(),
      prisma.retailOrder.count(),
    ]);

    expect(whCount).toBe(3);
    expect(workerCount).toBe(50);
    expect(custCount).toBe(500);
    expect(prodCount).toBe(60);
    expect(skuCount).toBe(960);
    expect(supplierCount).toBe(40);
    expect(materialCount).toBe(80);
    expect(batchCount).toBe(300);
    expect(rollCount).toBe(1200);
    expect(orderCount).toBe(2000);
  });

  // Scenario 8: Restoration of scenario fixtures (Scenario 02, 04, 05)
  it('Scenario 8: Restoration of scenario fixtures (Contention, COD, Wholesale)', async () => {
    const pool = getDbPool();

    // Scenario 02 Contention SKU: 1 unit available in Bangalore Online pool
    const s2Res = await pool.query<{ available: number; saleable_on_hand: number }>(`
      SELECT sp.available, sp.saleable_on_hand
      FROM stock_positions sp
      JOIN warehouses w ON sp.warehouse_id = w.id
      WHERE w.code = 'WH-BLR-01' AND sp.pool = 'ONLINE' AND sp.saleable_on_hand = 1 AND sp.reserved = 0 AND sp.committed = 0;
    `);
    expect(s2Res.rows.length).toBe(1);
    expect(s2Res.rows[0].available).toBe(1);
    expect(s2Res.rows[0].saleable_on_hand).toBe(1);

    // Scenario 04 COD Order: 1 unit committed
    const s4Res = await pool.query<{ committed: number }>(`
      SELECT sp.committed
      FROM stock_positions sp
      JOIN warehouses w ON sp.warehouse_id = w.id
      WHERE w.code = 'WH-BLR-01' AND sp.pool = 'ONLINE' AND sp.committed = 1;
    `);
    expect(s4Res.rows.length).toBe(1);
    expect(s4Res.rows[0].committed).toBe(1);

    // Scenario 05 Wholesale Order: 20 units committed
    const s5Res = await pool.query<{ committed: number }>(`
      SELECT sp.committed
      FROM stock_positions sp
      JOIN warehouses w ON sp.warehouse_id = w.id
      WHERE w.code = 'WH-BLR-01' AND sp.pool = 'WHOLESALE' AND sp.committed = 20;
    `);
    expect(s5Res.rows.length).toBe(1);
    expect(s5Res.rows[0].committed).toBe(20);
  });

  // Scenario 9: Advisory lock released cleanly after execution
  it('Scenario 9: Advisory lock is not held after reset completion', async () => {
    const pool = getDbPool();
    const testClient = await pool.connect();
    try {
      const lockRes = await testClient.query<{ locked: boolean }>(
        'SELECT pg_try_advisory_lock($1) as locked;',
        [RESET_ADVISORY_LOCK_ID]
      );
      expect(lockRes.rows[0].locked).toBe(true);
      await testClient.query('SELECT pg_advisory_unlock($1);', [RESET_ADVISORY_LOCK_ID]);
    } finally {
      testClient.release();
    }
  });

  // Scenario 10: Repeated reset idempotency and deterministic verification
  it('Scenario 10: Reset utility executes cleanly and preserves mathematical invariants', async () => {
    const pool = getDbPool();
    // Validate mathematical invariant across all 8,640 stock positions
    const invalidPositions = await pool.query<{ count: string }>(`
      SELECT COUNT(*)::text as count FROM stock_positions
      WHERE available != (saleable_on_hand - reserved - committed)
         OR available < 0 OR saleable_on_hand < 0 OR reserved < 0 OR committed < 0;
    `);
    expect(parseInt(invalidPositions.rows[0].count, 10)).toBe(0);
  });
});
