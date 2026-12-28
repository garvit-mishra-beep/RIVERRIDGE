-- Phase 15: Manufacturing Execution System (MES), Cutting, Bundles, WIP, Maintenance, Packaging & Costing

-- 1. Extend existing tables
ALTER TABLE "workers"
  ADD COLUMN IF NOT EXISTS "skills_json" JSONB,
  ADD COLUMN IF NOT EXISTS "work_centre" TEXT;

ALTER TABLE "manufacturing_batches"
  ADD COLUMN IF NOT EXISTS "approved_quantity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "packaged_quantity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "received_quantity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "supervisor_worker_id" TEXT;

ALTER TABLE "work_orders"
  ADD COLUMN IF NOT EXISTS "depends_on_work_order_id" TEXT,
  ADD COLUMN IF NOT EXISTS "work_centre" TEXT,
  ADD COLUMN IF NOT EXISTS "skill_required" TEXT,
  ADD COLUMN IF NOT EXISTS "paused_minutes" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "last_resumed_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "completed_event_count" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "machine_downtime"
  ADD COLUMN IF NOT EXISTS "work_order_id" TEXT,
  ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'UNPLANNED';

ALTER TABLE "rework_orders"
  ADD COLUMN IF NOT EXISTS "work_order_id" TEXT,
  ADD COLUMN IF NOT EXISTS "machine_id" TEXT,
  ADD COLUMN IF NOT EXISTS "attempt_number" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "max_attempts" INTEGER NOT NULL DEFAULT 3,
  ADD COLUMN IF NOT EXISTS "labor_minutes" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "material_cost_paise" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "finished_goods_receipts"
  ADD COLUMN IF NOT EXISTS "production_order_id" TEXT,
  ADD COLUMN IF NOT EXISTS "allocation_pool" "InventoryPool" NOT NULL DEFAULT 'SHARED',
  ADD COLUMN IF NOT EXISTS "total_cost_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "idempotency_key" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "finished_goods_receipts_idempotency_key_key"
  ON "finished_goods_receipts"("idempotency_key");

ALTER TABLE "manufacturing_costs"
  ADD COLUMN IF NOT EXISTS "production_order_id" TEXT,
  ADD COLUMN IF NOT EXISTS "standard_cost_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "variance_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "is_cost_complete" BOOLEAN NOT NULL DEFAULT true;

-- 2. New Phase 15 tables
CREATE TABLE IF NOT EXISTS "material_issues" (
  "id" TEXT NOT NULL,
  "issue_number" TEXT NOT NULL,
  "production_order_id" TEXT NOT NULL,
  "manufacturing_batch_id" TEXT,
  "material_id" TEXT NOT NULL,
  "material_batch_id" TEXT,
  "fabric_roll_id" TEXT,
  "warehouse_id" TEXT NOT NULL,
  "issued_quantity" DECIMAL(12,2) NOT NULL,
  "consumed_quantity" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "returned_quantity" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "wasted_quantity" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "uom" "MaterialUom" NOT NULL,
  "unit_cost_paise" INTEGER NOT NULL DEFAULT 0,
  "is_additional_issue" BOOLEAN NOT NULL DEFAULT false,
  "reason" TEXT,
  "issued_by_worker_id" TEXT NOT NULL,
  "received_by_worker_id" TEXT,
  "idempotency_key" TEXT,
  "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "material_issues_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_material_issues_non_negative" CHECK ("issued_quantity" >= 0 AND "consumed_quantity" >= 0 AND "returned_quantity" >= 0 AND "wasted_quantity" >= 0),
  CONSTRAINT "chk_material_issues_balance" CHECK ("consumed_quantity" + "returned_quantity" + "wasted_quantity" <= "issued_quantity")
);
CREATE UNIQUE INDEX IF NOT EXISTS "material_issues_issue_number_key" ON "material_issues"("issue_number");
CREATE UNIQUE INDEX IF NOT EXISTS "material_issues_idempotency_key_key" ON "material_issues"("idempotency_key");
CREATE INDEX IF NOT EXISTS "material_issues_production_order_id_idx" ON "material_issues"("production_order_id");
CREATE INDEX IF NOT EXISTS "material_issues_manufacturing_batch_id_idx" ON "material_issues"("manufacturing_batch_id");
CREATE INDEX IF NOT EXISTS "material_issues_material_id_idx" ON "material_issues"("material_id");

