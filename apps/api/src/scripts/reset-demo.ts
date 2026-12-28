/**
 * RIVERRIDGE Protected Demonstration Reset & Recovery Utility
 *
 * Restores the local database to a clean, deterministic baseline state.
 * Includes PostgreSQL advisory locks to prevent concurrent resets, and
 * safety guards to prevent accidental execution against non-development databases.
 *
 * Usage:
 *   pnpm db:reset:demo --confirm
 */

import dotenv from 'dotenv';
dotenv.config({ path: '../../.env' });

import { prisma } from '../lib/prisma';
import { getDbPool } from '../lib/db';
import { runComprehensiveAudit } from './audit-database';
import { execSync } from 'child_process';
import { PoolClient } from 'pg';

export const RESET_ADVISORY_LOCK_ID = 789456123;

export interface ResetOptions {
  confirm?: boolean;
  targetDbUrl?: string;
  nodeEnv?: string;
  silent?: boolean;
}

export interface ResetResult {
  success: boolean;
  durationMs: number;
  reason?: string;
}

export async function executeReset(options: ResetOptions = {}): Promise<ResetResult> {
  const startTime = Date.now();
  const isConfirmed = options.confirm ?? process.argv.includes('--confirm');
  const dbUrl = options.targetDbUrl || process.env.DATABASE_URL || '';
  const nodeEnv = options.nodeEnv || process.env.NODE_ENV || 'development';

  if (!isConfirmed) {
    return {
      success: false,
      durationMs: Date.now() - startTime,
      reason: '[SAFETY ABORT] Demonstration database reset requires explicit confirmation (--confirm).',
    };
  }

  if (nodeEnv === 'production') {
    return {
      success: false,
      durationMs: Date.now() - startTime,
      reason: '[SECURITY ABORT] Reset refused: Execution disallowed in production environment.',
    };
  }

  // Validate host, port, and database name
  const isSafeHost = dbUrl.includes('127.0.0.1') || dbUrl.includes('localhost');
  const isSafeDb = dbUrl.includes('riverridge_dev') || dbUrl.includes('riverridge_test');

  if (!isSafeHost || !isSafeDb) {
    return {
      success: false,
      durationMs: Date.now() - startTime,
      reason: `[SECURITY ABORT] Reset refused: Target database URL does not match local dev/test environment (${dbUrl}).`,
    };
  }

  const pool = getDbPool();
  let client: PoolClient | null = null;
  let lockAcquired = false;

  try {
    client = await pool.connect();

    // 1. Acquire session-level advisory lock
    const lockRes = await client.query<{ locked: boolean }>(
      'SELECT pg_try_advisory_lock($1) as locked;',
      [RESET_ADVISORY_LOCK_ID]
    );

    lockAcquired = lockRes.rows[0]?.locked === true;
    if (!lockAcquired) {
      return {
        success: false,
        durationMs: Date.now() - startTime,
        reason: '[CONCURRENCY ABORT] Reset refused: Another reset operation is currently holding the advisory lock.',
      };
    }

    // 2. Verify migration state
    const migRes = await client.query<{ count: string }>(
      "SELECT COUNT(*)::text as count FROM _prisma_migrations WHERE rolled_back_at IS NULL;"
    );
    const migCount = parseInt(migRes.rows[0]?.count || '0', 10);
    if (migCount === 0) {
      return {
        success: false,
        durationMs: Date.now() - startTime,
        reason: '[MIGRATION ABORT] Reset refused: Baseline database migrations have not been applied.',
      };
    }

    // 3. Execute deterministic seed engine
    const stdioMode = options.silent ? 'pipe' : 'inherit';
    execSync('pnpm --filter @riverridge/api seed', {
      stdio: stdioMode,
      env: { ...process.env, DATABASE_URL: dbUrl },
    });

    // 4. Verify post-reset dataset integrity with comprehensive audit
    const { passed, results } = await runComprehensiveAudit();
    if (!passed) {
      const failed = results.filter((r) => !r.passed).map((r) => r.metric).join(', ');
      return {
        success: false,
        durationMs: Date.now() - startTime,
        reason: `[AUDIT ERROR] Post-reset audit detected integrity failures: ${failed}`,
      };
    }

    return {
      success: true,
      durationMs: Date.now() - startTime,
    };
  } catch (err: any) {
    return {
      success: false,
      durationMs: Date.now() - startTime,
      reason: `[FATAL] Reset execution failure: ${err?.message || err}`,
    };
  } finally {
    if (client) {
      if (lockAcquired) {
        await client.query('SELECT pg_advisory_unlock($1);', [RESET_ADVISORY_LOCK_ID]);
      }
      client.release();
    }
  }
}

async function main() {
  console.log('================================================================================');
  console.log('  RIVERRIDGE Demonstration Reset & Recovery Utility');
  console.log('================================================================================');

  const result = await executeReset();

  if (!result.success) {
    console.error(`\n${result.reason}\n`);
    process.exit(1);
  }

  const durationSec = (result.durationMs / 1000).toFixed(2);
  console.log(`\n[SUCCESS] Demonstration database reset completed and verified in ${durationSec}s.`);
  console.log('================================================================================\n');
  process.exit(0);
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('Reset execution fatal error:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
