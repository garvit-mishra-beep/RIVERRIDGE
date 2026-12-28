/**
 * RIVERRIDGE Comprehensive Database Integrity & Coverage Audit Utility (Phase 02.1)
 * Validates DB-001 through DB-008, 22 synthetic financial metrics, historical stock
 * ledger reconciliations, fabric roll conservation, and manufacturing lifecycle.
 */

import dotenv from 'dotenv';
dotenv.config({ path: '../../.env' });

import { prisma } from '../lib/prisma';
import { getDbPool } from '../lib/db';

export interface AuditCheckResult {
  code: string;
  domain: string;
  metric: string;
  expected: string;
  actual: string | number;
  passed: boolean;
  notes?: string;
}

export interface FinancialMetrics {
  gmvPaise: bigint;
  netRevenuePaise: bigint;
  discountsPaise: bigint;
  taxesPaise: bigint;
  shippingPaise: bigint;
  refundsPaise: bigint;
  wsGrossPaise: bigint;
  wsNetPaise: bigint;
  wsDiscountsPaise: bigint;
  wsTaxesPaise: bigint;
  wsReceivablesPaise: bigint;
  wsCashCollectedPaise: bigint;
  procurementSpendPaise: bigint;
  supplierInvoicesPaise: bigint;
  supplierPaymentsPaise: bigint;
  supplierPayablesPaise: bigint;
  mfgMaterialCostPaise: bigint;
  mfgLaborCostPaise: bigint;
  mfgMachineCostPaise: bigint;
  mfgOverheadCostPaise: bigint;
  wipValuationPaise: bigint;
  fgValuationPaise: bigint;
}

