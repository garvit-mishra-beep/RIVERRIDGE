import { Pool } from 'pg';

let poolInstance: Pool | null = null;

export function getDbPool(): Pool {
  if (!poolInstance) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('Configuration Error: DATABASE_URL environment variable is required.');
    }

    poolInstance = new Pool({
      connectionString,
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 2000,
    });
  }
  return poolInstance;
}

/**
 * Non-destructive database liveness probe executing `SELECT 1`.
 * Operates without requiring any pre-existing database tables or migrations.
 */
export async function checkDatabaseConnection(): Promise<{ connected: boolean; latencyMs: number }> {
  const pool = getDbPool();
  const start = Date.now();
  try {
    await pool.query('SELECT 1');
    return {
      connected: true,
      latencyMs: Date.now() - start,
    };
  } catch {
    return {
      connected: false,
      latencyMs: Date.now() - start,
    };
  }
}

export async function closeDbPool(): Promise<void> {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
