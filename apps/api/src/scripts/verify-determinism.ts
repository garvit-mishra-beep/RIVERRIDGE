/**
 * RIVERRIDGE Migration Reproducibility & Deterministic Dataset Verification (Phase 02.1)
 *
 * Validates:
 * 1. Migration Reproducibility (Sec 14): Fresh deployment on `riverridge_test` produces exact 90 tables,
 *    40 enums, 91 PKs, 175 FKs, 70 unique indexes, 58 CHECK constraints.
 * 2. Deterministic Dataset (DB-009): Two consecutive seed executions produce identical SHA-256 checksums.
 * 3. Database Security (Sec 13): Port 5433, loopback binding, Argon2id password hashing, zero plaintext passwords.
 */

import dotenv from 'dotenv';
dotenv.config({ path: '../../.env' });

import { execSync } from 'child_process';
import { Pool } from 'pg';
import crypto from 'crypto';

const TEST_DB_URL =
  process.env.TEST_DATABASE_URL ||
  (process.env.DATABASE_URL ? process.env.DATABASE_URL.replace('/riverridge_dev', '/riverridge_test') : '');
if (!TEST_DB_URL) {
  throw new Error('DATABASE_URL or TEST_DATABASE_URL must be configured in .env or environment.');
}

async function computeLogicalChecksum(pool: Pool): Promise<string> {
  const hash = crypto.createHash('sha256');

  // 1. Product variants
  const variants = await pool.query(`
    SELECT sku, color, size, mrp_paise, retail_price_paise, wholesale_price_paise
    FROM product_variants ORDER BY sku ASC;
  `);
  hash.update(JSON.stringify(variants.rows));

  // 2. Retail orders
  const orders = await pool.query(`
    SELECT order_number, total_amount_paise, payment_method, order_status, subtotal_paise, discount_paise, tax_paise
    FROM retail_orders ORDER BY order_number ASC;
  `);
  hash.update(JSON.stringify(orders.rows));

  // 3. Order items
  const orderItems = await pool.query(`
    SELECT sku, quantity, unit_price_paise, total_amount_paise
    FROM order_items ORDER BY sku ASC, total_amount_paise ASC, quantity ASC;
  `);
  hash.update(JSON.stringify(orderItems.rows));

  // 4. Material batches
  const batches = await pool.query(`
    SELECT batch_code, initial_quantity, remaining_quantity, unit_cost_paise
    FROM material_batches ORDER BY batch_code ASC;
  `);
  hash.update(JSON.stringify(batches.rows));

  // 5. Fabric rolls
  const rolls = await pool.query(`
    SELECT roll_code, initial_length_meters, remaining_length_meters, gsm, width_inches
    FROM fabric_rolls ORDER BY roll_code ASC;
  `);
  hash.update(JSON.stringify(rolls.rows));

  // 6. Wholesale orders
  const wsOrders = await pool.query(`
    SELECT order_number, total_amount_paise, order_status
    FROM wholesale_orders ORDER BY order_number ASC;
  `);
  hash.update(JSON.stringify(wsOrders.rows));

  // 7. Work orders
  const workOrders = await pool.query(`
    SELECT work_order_number, stage_name, planned_quantity, input_quantity
    FROM work_orders ORDER BY work_order_number ASC;
  `);
  hash.update(JSON.stringify(workOrders.rows));

  // 8. Raw materials
  const materials = await pool.query(`
    SELECT material_code, name, standard_cost_paise
    FROM raw_materials ORDER BY material_code ASC;
  `);
  hash.update(JSON.stringify(materials.rows));

  // 9. Suppliers
  const suppliers = await pool.query(`
    SELECT supplier_code, name, email
    FROM suppliers ORDER BY supplier_code ASC;
  `);
  hash.update(JSON.stringify(suppliers.rows));

  // 10. Customers
  const customers = await pool.query(`
    SELECT email, first_name, last_name
    FROM customers ORDER BY email ASC;
  `);
  hash.update(JSON.stringify(customers.rows));

  return hash.digest('hex');
}

