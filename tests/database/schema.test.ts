import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../../apps/api/src/lib/prisma';
import { getDbPool, closeDbPool } from '../../apps/api/src/lib/db';

describe('Phase 02 — Database Schema & Relational Integrity', () => {
  beforeAll(async () => {
    // Ensure database connection
    const pool = getDbPool();
    await pool.query('SELECT 1');
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await closeDbPool();
  });

  it('P02-TC-001: Verifies all mandatory core tables exist in the PostgreSQL catalog', async () => {
    const requiredTables = [
      'warehouses',
      'storage_zones',
      'workers',
      'roles',
      'permissions',
      'worker_roles',
      'role_permissions',
      'sessions',
      'customers',
      'customer_addresses',
      'categories',
      'collections',
      'products',
      'product_variants',
      'product_media',
      'stock_positions',
      'stock_reservations',
      'stock_movements',
      'suppliers',
      'raw_materials',
      'material_batches',
      'fabric_rolls',
      'boms',
      'bom_versions',
      'bom_components',
      'machines',
      'manufacturing_routes',
      'production_orders',
      'manufacturing_batches',
      'inspection_templates',
      'quality_inspections',
      'finished_goods_receipts',
      'wholesale_buyers',
      'wholesale_orders',
      'wholesale_order_items',
      'retail_orders',
      'order_items',
      'payment_simulations',
      'coupons',
      'return_requests',
      'refund_records',
      'purchase_orders',
      'purchase_order_items',
      'audit_logs',
      'financial_transactions',
    ];

    const pool = getDbPool();
    const result = await pool.query<{ table_name: string }>(
      `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`
    );
    const existingTables = new Set(result.rows.map((r) => r.table_name));

    for (const table of requiredTables) {
      expect(existingTables.has(table), `Table ${table} must exist in the database`).toBe(true);
    }
  });

  it('P02-TC-002: Verifies unique constraints and indexes on business identifiers', async () => {
    const pool = getDbPool();
    const uniqueIndexes = await pool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`
    );
    const indexNames = new Set(uniqueIndexes.rows.map((r) => r.indexname));

    expect(indexNames.has('product_variants_sku_key')).toBe(true);
    expect(indexNames.has('retail_orders_order_number_key')).toBe(true);
    expect(indexNames.has('wholesale_orders_order_number_key')).toBe(true);
    expect(indexNames.has('fabric_rolls_roll_code_key')).toBe(true);
    expect(indexNames.has('material_batches_batch_code_key')).toBe(true);
  });

  it('P02-TC-003: Verifies foreign key relations exist for critical business entities', async () => {
    const pool = getDbPool();
    const fks = await pool.query<{ conname: string }>(
      `SELECT conname FROM pg_constraint WHERE contype = 'f'`
    );
    const fkNames = new Set(fks.rows.map((r) => r.conname));

    // Variant -> Product
    const hasVariantFk = Array.from(fkNames).some((name) => name.includes('product_variants') || name.includes('productId'));
    expect(hasVariantFk).toBe(true);

    // StockPosition -> Warehouse & Variant
    const hasStockFk = Array.from(fkNames).some((name) => name.includes('stock_positions'));
    expect(hasStockFk).toBe(true);

    // FabricRoll -> MaterialBatch
    const hasRollFk = Array.from(fkNames).some((name) => name.includes('fabric_rolls'));
    expect(hasRollFk).toBe(true);
  });
});
