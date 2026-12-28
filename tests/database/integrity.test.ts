import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { prisma } from '../../apps/api/src/lib/prisma';
import { getDbPool, closeDbPool } from '../../apps/api/src/lib/db';

describe('Phase 02 — Data Integrity & SQL CHECK Constraints', () => {
  beforeAll(async () => {
    const pool = getDbPool();
    await pool.query('SELECT 1');
  });

  afterAll(async () => {
    await prisma.$disconnect();
    await closeDbPool();
  });

  it('P02-TC-004: Rejects negative saleable on-hand inventory via CHECK constraint', async () => {
    const pool = getDbPool();
    // Attempt inserting negative saleable stock
    await expect(
      pool.query(`
        INSERT INTO stock_positions (id, warehouse_id, variant_id, pool, saleable_on_hand, reserved, committed, available, updated_at)
        SELECT 'test-neg-pos-1', w.id, v.id, 'ONLINE', -5, 0, 0, -5, NOW()
        FROM warehouses w, product_variants v
        LIMIT 1;
      `)
    ).rejects.toThrow();
  });

  it('P02-TC-005: Rejects stock position where available != saleable_on_hand - reserved - committed', async () => {
    const pool = getDbPool();
    await expect(
      pool.query(`
        INSERT INTO stock_positions (id, warehouse_id, variant_id, pool, saleable_on_hand, reserved, committed, available, updated_at)
        SELECT 'test-math-pos-1', w.id, v.id, 'ONLINE', 10, 2, 1, 999, NOW()
        FROM warehouses w, product_variants v
        LIMIT 1;
      `)
    ).rejects.toThrow();
  });

  it('P02-TC-006: Rejects product variant where retail price exceeds MRP', async () => {
    const pool = getDbPool();
    await expect(
      pool.query(`
        INSERT INTO product_variants (id, product_id, sku, color, color_hex, size, mrp_paise, retail_price_paise, wholesale_price_paise, updated_at)
        SELECT 'test-var-price-1', p.id, 'RR-TEST-PRICE-01', 'TestColor', '#000', '40', 100000, 150000, 50000, NOW()
        FROM products p
        LIMIT 1;
      `)
    ).rejects.toThrow();
  });

  it('P02-TC-007: Rejects product variant where wholesale price exceeds retail price', async () => {
    const pool = getDbPool();
    await expect(
      pool.query(`
        INSERT INTO product_variants (id, product_id, sku, color, color_hex, size, mrp_paise, retail_price_paise, wholesale_price_paise, updated_at)
        SELECT 'test-var-price-2', p.id, 'RR-TEST-PRICE-02', 'TestColor', '#000', '40', 200000, 100000, 150000, NOW()
        FROM products p
        LIMIT 1;
      `)
    ).rejects.toThrow();
  });

  it('P02-TC-008: Rejects customer reviews with invalid ratings (outside 1..5)', async () => {
    const pool = getDbPool();
    await expect(
      pool.query(`
        INSERT INTO product_reviews (id, product_id, customer_id, rating, updated_at)
        SELECT 'test-rev-1', p.id, c.id, 6, NOW()
        FROM products p, customers c
        LIMIT 1;
      `)
    ).rejects.toThrow();

    await expect(
      pool.query(`
        INSERT INTO product_reviews (id, product_id, customer_id, rating, updated_at)
        SELECT 'test-rev-2', p.id, c.id, 0, NOW()
        FROM products p, customers c
        LIMIT 1;
      `)
    ).rejects.toThrow();
  });

  it('P02-TC-009: Rejects quality inspection violating quantity conservation', async () => {
    const pool = getDbPool();
    await expect(
      pool.query(`
        INSERT INTO quality_inspections (id, inspection_number, template_id, inspector_worker_id, inspected_quantity, approved_quantity, rejected_quantity, rework_quantity, result)
        SELECT 'test-qc-1', 'QC-TEST-001', t.id, w.id, 50, 40, 5, 2, 'PASS'
        FROM inspection_templates t, workers w
        LIMIT 1;
      `)
    ).rejects.toThrow();
  });

  it('P02-TC-010: Rejects fabric rolls where remaining length exceeds initial length', async () => {
    const pool = getDbPool();
    await expect(
      pool.query(`
        INSERT INTO fabric_rolls (id, roll_code, material_batch_id, fabric_type, color, initial_length_meters, remaining_length_meters, updated_at)
        SELECT 'test-roll-1', 'ROLL-TEST-999', b.id, 'Cotton', 'Blue', 100.0, 120.0, NOW()
        FROM material_batches b
        LIMIT 1;
      `)
    ).rejects.toThrow();
  });

  it('P02-TC-011: Rejects material batches where remaining quantity exceeds initial quantity', async () => {
    const pool = getDbPool();
    await expect(
      pool.query(`
        INSERT INTO material_batches (id, batch_code, material_id, supplier_id, initial_quantity, remaining_quantity, uom, unit_cost_paise, updated_at)
        SELECT 'test-batch-1', 'MBATCH-TEST-999', m.id, s.id, 200.0, 250.0, 'METERS', 50000, NOW()
        FROM raw_materials m, suppliers s
        LIMIT 1;
      `)
    ).rejects.toThrow();
  });
});