CREATE TABLE IF NOT EXISTS "cutting_records" (
  "id" TEXT NOT NULL,
  "cutting_number" TEXT NOT NULL,
  "work_order_id" TEXT NOT NULL,
  "manufacturing_batch_id" TEXT NOT NULL,
  "fabric_roll_id" TEXT,
  "marker_ref" TEXT,
  "layers_count" INTEGER NOT NULL DEFAULT 1,
  "planned_cut_qty" INTEGER NOT NULL,
  "actual_cut_qty" INTEGER NOT NULL,
  "fabric_issued_meters" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "fabric_consumed_meters" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "cutting_loss_meters" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "reusable_remnant_meters" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "defective_panels" INTEGER NOT NULL DEFAULT 0,
  "recorded_by_worker_id" TEXT NOT NULL,
  "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cutting_records_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "cutting_records_cutting_number_key" ON "cutting_records"("cutting_number");
CREATE INDEX IF NOT EXISTS "cutting_records_manufacturing_batch_id_idx" ON "cutting_records"("manufacturing_batch_id");

CREATE TABLE IF NOT EXISTS "garment_bundles" (
  "id" TEXT NOT NULL,
  "bundle_code" TEXT NOT NULL,
  "manufacturing_batch_id" TEXT NOT NULL,
  "variant_id" TEXT NOT NULL,
  "work_order_id" TEXT,
  "parent_bundle_id" TEXT,
  "quantity" INTEGER NOT NULL,
  "stage_name" "ManufacturingStage" NOT NULL DEFAULT 'CUTTING',
  "location_code" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "qr_payload" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "garment_bundles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_garment_bundles_positive_qty" CHECK ("quantity" >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "garment_bundles_bundle_code_key" ON "garment_bundles"("bundle_code");
CREATE INDEX IF NOT EXISTS "garment_bundles_manufacturing_batch_id_idx" ON "garment_bundles"("manufacturing_batch_id");

CREATE TABLE IF NOT EXISTS "wip_transfers" (
  "id" TEXT NOT NULL,
  "transfer_number" TEXT NOT NULL,
  "manufacturing_batch_id" TEXT NOT NULL,
  "from_work_order_id" TEXT NOT NULL,
  "to_work_order_id" TEXT NOT NULL,
  "bundle_id" TEXT,
  "quantity" INTEGER NOT NULL,
  "from_location" TEXT,
  "to_location" TEXT,
  "transferred_by_worker_id" TEXT NOT NULL,
  "idempotency_key" TEXT,
  "transferred_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "wip_transfers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_wip_transfers_positive_qty" CHECK ("quantity" > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "wip_transfers_transfer_number_key" ON "wip_transfers"("transfer_number");
CREATE UNIQUE INDEX IF NOT EXISTS "wip_transfers_idempotency_key_key" ON "wip_transfers"("idempotency_key");
CREATE INDEX IF NOT EXISTS "wip_transfers_manufacturing_batch_id_idx" ON "wip_transfers"("manufacturing_batch_id");

CREATE TABLE IF NOT EXISTS "fabric_remnants" (
  "id" TEXT NOT NULL,
  "remnant_code" TEXT NOT NULL,
  "parent_roll_id" TEXT NOT NULL,
  "material_id" TEXT NOT NULL,
  "dye_lot" TEXT NOT NULL,
  "warehouse_id" TEXT NOT NULL,
  "length_meters" DECIMAL(10,2) NOT NULL,
  "width_inches" DECIMAL(6,2) NOT NULL DEFAULT 58,
  "unit_cost_paise" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
  "created_by_worker_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "fabric_remnants_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_fabric_remnants_positive_len" CHECK ("length_meters" > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "fabric_remnants_remnant_code_key" ON "fabric_remnants"("remnant_code");
CREATE INDEX IF NOT EXISTS "fabric_remnants_parent_roll_id_idx" ON "fabric_remnants"("parent_roll_id");

CREATE TABLE IF NOT EXISTS "machine_maintenances" (
  "id" TEXT NOT NULL,
  "maintenance_number" TEXT NOT NULL,
  "machine_id" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "priority" TEXT NOT NULL DEFAULT 'NORMAL',
  "scheduled_start" TIMESTAMP(3) NOT NULL,
  "scheduled_end" TIMESTAMP(3) NOT NULL,
  "actual_start" TIMESTAMP(3),
  "actual_end" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'SCHEDULED',
  "requested_by_worker_id" TEXT NOT NULL,
  "completed_by_worker_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "machine_maintenances_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "machine_maintenances_maintenance_number_key" ON "machine_maintenances"("maintenance_number");
CREATE INDEX IF NOT EXISTS "machine_maintenances_machine_id_idx" ON "machine_maintenances"("machine_id");

CREATE TABLE IF NOT EXISTS "production_exceptions" (
  "id" TEXT NOT NULL,
  "exception_number" TEXT NOT NULL,
  "production_order_id" TEXT NOT NULL,
  "manufacturing_batch_id" TEXT,
  "work_order_id" TEXT,
  "category" TEXT NOT NULL,
  "severity" TEXT NOT NULL DEFAULT 'MEDIUM',
  "description" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "reported_by_worker_id" TEXT NOT NULL,
  "resolved_by_worker_id" TEXT,
  "resolution_notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolved_at" TIMESTAMP(3),
  CONSTRAINT "production_exceptions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "production_exceptions_exception_number_key" ON "production_exceptions"("exception_number");
CREATE INDEX IF NOT EXISTS "production_exceptions_production_order_id_idx" ON "production_exceptions"("production_order_id");

CREATE TABLE IF NOT EXISTS "packaging_records" (
  "id" TEXT NOT NULL,
  "packaging_number" TEXT NOT NULL,
  "manufacturing_batch_id" TEXT NOT NULL,
  "quality_inspection_id" TEXT NOT NULL,
  "packed_quantity" INTEGER NOT NULL,
  "carton_count" INTEGER NOT NULL DEFAULT 1,
  "carton_code" TEXT,
  "packed_by_worker_id" TEXT NOT NULL,
  "idempotency_key" TEXT,
  "packed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "packaging_records_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_packaging_records_positive_qty" CHECK ("packed_quantity" > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "packaging_records_packaging_number_key" ON "packaging_records"("packaging_number");
CREATE UNIQUE INDEX IF NOT EXISTS "packaging_records_idempotency_key_key" ON "packaging_records"("idempotency_key");
CREATE INDEX IF NOT EXISTS "packaging_records_manufacturing_batch_id_idx" ON "packaging_records"("manufacturing_batch_id");
