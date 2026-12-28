-- Phase 10 Inventory & Warehouse Management System Migration

-- 1. Extend warehouses
ALTER TABLE "warehouses"
  ADD COLUMN "city" TEXT,
  ADD COLUMN "state" TEXT,
  ADD COLUMN "pincode" TEXT,
  ADD COLUMN "contact_phone" TEXT,
  ADD COLUMN "notes" TEXT;

-- 2. Extend storage_zones
ALTER TABLE "storage_zones"
  ADD COLUMN "is_active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "capacity_units" INTEGER;

ALTER TABLE "storage_zones"
  ADD CONSTRAINT "chk_storage_zones_capacity_non_neg"
  CHECK ("capacity_units" IS NULL OR "capacity_units" >= 0);

-- 3. Extend stock_positions with non-saleable segregation, in-transit visibility, storage zone & threshold
ALTER TABLE "stock_positions"
  ADD COLUMN "storage_zone_id" TEXT,
  ADD COLUMN "quarantined" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "damaged" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "rejected" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "in_transit" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "low_stock_threshold" INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "stock_positions"
  ADD CONSTRAINT "stock_positions_storage_zone_id_fkey"
  FOREIGN KEY ("storage_zone_id") REFERENCES "storage_zones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "stock_positions"
  ADD CONSTRAINT "chk_stock_positions_non_saleable_non_neg"
  CHECK ("quarantined" >= 0 AND "damaged" >= 0 AND "rejected" >= 0 AND "in_transit" >= 0 AND "low_stock_threshold" >= 0);

-- 4. Extend stock_movements for correlation, compensating reversal, zones & quality status
ALTER TABLE "stock_movements"
  ADD COLUMN "source_storage_zone_id" TEXT,
  ADD COLUMN "dest_storage_zone_id" TEXT,
  ADD COLUMN "correlation_id" TEXT,
  ADD COLUMN "reversed_movement_id" TEXT,
  ADD COLUMN "quality_status_before" TEXT,
  ADD COLUMN "quality_status_after" TEXT;

CREATE UNIQUE INDEX "stock_movements_reversed_movement_id_key" ON "stock_movements"("reversed_movement_id");
CREATE INDEX "stock_movements_correlation_id_idx" ON "stock_movements"("correlation_id");
CREATE INDEX "stock_movements_created_at_idx" ON "stock_movements"("created_at");

ALTER TABLE "stock_movements"
  ADD CONSTRAINT "stock_movements_reversed_movement_id_fkey"
  FOREIGN KEY ("reversed_movement_id") REFERENCES "stock_movements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 5. Create stock_transfers & stock_transfer_items
CREATE TABLE "stock_transfers" (
  "id" TEXT NOT NULL,
  "transfer_number" TEXT NOT NULL,
  "source_warehouse_id" TEXT NOT NULL,
  "dest_warehouse_id" TEXT NOT NULL,
  "status" "StockTransferStatus" NOT NULL DEFAULT 'DRAFT',
  "reason" TEXT NOT NULL,
  "notes" TEXT,
  "requested_by_worker_id" TEXT NOT NULL,
  "approved_by_worker_id" TEXT,
  "dispatched_by_worker_id" TEXT,
  "received_by_worker_id" TEXT,
  "requested_at" TIMESTAMP(3),
  "approved_at" TIMESTAMP(3),
  "dispatched_at" TIMESTAMP(3),
  "received_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "stock_transfers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_stock_transfers_distinct_wh" CHECK ("source_warehouse_id" <> "dest_warehouse_id")
);

CREATE UNIQUE INDEX "stock_transfers_transfer_number_key" ON "stock_transfers"("transfer_number");
CREATE INDEX "stock_transfers_status_created_at_idx" ON "stock_transfers"("status", "created_at");
CREATE INDEX "stock_transfers_source_warehouse_id_dest_warehouse_id_idx" ON "stock_transfers"("source_warehouse_id", "dest_warehouse_id");