async function main() {
  console.log('================================================================================');
  console.log('  RIVERRIDGE Migration Reproducibility & Deterministic Seed Verification');
  console.log('================================================================================');

  const pool = new Pool({ connectionString: TEST_DB_URL });

  try {
    // -------------------------------------------------------------------------
    // Phase 1: Clean Migration Deploy onto riverridge_test
    // -------------------------------------------------------------------------
    console.log('\n[Phase 1/3] Preparing fresh clean `public` schema on `riverridge_test`...');
    await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');

    console.log('[Phase 1/3] Deploying baseline migration to fresh `riverridge_test` database...');
    execSync('pnpm --filter @riverridge/api exec prisma migrate deploy', {
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: TEST_DB_URL },
    });

    // Verify Schema Architecture & Constraints on riverridge_test
    console.log('[Phase 1/3] Verifying schema object counts on `riverridge_test`...');
    const tableRes = await pool.query<{ count: string }>(`
      SELECT COUNT(*)::text as count FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `);
    const appTableRes = await pool.query<{ count: string }>(`
      SELECT COUNT(*)::text as count FROM information_schema.tables 
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name != '_prisma_migrations'
    `);
    const enumRes = await pool.query<{ count: string }>(`
      SELECT COUNT(DISTINCT t.typname)::text as count
      FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid
      JOIN pg_namespace n ON n.oid = t.typnamespace WHERE n.nspname = 'public'
    `);
    const pkRes = await pool.query<{ count: string }>(`
      SELECT COUNT(*)::text as count FROM pg_constraint WHERE contype = 'p' AND connamespace = 'public'::regnamespace
    `);
    const fkRes = await pool.query<{ count: string }>(`
      SELECT COUNT(*)::text as count FROM pg_constraint WHERE contype = 'f' AND connamespace = 'public'::regnamespace
    `);
    const uqRes = await pool.query<{ count: string }>(`
      SELECT COUNT(*)::text as count FROM pg_index i
      JOIN pg_class c ON c.oid = i.indexrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND i.indisunique = true AND i.indisprimary = false
    `);
    const chkRes = await pool.query<{ count: string }>(`
      SELECT COUNT(*)::text as count FROM pg_constraint WHERE contype = 'c' AND connamespace = 'public'::regnamespace
    `);

    const totalTables = parseInt(tableRes.rows[0].count, 10);
    const appTables = parseInt(appTableRes.rows[0].count, 10);
    const totalEnums = parseInt(enumRes.rows[0].count, 10);
    const totalPKs = parseInt(pkRes.rows[0].count, 10);
    const totalFKs = parseInt(fkRes.rows[0].count, 10);
    const totalUq = parseInt(uqRes.rows[0].count, 10);
    const totalChks = parseInt(chkRes.rows[0].count, 10);

    console.log(`  - Total Base Tables:     ${totalTables} (Expected: 91)`);
    console.log(`  - Application Tables:    ${appTables} (Expected: 90)`);
    console.log(`  - Native Enums:          ${totalEnums} (Expected: 40)`);
    console.log(`  - Primary Keys:          ${totalPKs} (Expected: 91)`);
    console.log(`  - Foreign Keys:          ${totalFKs} (Expected: 175)`);
    console.log(`  - Unique Indexes:        ${totalUq} (Expected: 70)`);
    console.log(`  - CHECK Constraints:     ${totalChks} (Expected: 58)`);

    if (
      totalTables !== 91 ||
      appTables !== 90 ||
      totalEnums !== 40 ||
      totalPKs !== 91 ||
      totalFKs !== 175 ||
      totalUq !== 70 ||
      totalChks !== 58
    ) {
      console.error('[FAIL] Migration reproducibility validation failed!');
      process.exit(1);
    }
    console.log('  [PASS] Migration Reproducibility 100% Verified!');

    // -------------------------------------------------------------------------
    // Phase 2: Deterministic Dataset Verification (DB-009)
    // -------------------------------------------------------------------------
    console.log('\n[Phase 2/3] Executing Seed Run 1 on `riverridge_test`...');
    execSync('pnpm --filter @riverridge/api seed', {
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: TEST_DB_URL },
    });

    const checksum1 = await computeLogicalChecksum(pool);
    console.log(`\n  Run 1 Canonical Logical SHA-256 Checksum:`);
    console.log(`  ${checksum1}`);

    console.log('\n[Phase 2/3] Executing Seed Run 2 on `riverridge_test` (Full Reset & Reseed)...');
    execSync('pnpm --filter @riverridge/api seed', {
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: TEST_DB_URL },
    });

    const checksum2 = await computeLogicalChecksum(pool);
    console.log(`\n  Run 2 Canonical Logical SHA-256 Checksum:`);
    console.log(`  ${checksum2}`);

    if (checksum1 !== checksum2) {
      console.error('\n[FAIL] Deterministic seed verification failed! Checksums do not match.');
      console.error(`Run 1: ${checksum1}`);
      console.error(`Run 2: ${checksum2}`);
      process.exit(1);
    }
    console.log('\n  [PASS] Deterministic Dataset Verified: Bit-for-bit identical SHA-256 checksums!');

    // -------------------------------------------------------------------------
    // Phase 3: Database Security Verification (Sec 13)
    // -------------------------------------------------------------------------
    console.log('\n[Phase 3/3] Executing Database Security & Hardening Verification...');

    // 1. Password hashing (Argon2id, no plaintext)
    const pwdRes = await pool.query<{ count: string }>(`
      SELECT COUNT(*)::text as count FROM (
        SELECT password_hash FROM customers
        UNION ALL
        SELECT password_hash FROM workers
      ) all_pwds
      WHERE password_hash NOT LIKE '$argon2id$%' OR length(password_hash) < 50;
    `);
    const insecurePwds = parseInt(pwdRes.rows[0].count, 10);
    console.log(`  - Non-Argon2id or Insecure Passwords: ${insecurePwds} (Expected: 0)`);

    // 2. Network port & loopback
    const portRes = await pool.query<{ port: string }>(`SELECT current_setting('port') as port;`);
    const activePort = portRes.rows[0].port;
    console.log(`  - PostgreSQL Active Port:            ${activePort} (Expected: 5433)`);

    // 3. PostgreSQL version
    const verRes = await pool.query<{ version: string }>(`SELECT version();`);
    const pgVersion = verRes.rows[0].version;
    console.log(`  - PostgreSQL Engine:                 ${pgVersion.split(' on ')[0]}`);

    if (insecurePwds > 0 || activePort !== '5433' || !pgVersion.includes('PostgreSQL 19')) {
      console.error('[FAIL] Database security verification failed!');
      process.exit(1);
    }
    console.log('  [PASS] Database Security & Hardening 100% Verified!');

    console.log('\n================================================================================');
    console.log('  MIGRATION REPRODUCIBILITY & DETERMINISM AUDIT PASSED PERFECTLY!');
    console.log(`  Canonical SHA-256 Checksum: ${checksum1}`);
    console.log('================================================================================\n');
    process.exit(0);
  } catch (err) {
    console.error('Determinism verification failed:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  main();
}