export async function runComprehensiveAudit(): Promise<{
  passed: boolean;
  results: AuditCheckResult[];
  financials: FinancialMetrics;
}> {
  const results: AuditCheckResult[] = [];
  const pool = getDbPool();

  const check = (
    code: string,
    domain: string,
    metric: string,
    expected: string,
    actual: string | number,
    passed: boolean,
    notes?: string
  ) => {
    results.push({ code, domain, metric, expected, actual, passed, notes });
  };

  // =========================================================================
  // 1. DB-001: Schema Architecture & Object Counts
  // =========================================================================
  const tableRes = await pool.query<{ count: string }>(`
    SELECT COUNT(*)::text as count FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
  `);
  const appTablesRes = await pool.query<{ count: string }>(`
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
  const uqIdxRes = await pool.query<{ count: string }>(`
    SELECT COUNT(*)::text as count FROM pg_index i
    JOIN pg_class c ON c.oid = i.indexrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND i.indisunique = true AND i.indisprimary = false
  `);
  const chkRes = await pool.query<{ count: string }>(`
    SELECT COUNT(*)::text as count FROM pg_constraint WHERE contype = 'c' AND connamespace = 'public'::regnamespace
  `);
  const trigRes = await pool.query<{ count: string }>(`
    SELECT COUNT(*)::text as count FROM information_schema.triggers WHERE trigger_schema = 'public'
  `);
  const funcRes = await pool.query<{ count: string }>(`
    SELECT COUNT(*)::text as count FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND prokind = 'f'
  `);
  const viewRes = await pool.query<{ count: string }>(`
    SELECT COUNT(*)::text as count FROM information_schema.views WHERE table_schema = 'public'
  `);
  const migRes = await pool.query<{ count: string }>(`
    SELECT COUNT(*)::text as count FROM _prisma_migrations WHERE rolled_back_at IS NULL
  `);

  const totalBaseTables = parseInt(tableRes.rows[0].count, 10);
  const appBaseTables = parseInt(appTablesRes.rows[0].count, 10);
  const totalEnums = parseInt(enumRes.rows[0].count, 10);
  const totalPKs = parseInt(pkRes.rows[0].count, 10);
  const totalFKs = parseInt(fkRes.rows[0].count, 10);
  const totalUqIdx = parseInt(uqIdxRes.rows[0].count, 10);
  const totalChks = parseInt(chkRes.rows[0].count, 10);
  const totalTrigs = parseInt(trigRes.rows[0].count, 10);
  const totalFuncs = parseInt(funcRes.rows[0].count, 10);
  const totalViews = parseInt(viewRes.rows[0].count, 10);
  const totalMigs = parseInt(migRes.rows[0].count, 10);

  check('DB-001', 'Schema', 'Prisma Models / App Tables', '127', appBaseTables, appBaseTables === 127, '127 canonical business models');
  check('DB-001', 'Schema', 'Total Base Tables', '128', totalBaseTables, totalBaseTables === 128, '127 app tables + 1 _prisma_migrations');
  check('DB-001', 'Schema', 'Native PostgreSQL Enums', '46', totalEnums, totalEnums === 46, '46 domain state enums');
  check('DB-001', 'Schema', 'Primary Keys', '128', totalPKs, totalPKs === 128, 'UUID primary key on every table');
  check('DB-001', 'Schema', 'Foreign Keys', '226', totalFKs, totalFKs === 226, 'Strict referential integrity');
  check('DB-001', 'Schema', 'Non-PK Unique Indexes', '129', totalUqIdx, totalUqIdx === 129, 'Physical unique indexes');
  check('DB-001', 'Schema', 'SQL CHECK Constraints', '78', totalChks, totalChks === 78, 'Domain business invariants');
  check('DB-001', 'Schema', 'Triggers', '0', totalTrigs, totalTrigs === 0, 'No hidden database triggers');
  check('DB-001', 'Schema', 'Functions', '0', totalFuncs, totalFuncs === 0, 'All business logic server-side');
  check('DB-001', 'Schema', 'Views', '0', totalViews, totalViews === 0, 'Pure normalized relational model');
  check('DB-001', 'Schema', 'Applied Migrations', '12', totalMigs, totalMigs === 12, 'Baseline + Phase 09-18.1 migrations applied');

  // =========================================================================
  // 2. Demonstration Dataset Quantities (21 Targets)
  // =========================================================================
  const warehouseCount = await prisma.warehouse.count();
  const workerCount = await prisma.worker.count();
  const customerCount = await prisma.customer.count();
  const seededCustomerCount = await prisma.customer.count({
    where: {
      OR: [
        { email: 'arjun.sharma@example.com' },
        { email: { endsWith: '@example.in' } },
      ],
    },
  });
  const collectionCount = await prisma.collection.count();
  const seededCollectionCount = await prisma.collection.count({
    where: {
      slug: {
        in: [
          'sovereign', 'savile-formals', 'riviera-linen', 'deccan-silks', 'mayfair-autumn',
          'kashmir-luxe', 'belgrave-monochrome', 'st-james-classics', 'imperial-ceremonial', 'regent-leisure',
        ],
      },
    },
  });
  const productCount = await prisma.product.count();
  const seededShirtCount = await prisma.product.count({
    where: { slug: { startsWith: 'shirt-' }, category: { slug: 'shirts' } },
  });
  const seededTrouserCount = await prisma.product.count({
    where: { slug: { startsWith: 'trouser-' }, category: { slug: 'trousers' } },
  });
  const seededTshirtCount = await prisma.product.count({
    where: { slug: { startsWith: 'tshirt-' }, category: { slug: 't-shirts' } },
  });
  const seededProductCount = seededShirtCount + seededTrouserCount + seededTshirtCount;
  const skuCount = await prisma.productVariant.count();
  const seededSkuCount = await prisma.productVariant.count({
    where: {
      OR: [
        { sku: { startsWith: 'RR-SHIRT-' } },
        { sku: { startsWith: 'RR-TRSR-' } },
        { sku: { startsWith: 'RR-TEE-' } },
      ],
    },
  });
  const supplierCount = await prisma.supplier.count();
  const materialCount = await prisma.rawMaterial.count();
  const batchCount = await prisma.materialBatch.count();
  const rollCount = await prisma.fabricRoll.count();
  const bomVersionCount = await prisma.bOMVersion.count();
  const machineCount = await prisma.machine.count();
  const prodOrderCount = await prisma.productionOrder.count();
  const totalMfgBatches = await prisma.manufacturingBatch.count();
  const activeMfgBatches = await prisma.manufacturingBatch.count({ where: { status: 'IN_PROGRESS' } });
  const qcCount = await prisma.qualityInspection.count();
  const buyerCount = await prisma.wholesaleBuyer.count();
  const wsOrderCount = await prisma.wholesaleOrder.count();
  const retailOrderCount = await prisma.retailOrder.count();
  const seededRetailOrderCount = await prisma.retailOrder.count({ where: { orderNumber: { startsWith: 'ORD-' } } });
  const poCount = await prisma.purchaseOrder.count();
  const couponCount = await prisma.coupon.count();

  check('DATASET', 'Entities', 'Warehouses', '3', warehouseCount, warehouseCount === 3);
  check('DATASET', 'Entities', 'Workers', '50', workerCount, workerCount === 50);
  check('DATASET', 'Entities', 'Customers (Seeded Baseline)', '500', seededCustomerCount, seededCustomerCount === 500, `Total runtime customers: ${customerCount}`);
  check('DATASET', 'Entities', 'Collections (Seeded Baseline)', '10', seededCollectionCount, seededCollectionCount === 10, `Total runtime collections: ${collectionCount}`);
  check('DATASET', 'Entities', 'Products (Seeded Baseline)', '60', seededProductCount, seededProductCount === 60, `Total runtime products: ${productCount}`);
  check('DATASET', 'Entities', 'Shirt Products (Seeded Baseline)', '20', seededShirtCount, seededShirtCount === 20);
  check('DATASET', 'Entities', 'Trouser Products (Seeded Baseline)', '20', seededTrouserCount, seededTrouserCount === 20);
  check('DATASET', 'Entities', 'T-Shirt Products (Seeded Baseline)', '20', seededTshirtCount, seededTshirtCount === 20);
  check('DATASET', 'Entities', 'Product SKUs (Seeded Baseline)', '960', seededSkuCount, seededSkuCount === 960, `Total runtime SKUs: ${skuCount}`);
  check('DATASET', 'Entities', 'Suppliers', '40', supplierCount, supplierCount === 40);
  check('DATASET', 'Entities', 'Raw Materials', '80', materialCount, materialCount === 80);
  check('DATASET', 'Entities', 'Material Batches', '300', batchCount, batchCount === 300);
  check('DATASET', 'Entities', 'Fabric Rolls', '1,200', rollCount, rollCount === 1200);
  check('DATASET', 'Entities', 'BOM Versions', '180', bomVersionCount, bomVersionCount === 180);
  check('DATASET', 'Entities', 'Machines', '60', machineCount, machineCount === 60);
  check('DATASET', 'Entities', 'Production Orders', '150', prodOrderCount, prodOrderCount === 150);
  check('DATASET', 'Entities', 'Total Manufacturing Batches', '150', totalMfgBatches, totalMfgBatches === 150);
  check('DATASET', 'Entities', 'Active Manufacturing Batches', '15', activeMfgBatches, activeMfgBatches === 15);
  check('DATASET', 'Entities', 'Quality Inspections', '500', qcCount, qcCount === 500);
  check('DATASET', 'Entities', 'Wholesale Buyers', '50', buyerCount, buyerCount === 50);
  check('DATASET', 'Entities', 'Wholesale Orders', '250', wsOrderCount, wsOrderCount === 250);
  check('DATASET', 'Entities', 'Retail Orders (Seeded Baseline)', '2,000', seededRetailOrderCount, seededRetailOrderCount === 2000, `Total runtime retail orders: ${retailOrderCount}`);
  check('DATASET', 'Entities', 'Purchase Orders', '200', poCount, poCount === 200);
  check('DATASET', 'Entities', 'Coupons (Seeded Baseline)', '>= 20', couponCount, couponCount >= 20, `Total runtime coupons: ${couponCount}`);

  // =========================================================================
  // 3. DB-002: Historical Stock Ledger & Conservation Reconciliation
  // =========================================================================
  // Total stock positions: >= 8,640 (each SKU has 3 warehouses * 3 pools)
  const stockPosCount = await prisma.stockPosition.count();
  check('DB-002', 'Inventory', 'Stock Positions Total', '>= 8,640', stockPosCount, stockPosCount >= 8640 && stockPosCount % 9 === 0, `${skuCount} runtime SKUs × 3 WH × 3 pools`);

  // Math Invariant: available = saleable_on_hand - reserved - committed
  const invalidStockMath = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM stock_positions 
    WHERE available != (saleable_on_hand - reserved - committed)
  `;
  const invalidStockMathCount = invalidStockMath[0]?.count ?? 0;
  check('DB-002', 'Inventory', 'Available Math Invariant', '0 violations', invalidStockMathCount, invalidStockMathCount === 0);

  // Non-negative invariant
  const negativeStockRes = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM stock_positions 
    WHERE available < 0 OR saleable_on_hand < 0 OR reserved < 0 OR committed < 0
  `;
  const negativeStockCount = negativeStockRes[0]?.count ?? 0;
  check('DB-002', 'Inventory', 'Non-Negative Inventory', '0 violations', negativeStockCount, negativeStockCount === 0);

  // Historical ledger reconstruction:
  // For each stock position, net movements (inflows minus outflows) must equal closing saleable_on_hand
  const ledgerDiscrepancies = await prisma.$queryRaw<any[]>`
    WITH movement_summary AS (
      SELECT 
        COALESCE(dest_warehouse_id, source_warehouse_id) as warehouse_id,
        variant_id,
        COALESCE(dest_pool, source_pool) as pool,
        SUM(CASE 
          WHEN movement_type IN ('MANUFACTURING_RECEIPT', 'RESTOCKING', 'RETURN_RECEIPT') THEN quantity
          WHEN movement_type IN ('DISPATCH', 'DAMAGE', 'SCRAP') THEN -quantity
          ELSE 0
        END)::int as net_movement
      FROM stock_movements
      GROUP BY 1, 2, 3
    )
    SELECT COUNT(*)::int as count
    FROM stock_positions sp
    LEFT JOIN movement_summary ms 
      ON sp.warehouse_id = ms.warehouse_id 
      AND sp.variant_id = ms.variant_id 
      AND sp.pool = ms.pool
    WHERE sp.saleable_on_hand != COALESCE(ms.net_movement, 0)
  `;
  const ledgerDiscrepancyCount = ledgerDiscrepancies[0]?.count ?? 0;
  check(
    'DB-002',
    'Inventory',
    'Ledger Movement Reconciliation',
    '0 discrepancies',
    ledgerDiscrepancyCount,
    ledgerDiscrepancyCount === 0,
    'Closing on-hand == sum(inflows) - sum(outflows)'
  );

  // Active reservations count: 5 baseline seeded reservations (RES-00001 to RES-00005)
  const activeResCount = await prisma.stockReservation.count({ where: { status: 'PENDING' } });
  const seededActiveResCount = await prisma.stockReservation.count({
    where: {
      reservationNumber: { in: ['RES-00001', 'RES-00002', 'RES-00003', 'RES-00004', 'RES-00005'] },
      status: 'PENDING',
    },
  });
  check(
    'DB-002',
    'Inventory',
    'Active Checkout Reservations (Seeded Baseline)',
    '5',
    seededActiveResCount,
    seededActiveResCount === 5,
    `Total active reservations: ${activeResCount}`
  );

  // Scenario 02 Contention SKU: 1 unit available in Bangalore Online pool
  const scenario2Pos = await prisma.$queryRaw<any[]>`
    SELECT sp.saleable_on_hand, sp.reserved, sp.committed, sp.available, pv.sku
    FROM stock_positions sp
    JOIN warehouses w ON sp.warehouse_id = w.id
    JOIN product_variants pv ON sp.variant_id = pv.id
    WHERE w.code = 'WH-BLR-01' AND sp.pool = 'ONLINE' AND sp.saleable_on_hand = 1 AND sp.reserved = 0 AND sp.committed = 0
  `;
  const s2Available = scenario2Pos[0]?.available ?? 0;
  const s2Sku = scenario2Pos[0]?.sku ?? 'N/A';
  check('DB-002', 'Scenario', 'Scenario 02 Contention SKU Avail', '1', s2Available, s2Available === 1, s2Sku);

  // Scenario 04 COD Commitment: 1 unit committed
  const scenario4Pos = await prisma.$queryRaw<any[]>`
    SELECT sp.committed, pv.sku
    FROM stock_positions sp
    JOIN warehouses w ON sp.warehouse_id = w.id
    JOIN product_variants pv ON sp.variant_id = pv.id
    WHERE w.code = 'WH-BLR-01' AND sp.pool = 'ONLINE' AND sp.committed = 1
  `;
  const s4Committed = scenario4Pos[0]?.committed ?? 0;
  const s4Sku = scenario4Pos[0]?.sku ?? 'N/A';
  check('DB-002', 'Scenario', 'Scenario 04 COD Order Committed', '1', s4Committed, s4Committed === 1, `ORD-000004 committed stock (${s4Sku})`);

  // Scenario 05 Wholesale Commitment: 20 units committed
  const scenario5Pos = await prisma.$queryRaw<any[]>`
    SELECT sp.committed, pv.sku
    FROM stock_positions sp
    JOIN warehouses w ON sp.warehouse_id = w.id
    JOIN product_variants pv ON sp.variant_id = pv.id
    WHERE w.code = 'WH-BLR-01' AND sp.pool = 'WHOLESALE' AND sp.committed = 20
  `;
  const s5Committed = scenario5Pos[0]?.committed ?? 0;
  const s5Sku = scenario5Pos[0]?.sku ?? 'N/A';
  check('DB-002', 'Scenario', 'Scenario 05 Wholesale Order Committed', '20', s5Committed, s5Committed === 20, `WSO-00001 committed stock (${s5Sku})`);

  // =========================================================================
  // 4. DB-007: Fabric Rolls and Material Batches Mathematical Conservation
  // =========================================================================
  // 150 Fabric batches, 150 non-fabric batches
  const fabricBatchCount = await prisma.materialBatch.count({
    where: { material: { category: 'FABRIC' } },
  });
  const nonFabricBatchCount = await prisma.materialBatch.count({
    where: { material: { category: { not: 'FABRIC' } } },
  });
  check('DB-007', 'Manufacturing', 'Fabric Material Batches', '150', fabricBatchCount, fabricBatchCount === 150);
  check('DB-007', 'Manufacturing', 'Non-Fabric Material Batches', '150', nonFabricBatchCount, nonFabricBatchCount === 150);

  // Rolls per fabric batch == 8
  const rollsPerBatchDiscrepancies = await prisma.$queryRaw<any[]>`
    WITH roll_counts AS (
      SELECT material_batch_id, COUNT(*)::int as count
      FROM fabric_rolls GROUP BY material_batch_id
    )
    SELECT COUNT(*)::int as count FROM material_batches mb
    JOIN raw_materials rm ON mb.material_id = rm.id
    LEFT JOIN roll_counts rc ON mb.id = rc.material_batch_id
    WHERE rm.category = 'FABRIC' AND COALESCE(rc.count, 0) != 8
  `;
  const rpbErrors = rollsPerBatchDiscrepancies[0]?.count ?? 0;
  check('DB-007', 'Manufacturing', 'Fabric Rolls Per Batch (8)', '0 discrepancies', rpbErrors, rpbErrors === 0, '150 batches × 8 rolls = 1,200 rolls');

  // Non-fabric rolls count == 0
  const nonFabricRolls = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM fabric_rolls fr
    JOIN material_batches mb ON fr.material_batch_id = mb.id
    JOIN raw_materials rm ON mb.material_id = rm.id
    WHERE rm.category != 'FABRIC'
  `;
  const nonFabricRollErrors = nonFabricRolls[0]?.count ?? 0;
  check('DB-007', 'Manufacturing', 'Non-Fabric Batch Rolls (0)', '0 rolls', nonFabricRollErrors, nonFabricRollErrors === 0);

  // Sum of initial and remaining lengths strictly equal parent batch quantities
  const rollBatchSumMismatches = await prisma.$queryRaw<any[]>`
    WITH roll_sums AS (
      SELECT 
        material_batch_id,
        SUM(initial_length_meters) as sum_initial,
        SUM(remaining_length_meters) as sum_remaining
      FROM fabric_rolls GROUP BY material_batch_id
    )
    SELECT COUNT(*)::int as count FROM material_batches mb
    JOIN raw_materials rm ON mb.material_id = rm.id
    JOIN roll_sums rs ON mb.id = rs.material_batch_id
    WHERE rm.category = 'FABRIC' AND (
      ABS(mb.initial_quantity - rs.sum_initial) > 0.01 OR
      ABS(mb.remaining_quantity - rs.sum_remaining) > 0.01
    )
  `;
  const sumMismatchCount = rollBatchSumMismatches[0]?.count ?? 0;
  check(
    'DB-007',
    'Manufacturing',
    'Roll Sum == Batch Quantity Conservation',
    '0 mismatches',
    sumMismatchCount,
    sumMismatchCount === 0,
    'sum(rolls) == batch initial & remaining'
  );

  // =========================================================================
  // 5. DB-006: Manufacturing & Raw Material Lifecycle Reconciliation
  // =========================================================================
  // Material stock positions (80 materials * 3 warehouses = 240)
  const matStockCount = await prisma.materialStockPosition.count();
  check('DB-006', 'Materials', 'Material Stock Positions', '240', matStockCount, matStockCount === 240, '80 materials × 3 WH');

  // Material ledger reconstruction: on_hand == receipts - issues
  const matLedgerErrors = await prisma.$queryRaw<any[]>`
    WITH m_summary AS (
      SELECT 
        COALESCE(dest_warehouse_id, source_warehouse_id) as warehouse_id,
        material_id,
        SUM(CASE 
          WHEN movement_type = 'PURCHASE_RECEIPT' THEN quantity 
          WHEN movement_type = 'PRODUCTION_ISSUE' THEN -quantity 
          ELSE 0 
        END) as net_qty
      FROM material_movements
      GROUP BY 1, 2
    )
    SELECT COUNT(*)::int as count FROM material_stock_positions msp
    LEFT JOIN m_summary ms ON msp.warehouse_id = ms.warehouse_id AND msp.material_id = ms.material_id
    WHERE ABS(msp.physical_quantity - COALESCE(ms.net_qty, 0)) > 0.01
  `;
  const matLedgerErrorCount = matLedgerErrors[0]?.count ?? 0;
  check('DB-006', 'Materials', 'Material Ledger Reconciliation', '0 discrepancies', matLedgerErrorCount, matLedgerErrorCount === 0);

  // Work Orders (150 batches * 6 stages = 900 work orders)
  const workOrderCount = await prisma.workOrder.count();
  check('DB-006', 'Manufacturing', 'Total Work Orders (6 stages)', '900', workOrderCount, workOrderCount === 900, '150 batches × 6 stages');

  // Finished Goods Receipts <= Approved QC
  const fgReceiptDiscrepancies = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM finished_goods_receipts fgr
    JOIN quality_inspections qi ON fgr.quality_inspection_id = qi.id
    WHERE fgr.approved_quantity > qi.approved_quantity
  `;
  const fgReceiptErrors = fgReceiptDiscrepancies[0]?.count ?? 0;
  check('DB-006', 'Manufacturing', 'FG Receipts <= Approved QC', '0 violations', fgReceiptErrors, fgReceiptErrors === 0);

  // Manufacturing Costs: total == material + labor + machine + overhead
  const costSumDiscrepancies = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM manufacturing_costs
    WHERE total_manufacturing_cost_paise != (material_cost_paise + labor_cost_paise + machine_cost_paise + overhead_cost_paise)
  `;
  const costSumErrors = costSumDiscrepancies[0]?.count ?? 0;
  check('DB-006', 'Manufacturing', 'Cost Component Addition', '0 discrepancies', costSumErrors, costSumErrors === 0);

  // =========================================================================
  // 6. DB-008: Return and Exchange Counts & Chronology
  // =========================================================================
  const returnReqCount = await prisma.returnRequest.count();
  const seededReturnReqCount = await prisma.returnRequest.count({
    where: { returnNumber: { startsWith: 'RET-0' } },
  });
  const returnItemCount = await prisma.returnItem.count();
  const seededReturnItemCount = await prisma.returnItem.count({
    where: { id: { startsWith: 'ret-item-' } },
  });
  const returnReceiptCount = await prisma.returnReceipt.count();
  const returnInspectionCount = await prisma.returnInspection.count();
  const exchangeReqCount = await prisma.exchangeRequest.count();
  const refundRecordCount = await prisma.refundRecord.count();
  const seededRefundRecordCount = await prisma.refundRecord.count({
    where: { refundNumber: { startsWith: 'REF-0' } },
  });

  check(
    'DB-008',
    'Returns',
    'Return Requests (Seeded Baseline)',
    '150',
    seededReturnReqCount,
    seededReturnReqCount === 150,
    `Total runtime return requests: ${returnReqCount}`
  );
  check(
    'DB-008',
    'Returns',
    'Return Items (Seeded Baseline)',
    '150',
    seededReturnItemCount,
    seededReturnItemCount === 150,
    `Total runtime return items: ${returnItemCount}`
  );
  check('DB-008', 'Returns', 'Return Receipts', '150', returnReceiptCount, returnReceiptCount === 150);
  check('DB-008', 'Returns', 'Return Inspections', '150', returnInspectionCount, returnInspectionCount === 150);
  check('DB-008', 'Returns', 'Exchange Requests', '50', exchangeReqCount, exchangeReqCount === 50, '50 size exchanges');
  check(
    'DB-008',
    'Returns',
    'Refund Records (Seeded Baseline)',
    '100',
    seededRefundRecordCount,
    seededRefundRecordCount === 100,
    `Total runtime refunds: ${refundRecordCount}`
  );

  // Chronology: order <= return_req <= receipt <= inspection <= refund/exchange
  const chronologyViolations = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count 
    FROM return_requests rr
    JOIN retail_orders ro ON rr.retail_order_id = ro.id
    JOIN return_receipts rrcpt ON rrcpt.return_request_id = rr.id
    JOIN return_inspections ri ON ri.return_receipt_id = rrcpt.id
    WHERE ro.created_at > rr.requested_at 
       OR rr.requested_at > rrcpt.received_date 
       OR rrcpt.received_date > ri.inspected_at
  `;
  const chronoCount = chronologyViolations[0]?.count ?? 0;
  check('DB-008', 'Returns', 'Return Lifecycle Chronology', '0 violations', chronoCount, chronoCount === 0);

  // =========================================================================
  // 7. DB-003: Financial Metrics & Ledger Math Reconciliation
  // =========================================================================
  // 1. Retail Gross Merchandise Value (GMV)
  const gmvRes = await pool.query<{ gmv: string }>(`SELECT SUM(subtotal_paise)::text as gmv FROM retail_orders`);
  const gmvPaise = BigInt(gmvRes.rows[0].gmv || 0);

  // 2. Retail Net Revenue (Total Amount Paid)
  const netRevRes = await pool.query<{ net: string }>(`
    SELECT SUM(total_amount_paise)::text as net FROM retail_orders WHERE payment_status IN ('PAID', 'COD_PENDING')
  `);
  const netRevenuePaise = BigInt(netRevRes.rows[0].net || 0);

  // 3. Retail Discounts
  const discRes = await pool.query<{ disc: string }>(`SELECT SUM(discount_paise)::text as disc FROM retail_orders`);
  const discountsPaise = BigInt(discRes.rows[0].disc || 0);

  // 4. Retail Taxes (GST)
  const taxRes = await pool.query<{ tax: string }>(`SELECT SUM(tax_paise)::text as tax FROM retail_orders`);
  const taxesPaise = BigInt(taxRes.rows[0].tax || 0);

  // 5. Retail Shipping Collected
  const shipRes = await pool.query<{ ship: string }>(`SELECT SUM(shipping_charge_paise)::text as ship FROM retail_orders`);
  const shippingPaise = BigInt(shipRes.rows[0].ship || 0);

  // 6. Retail Refunds Processed
  const refRes = await pool.query<{ ref: string }>(`SELECT SUM(amount_paise)::text as ref FROM refund_records WHERE status = 'COMPLETED'`);
  const refundsPaise = BigInt(refRes.rows[0].ref || 0);

  // 7. Wholesale Gross Value
  const wsGrossRes = await pool.query<{ gross: string }>(`SELECT SUM(subtotal_paise)::text as gross FROM wholesale_orders`);
  const wsGrossPaise = BigInt(wsGrossRes.rows[0].gross || 0);

  // 8. Wholesale Net Value
  const wsNetRes = await pool.query<{ net: string }>(`SELECT SUM(total_amount_paise)::text as net FROM wholesale_orders`);
  const wsNetPaise = BigInt(wsNetRes.rows[0].net || 0);

  // 9. Wholesale Discounts
  const wsDiscRes = await pool.query<{ disc: string }>(`SELECT SUM(discount_paise)::text as disc FROM wholesale_orders`);
  const wsDiscountsPaise = BigInt(wsDiscRes.rows[0].disc || 0);

  // 10. Wholesale Taxes
  const wsTaxRes = await pool.query<{ tax: string }>(`SELECT SUM(tax_paise)::text as tax FROM wholesale_orders`);
  const wsTaxesPaise = BigInt(wsTaxRes.rows[0].tax || 0);

  // 11. Wholesale Receivables (Outstanding)
  const wsRecRes = await pool.query<{ rec: string }>(`
    SELECT SUM(total_amount_paise)::text as rec FROM wholesale_orders WHERE payment_status = 'PENDING'
  `);
  const wsReceivablesPaise = BigInt(wsRecRes.rows[0].rec || 0);

  // 12. Wholesale Cash Collected
  const wsCashRes = await pool.query<{ cash: string }>(`
    SELECT SUM(total_amount_paise)::text as cash FROM wholesale_orders WHERE payment_status = 'PAID'
  `);
  const wsCashCollectedPaise = BigInt(wsCashRes.rows[0].cash || 0);

  // 13. Raw Material Procurement Spend (Purchase Orders)
  const poSpendRes = await pool.query<{ spend: string }>(`SELECT SUM(total_amount_paise)::text as spend FROM purchase_orders`);
  const procurementSpendPaise = BigInt(poSpendRes.rows[0].spend || 0);

  // 14. Supplier Invoices Generated
  const sinvRes = await pool.query<{ inv: string }>(`SELECT SUM(total_amount_paise)::text as inv FROM supplier_invoices`);
  const supplierInvoicesPaise = BigInt(sinvRes.rows[0].inv || 0);

  // 15. Supplier Payments Executed
  const spayRes = await pool.query<{ pay: string }>(`SELECT SUM(amount_paise)::text as pay FROM supplier_payments`);
  const supplierPaymentsPaise = BigInt(spayRes.rows[0].pay || 0);

  // 16. Supplier Outstanding Payables
  const spayableRes = await pool.query<{ payable: string }>(`
    SELECT SUM(total_amount_paise - paid_amount_paise)::text as payable FROM supplier_invoices WHERE status != 'PAID'
  `);
  const supplierPayablesPaise = BigInt(spayableRes.rows[0].payable || 0);

  // 17. Manufacturing Direct Material Cost
  const mfgMatRes = await pool.query<{ mat: string }>(`SELECT SUM(material_cost_paise)::text as mat FROM manufacturing_costs`);
  const mfgMaterialCostPaise = BigInt(mfgMatRes.rows[0].mat || 0);

  // 18. Manufacturing Direct Labor Cost
  const mfgLabRes = await pool.query<{ lab: string }>(`SELECT SUM(labor_cost_paise)::text as lab FROM manufacturing_costs`);
  const mfgLaborCostPaise = BigInt(mfgLabRes.rows[0].lab || 0);

  // 19. Manufacturing Machine Cost
  const mfgMchRes = await pool.query<{ mch: string }>(`SELECT SUM(machine_cost_paise)::text as mch FROM manufacturing_costs`);
  const mfgMachineCostPaise = BigInt(mfgMchRes.rows[0].mch || 0);

  // 20. Manufacturing Factory Overhead
  const mfgOvhRes = await pool.query<{ ovh: string }>(`SELECT SUM(overhead_cost_paise)::text as ovh FROM manufacturing_costs`);
  const mfgOverheadCostPaise = BigInt(mfgOvhRes.rows[0].ovh || 0);

  // 21. Work-in-Progress (WIP) Valuation (active manufacturing batches planned quantity * unit cost)
  const wipRes = await pool.query<{ wip: string }>(`
    SELECT SUM(mb.input_quantity * mc.cost_per_unit_paise)::text as wip
    FROM manufacturing_batches mb
    JOIN manufacturing_costs mc ON mc.manufacturing_batch_id = mb.id
    WHERE mb.status = 'IN_PROGRESS'
  `);
  const wipValuationPaise = BigInt(wipRes.rows[0].wip || 0);

  // 22. Finished Goods Inventory Valuation (saleable on hand * wholesale price)
  const fgRes = await pool.query<{ fg: string }>(`
    SELECT SUM(sp.saleable_on_hand * pv.wholesale_price_paise)::text as fg
    FROM stock_positions sp
    JOIN product_variants pv ON sp.variant_id = pv.id
  `);
  const fgValuationPaise = BigInt(fgRes.rows[0].fg || 0);

  const financials: FinancialMetrics = {
    gmvPaise,
    netRevenuePaise,
    discountsPaise,
    taxesPaise,
    shippingPaise,
    refundsPaise,
    wsGrossPaise,
    wsNetPaise,
    wsDiscountsPaise,
    wsTaxesPaise,
    wsReceivablesPaise,
    wsCashCollectedPaise,
    procurementSpendPaise,
    supplierInvoicesPaise,
    supplierPaymentsPaise,
    supplierPayablesPaise,
    mfgMaterialCostPaise,
    mfgLaborCostPaise,
    mfgMachineCostPaise,
    mfgOverheadCostPaise,
    wipValuationPaise,
    fgValuationPaise,
  };

  // Check 1: Retail Order Math (Total == Subtotal - Discount + Tax + Shipping)
  const orderMathErrors = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM retail_orders
    WHERE total_amount_paise != (subtotal_paise - discount_paise + tax_paise + shipping_charge_paise)
  `;
  const orderMathCount = orderMathErrors[0]?.count ?? 0;
  check('DB-003', 'Financial', 'Retail Order Total Math', '0 violations', orderMathCount, orderMathCount === 0);

  // Check 2: Order Item Sum == Order Subtotal
  const orderItemSumErrors = await prisma.$queryRaw<any[]>`
    WITH item_sums AS (
      SELECT order_id, SUM(unit_price_paise * quantity)::int as sum_subtotal
      FROM order_items GROUP BY order_id
    )
    SELECT COUNT(*)::int as count FROM retail_orders ro
    JOIN item_sums isum ON ro.id = isum.order_id
    WHERE ro.subtotal_paise != isum.sum_subtotal
  `;
  const itemSumCount = orderItemSumErrors[0]?.count ?? 0;
  check('DB-003', 'Financial', 'Order Items Subtotal Addition', '0 discrepancies', itemSumCount, itemSumCount === 0);

  // Check 3: Payment Simulation Amount == Order Total
  const paymentSimErrors = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM payment_simulations ps
    JOIN retail_orders ro ON ps.order_id = ro.id
    WHERE ps.amount_paise != ro.total_amount_paise
  `;
  const paymentSimCount = paymentSimErrors[0]?.count ?? 0;
  check('DB-003', 'Financial', 'Payment Amount == Order Total', '0 discrepancies', paymentSimCount, paymentSimCount === 0);

  // Check 4: Refund Amount <= Payment Simulation Amount
  const refundOverpayErrors = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM refund_records rf
    JOIN retail_orders ro ON rf.retail_order_id = ro.id
    WHERE rf.amount_paise > ro.total_amount_paise
  `;
  const refundOverpayCount = refundOverpayErrors[0]?.count ?? 0;
  check('DB-003', 'Financial', 'Refund Amount <= Order Amount', '0 violations', refundOverpayCount, refundOverpayCount === 0);

  // Check 5: Supplier Invoices vs Payments
  const supplierPayErrors = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM supplier_invoices
    WHERE paid_amount_paise > total_amount_paise
  `;
  const supplierPayErrorCount = supplierPayErrors[0]?.count ?? 0;
  check('DB-003', 'Financial', 'Supplier Payments <= Invoice Total', '0 violations', supplierPayErrorCount, supplierPayErrorCount === 0);

  // Check 6: All amounts are positive integers in minor units (paise)
  const negativeAmountsRes = await pool.query<{ count: string }>(`
    SELECT (
      (SELECT COUNT(*) FROM retail_orders WHERE subtotal_paise < 0 OR total_amount_paise < 0) +
      (SELECT COUNT(*) FROM wholesale_orders WHERE subtotal_paise < 0 OR total_amount_paise < 0) +
      (SELECT COUNT(*) FROM order_items WHERE unit_price_paise < 0 OR total_amount_paise < 0) +
      (SELECT COUNT(*) FROM supplier_invoices WHERE total_amount_paise < 0)
    )::text as count
  `);
  const negAmtCount = parseInt(negativeAmountsRes.rows[0].count, 10);
  check('DB-003', 'Financial', 'All Amounts Positive Minor Units', '0 negative', negAmtCount, negAmtCount === 0);

  // =========================================================================
  // 8. Runtime Database Integrity & Business Reconciliation (COM-001)
  // =========================================================================
  // 1. Customer Address Ownership
  const orphanAddressRes = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM customer_addresses ca
    LEFT JOIN customers c ON ca.customer_id = c.id
    WHERE c.id IS NULL
  `;
  const orphanAddressCount = orphanAddressRes[0]?.count ?? 0;
  check('RUNTIME', 'Customer', 'Address Foreign Key Integrity', '0 orphans', orphanAddressCount, orphanAddressCount === 0);

  // 2. Default Shipping Address Uniqueness
  const duplicateDefaultShippingRes = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM (
      SELECT customer_id FROM customer_addresses
      WHERE is_default_shipping = true AND is_archived = false
      GROUP BY customer_id HAVING COUNT(*) > 1
    ) sub
  `;
  const dupDefShippingCount = duplicateDefaultShippingRes[0]?.count ?? 0;
  check('RUNTIME', 'Customer', 'Default Shipping Address Uniqueness', '0 violations', dupDefShippingCount, dupDefShippingCount === 0);

  // 3. Default Billing Address Uniqueness
  const duplicateDefaultBillingRes = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM (
      SELECT customer_id FROM customer_addresses
      WHERE is_default_billing = true AND is_archived = false
      GROUP BY customer_id HAVING COUNT(*) > 1
    ) sub
  `;
  const dupDefBillingCount = duplicateDefaultBillingRes[0]?.count ?? 0;
  check('RUNTIME', 'Customer', 'Default Billing Address Uniqueness', '0 violations', dupDefBillingCount, dupDefBillingCount === 0);

  // 4. Wishlist Item Integrity
  const orphanWishlistItemsRes = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM wishlist_items wi
    LEFT JOIN wishlists w ON wi.wishlist_id = w.id
    WHERE w.id IS NULL
  `;
  const orphanWishlistCount = orphanWishlistItemsRes[0]?.count ?? 0;
  check('RUNTIME', 'Wishlist', 'Wishlist Referential Integrity', '0 orphans', orphanWishlistCount, orphanWishlistCount === 0);

  // 5. Retail Order Customer Ownership
  const orphanOrdersRes = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM retail_orders ro
    LEFT JOIN customers c ON ro.customer_id = c.id
    WHERE c.id IS NULL
  `;
  const orphanOrdersCount = orphanOrdersRes[0]?.count ?? 0;
  check('RUNTIME', 'Orders', 'Order Customer Ownership Integrity', '0 orphans', orphanOrdersCount, orphanOrdersCount === 0);

  // 6. Return Item Quantity Integrity
  const invalidReturnQtyRes = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM return_items ri
    JOIN order_items oi ON ri.order_item_id = oi.id
    WHERE ri.quantity <= 0 OR ri.quantity > oi.quantity
  `;
  const invalidReturnQtyCount = invalidReturnQtyRes[0]?.count ?? 0;
  check('RUNTIME', 'AfterSales', 'Return Item Quantity Bounds', '0 violations', invalidReturnQtyCount, invalidReturnQtyCount === 0);

  // 7. Double-Entry Journal Balance Integrity (Phase 16/17)
  const unbalancedJournalsRes = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM (
      SELECT je.id
      FROM journal_entries je
      LEFT JOIN journal_lines jl ON jl.journal_id = je.id
      GROUP BY je.id, je.total_debit_paise, je.total_credit_paise
      HAVING je.total_debit_paise != je.total_credit_paise
         OR COALESCE(SUM(jl.debit_paise), 0) != je.total_debit_paise
         OR COALESCE(SUM(jl.credit_paise), 0) != je.total_credit_paise
    ) sub
  `;
  const unbalancedJournalCount = unbalancedJournalsRes[0]?.count ?? 0;
  check('RUNTIME', 'Finance', 'Double-Entry Journal Balance', '0 violations', unbalancedJournalCount, unbalancedJournalCount === 0);

  // 8. Inventory Cost Layers Non-Negative Integrity (Phase 16/17)
  const negativeCostLayersRes = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM inventory_cost_layers
    WHERE remaining_quantity < 0 OR remaining_total_paise < 0 OR original_quantity < 0 OR original_total_paise < 0
  `;
  const negativeCostLayersCount = negativeCostLayersRes[0]?.count ?? 0;
  check('RUNTIME', 'Finance', 'Inventory Cost Layers Non-Negative', '0 violations', negativeCostLayersCount, negativeCostLayersCount === 0);

  // 9. Audit Log Timestamp & Actor Integrity (Phase 17)
  const invalidAuditRes = await prisma.$queryRaw<any[]>`
    SELECT COUNT(*)::int as count FROM audit_logs
    WHERE action IS NULL OR action = '' OR resource_type IS NULL OR resource_type = ''
  `;
  const invalidAuditCount = invalidAuditRes[0]?.count ?? 0;
  check('RUNTIME', 'Security', 'Audit Log Required Metadata', '0 violations', invalidAuditCount, invalidAuditCount === 0);

  const allPassed = results.every((r) => r.passed);
  return { passed: allPassed, results, financials };
}

function formatPaiseToINR(paise: bigint): string {
  const rupees = Number(paise) / 100;
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(rupees);
}

async function main() {
  console.log('================================================================================');
  console.log('  RIVERRIDGE Comprehensive Database Integrity & Coverage Audit (Phase 02.1)');
  console.log('================================================================================');

  const { passed, results, financials } = await runComprehensiveAudit();

  console.log(`\n### 1. AUDIT CHECK RESULTS TABLE\n`);
  console.log(`| Code | Domain | Metric | Expected | Actual | Status | Notes |`);
  console.log(`| :--- | :--- | :--- | :--- | :--- | :---: | :--- |`);

  for (const r of results) {
    const status = r.passed ? 'PASS' : 'FAIL';
    console.log(`| ${r.code} | ${r.domain} | ${r.metric} | ${r.expected} | ${r.actual} | [${status}] | ${r.notes || ''} |`);
  }

  console.log(`\n### 2. SYNTHETIC DATASET FINANCIAL METRICS (22 METRICS)\n`);
  console.log(`| # | Metric Name | Value in Paise | Formatted in INR |`);
  console.log(`| :---: | :--- | :--- | :--- |`);
  console.log(`| 01 | Retail Gross Merchandise Value (GMV) | ${financials.gmvPaise.toString()} | ${formatPaiseToINR(financials.gmvPaise)} |`);
  console.log(`| 02 | Retail Net Revenue | ${financials.netRevenuePaise.toString()} | ${formatPaiseToINR(financials.netRevenuePaise)} |`);
  console.log(`| 03 | Retail Total Discounts | ${financials.discountsPaise.toString()} | ${formatPaiseToINR(financials.discountsPaise)} |`);
  console.log(`| 04 | Retail Taxes (GST) | ${financials.taxesPaise.toString()} | ${formatPaiseToINR(financials.taxesPaise)} |`);
  console.log(`| 05 | Retail Shipping Collected | ${financials.shippingPaise.toString()} | ${formatPaiseToINR(financials.shippingPaise)} |`);
  console.log(`| 06 | Retail Refunds Processed | ${financials.refundsPaise.toString()} | ${formatPaiseToINR(financials.refundsPaise)} |`);
  console.log(`| 07 | Wholesale Gross Value | ${financials.wsGrossPaise.toString()} | ${formatPaiseToINR(financials.wsGrossPaise)} |`);
  console.log(`| 08 | Wholesale Net Value | ${financials.wsNetPaise.toString()} | ${formatPaiseToINR(financials.wsNetPaise)} |`);
  console.log(`| 09 | Wholesale Discounts | ${financials.wsDiscountsPaise.toString()} | ${formatPaiseToINR(financials.wsDiscountsPaise)} |`);
  console.log(`| 10 | Wholesale Taxes | ${financials.wsTaxesPaise.toString()} | ${formatPaiseToINR(financials.wsTaxesPaise)} |`);
  console.log(`| 11 | Wholesale Receivables (Outstanding) | ${financials.wsReceivablesPaise.toString()} | ${formatPaiseToINR(financials.wsReceivablesPaise)} |`);
  console.log(`| 12 | Wholesale Cash Collected | ${financials.wsCashCollectedPaise.toString()} | ${formatPaiseToINR(financials.wsCashCollectedPaise)} |`);
  console.log(`| 13 | Raw Material Procurement Spend | ${financials.procurementSpendPaise.toString()} | ${formatPaiseToINR(financials.procurementSpendPaise)} |`);
  console.log(`| 14 | Supplier Invoices Generated | ${financials.supplierInvoicesPaise.toString()} | ${formatPaiseToINR(financials.supplierInvoicesPaise)} |`);
  console.log(`| 15 | Supplier Payments Executed | ${financials.supplierPaymentsPaise.toString()} | ${formatPaiseToINR(financials.supplierPaymentsPaise)} |`);
  console.log(`| 16 | Supplier Outstanding Payables | ${financials.supplierPayablesPaise.toString()} | ${formatPaiseToINR(financials.supplierPayablesPaise)} |`);
  console.log(`| 17 | Manufacturing Direct Material Cost | ${financials.mfgMaterialCostPaise.toString()} | ${formatPaiseToINR(financials.mfgMaterialCostPaise)} |`);
  console.log(`| 18 | Manufacturing Direct Labor Cost | ${financials.mfgLaborCostPaise.toString()} | ${formatPaiseToINR(financials.mfgLaborCostPaise)} |`);
  console.log(`| 19 | Manufacturing Machine Cost | ${financials.mfgMachineCostPaise.toString()} | ${formatPaiseToINR(financials.mfgMachineCostPaise)} |`);
  console.log(`| 20 | Manufacturing Factory Overhead | ${financials.mfgOverheadCostPaise.toString()} | ${formatPaiseToINR(financials.mfgOverheadCostPaise)} |`);
  console.log(`| 21 | Work-in-Progress (WIP) Valuation | ${financials.wipValuationPaise.toString()} | ${formatPaiseToINR(financials.wipValuationPaise)} |`);
  console.log(`| 22 | Finished Goods Inventory Valuation | ${financials.fgValuationPaise.toString()} | ${formatPaiseToINR(financials.fgValuationPaise)} |`);

  console.log('\n================================================================================');
  if (passed) {
    console.log('  ALL AUDIT CHECKS PASSED WITH ZERO DISCREPANCIES!');
    console.log('================================================================================\n');
    process.exit(0);
  } else {
    console.error('  ONE OR MORE AUDIT CHECKS FAILED! Review table above.');
    console.log('================================================================================\n');
    process.exit(1);
  }
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('Audit execution error:', err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