ALTER TABLE "stock_transfers"
  ADD CONSTRAINT "stock_transfers_source_warehouse_id_fkey" FOREIGN KEY ("source_warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_transfers_dest_warehouse_id_fkey" FOREIGN KEY ("dest_warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_transfers_requested_by_worker_id_fkey" FOREIGN KEY ("requested_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_transfers_approved_by_worker_id_fkey" FOREIGN KEY ("approved_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_transfers_dispatched_by_worker_id_fkey" FOREIGN KEY ("dispatched_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_transfers_received_by_worker_id_fkey" FOREIGN KEY ("received_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "stock_transfer_items" (
  "id" TEXT NOT NULL,
  "transfer_id" TEXT NOT NULL,
  "variant_id" TEXT NOT NULL,
  "batch_id" TEXT,
  "source_pool" "InventoryPool" NOT NULL,
  "dest_pool" "InventoryPool" NOT NULL,
  "requested_qty" INTEGER NOT NULL,
  "dispatched_qty" INTEGER NOT NULL DEFAULT 0,
  "received_qty" INTEGER NOT NULL DEFAULT 0,
  "damaged_qty" INTEGER NOT NULL DEFAULT 0,
  "discrepancy_qty" INTEGER NOT NULL DEFAULT 0,
  "discrepancy_reason" TEXT,

  CONSTRAINT "stock_transfer_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_stock_transfer_items_qty" CHECK (
    "requested_qty" > 0 AND "dispatched_qty" >= 0 AND "received_qty" >= 0 AND "damaged_qty" >= 0 AND "discrepancy_qty" >= 0
  )
);

CREATE INDEX "stock_transfer_items_transfer_id_idx" ON "stock_transfer_items"("transfer_id");
CREATE INDEX "stock_transfer_items_variant_id_idx" ON "stock_transfer_items"("variant_id");

ALTER TABLE "stock_transfer_items"
  ADD CONSTRAINT "stock_transfer_items_transfer_id_fkey" FOREIGN KEY ("transfer_id") REFERENCES "stock_transfers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_transfer_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_transfer_items_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "finished_goods_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 6. Create stock_adjustments
CREATE TABLE "stock_adjustments" (
  "id" TEXT NOT NULL,
  "adjustment_number" TEXT NOT NULL,
  "warehouse_id" TEXT NOT NULL,
  "storage_zone_id" TEXT,
  "variant_id" TEXT NOT NULL,
  "batch_id" TEXT,
  "pool" "InventoryPool" NOT NULL,
  "adjustment_type" "StockAdjustmentType" NOT NULL,
  "quantity_delta" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "notes" TEXT,
  "status" "StockAdjustmentStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
  "requested_by_worker_id" TEXT NOT NULL,
  "approved_by_worker_id" TEXT,
  "rejected_by_worker_id" TEXT,
  "rejection_reason" TEXT,
  "idempotency_key" TEXT,
  "stock_movement_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "approved_at" TIMESTAMP(3),

  CONSTRAINT "stock_adjustments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_stock_adjustments_delta_nonzero" CHECK ("quantity_delta" <> 0)
);

CREATE UNIQUE INDEX "stock_adjustments_adjustment_number_key" ON "stock_adjustments"("adjustment_number");
CREATE UNIQUE INDEX "stock_adjustments_idempotency_key_key" ON "stock_adjustments"("idempotency_key");
CREATE INDEX "stock_adjustments_status_created_at_idx" ON "stock_adjustments"("status", "created_at");
CREATE INDEX "stock_adjustments_warehouse_id_variant_id_idx" ON "stock_adjustments"("warehouse_id", "variant_id");

ALTER TABLE "stock_adjustments"
  ADD CONSTRAINT "stock_adjustments_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_adjustments_storage_zone_id_fkey" FOREIGN KEY ("storage_zone_id") REFERENCES "storage_zones"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_adjustments_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_adjustments_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "finished_goods_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_adjustments_requested_by_worker_id_fkey" FOREIGN KEY ("requested_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_adjustments_approved_by_worker_id_fkey" FOREIGN KEY ("approved_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_adjustments_rejected_by_worker_id_fkey" FOREIGN KEY ("rejected_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 7. Create stock_counts & stock_count_items
CREATE TABLE "stock_counts" (
  "id" TEXT NOT NULL,
  "count_number" TEXT NOT NULL,
  "warehouse_id" TEXT NOT NULL,
  "storage_zone_id" TEXT,
  "count_type" "StockCountType" NOT NULL DEFAULT 'CYCLE',
  "status" "StockCountStatus" NOT NULL DEFAULT 'DRAFT',
  "cutoff_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notes" TEXT,
  "created_by_worker_id" TEXT NOT NULL,
  "submitted_by_worker_id" TEXT,
  "approved_by_worker_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "submitted_at" TIMESTAMP(3),
  "approved_at" TIMESTAMP(3),

  CONSTRAINT "stock_counts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "stock_counts_count_number_key" ON "stock_counts"("count_number");
CREATE INDEX "stock_counts_status_created_at_idx" ON "stock_counts"("status", "created_at");

ALTER TABLE "stock_counts"
  ADD CONSTRAINT "stock_counts_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_counts_storage_zone_id_fkey" FOREIGN KEY ("storage_zone_id") REFERENCES "storage_zones"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_counts_created_by_worker_id_fkey" FOREIGN KEY ("created_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_counts_submitted_by_worker_id_fkey" FOREIGN KEY ("submitted_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_counts_approved_by_worker_id_fkey" FOREIGN KEY ("approved_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "stock_count_items" (
  "id" TEXT NOT NULL,
  "count_id" TEXT NOT NULL,
  "variant_id" TEXT NOT NULL,
  "pool" "InventoryPool" NOT NULL,
  "expected_qty_at_cutoff" INTEGER NOT NULL,
  "counted_qty" INTEGER,
  "intervening_net_movement_qty" INTEGER NOT NULL DEFAULT 0,
  "variance_qty" INTEGER NOT NULL DEFAULT 0,
  "notes" TEXT,
  "reconciled_adjustment_id" TEXT,

  CONSTRAINT "stock_count_items_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_stock_count_items_qty" CHECK ("expected_qty_at_cutoff" >= 0 AND ("counted_qty" IS NULL OR "counted_qty" >= 0))
);

CREATE UNIQUE INDEX "stock_count_items_count_id_variant_id_pool_key" ON "stock_count_items"("count_id", "variant_id", "pool");

ALTER TABLE "stock_count_items"
  ADD CONSTRAINT "stock_count_items_count_id_fkey" FOREIGN KEY ("count_id") REFERENCES "stock_counts"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_count_items_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 8. Create pool_reallocation_requests
CREATE TABLE "pool_reallocation_requests" (
  "id" TEXT NOT NULL,
  "request_number" TEXT NOT NULL,
  "warehouse_id" TEXT NOT NULL,
  "variant_id" TEXT NOT NULL,
  "source_pool" "InventoryPool" NOT NULL,
  "dest_pool" "InventoryPool" NOT NULL,
  "quantity" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "status" "PoolReallocationStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
  "requested_by_worker_id" TEXT NOT NULL,
  "approved_by_worker_id" TEXT,
  "rejection_reason" TEXT,
  "idempotency_key" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  "approved_at" TIMESTAMP(3),

  CONSTRAINT "pool_reallocation_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_pool_realloc_qty_pos" CHECK ("quantity" > 0 AND "source_pool" <> "dest_pool")
);

CREATE UNIQUE INDEX "pool_reallocation_requests_request_number_key" ON "pool_reallocation_requests"("request_number");
CREATE UNIQUE INDEX "pool_reallocation_requests_idempotency_key_key" ON "pool_reallocation_requests"("idempotency_key");
CREATE INDEX "pool_reallocation_requests_status_created_at_idx" ON "pool_reallocation_requests"("status", "created_at");

ALTER TABLE "pool_reallocation_requests"
  ADD CONSTRAINT "pool_reallocation_requests_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "pool_reallocation_requests_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "pool_reallocation_requests_requested_by_worker_id_fkey" FOREIGN KEY ("requested_by_worker_id") REFERENCES "workers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "pool_reallocation_requests_approved_by_worker_id_fkey" FOREIGN KEY ("approved_by_worker_id") REFERENCES "workers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- 9. Create stock_batch_balances with NULLS NOT DISTINCT uniqueness across nullable zone/batch
CREATE TABLE "stock_batch_balances" (
  "id" TEXT NOT NULL,
  "warehouse_id" TEXT NOT NULL,
  "storage_zone_id" TEXT,
  "variant_id" TEXT NOT NULL,
  "batch_id" TEXT,
  "pool" "InventoryPool" NOT NULL,
  "quality_status" TEXT NOT NULL DEFAULT 'SALEABLE',
  "quantity" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "stock_batch_balances_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_stock_batch_balances_qty_non_neg" CHECK ("quantity" >= 0)
);

CREATE UNIQUE INDEX "stock_batch_balances_unique_key"
  ON "stock_batch_balances"("warehouse_id", "storage_zone_id", "variant_id", "batch_id", "pool", "quality_status") NULLS NOT DISTINCT;
CREATE INDEX "stock_batch_balances_variant_id_warehouse_id_idx" ON "stock_batch_balances"("variant_id", "warehouse_id");

ALTER TABLE "stock_batch_balances"
  ADD CONSTRAINT "stock_batch_balances_warehouse_id_fkey" FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_batch_balances_storage_zone_id_fkey" FOREIGN KEY ("storage_zone_id") REFERENCES "storage_zones"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_batch_balances_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "product_variants"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "stock_batch_balances_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "finished_goods_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;
