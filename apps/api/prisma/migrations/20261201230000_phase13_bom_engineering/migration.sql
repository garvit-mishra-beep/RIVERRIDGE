-- Phase 13: Product Engineering, Multi-Level BOM, Versioning, ECR, Routes, Tech Packs & Standard Costing

ALTER TABLE "boms"
  ADD COLUMN IF NOT EXISTS "bom_type" TEXT NOT NULL DEFAULT 'PRODUCT',
  ADD COLUMN IF NOT EXISTS "output_quantity" DECIMAL(10,4) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "output_uom" TEXT NOT NULL DEFAULT 'PIECES',
  ADD COLUMN IF NOT EXISTS "route_id" TEXT;

ALTER TABLE "bom_versions"
  ADD COLUMN IF NOT EXISTS "review_status" TEXT NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN IF NOT EXISTS "previous_version_id" TEXT,
  ADD COLUMN IF NOT EXISTS "lock_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "submitted_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "reviewer_notes" TEXT;

ALTER TABLE "bom_components"
  ADD COLUMN IF NOT EXISTS "child_bom_version_id" TEXT,
  ADD COLUMN IF NOT EXISTS "component_role" TEXT NOT NULL DEFAULT 'PRIMARY',
  ADD COLUMN IF NOT EXISTS "sequence_order" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "notes" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'bom_components_child_bom_version_id_fkey'
  ) THEN
    ALTER TABLE "bom_components"
      ADD CONSTRAINT "bom_components_child_bom_version_id_fkey"
      FOREIGN KEY ("child_bom_version_id") REFERENCES "bom_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "material_substitutions"
  ADD COLUMN IF NOT EXISTS "bom_component_id" TEXT,
  ADD COLUMN IF NOT EXISTS "product_id" TEXT,
  ADD COLUMN IF NOT EXISTS "color_compatible" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "width_compatible" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "cost_estimates"
  ADD COLUMN IF NOT EXISTS "estimated_machine_cost_paise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "has_missing_costs" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "snapshot_type" TEXT NOT NULL DEFAULT 'CURRENT',
  ADD COLUMN IF NOT EXISTS "notes" TEXT;

ALTER TABLE "manufacturing_routes"
  ADD COLUMN IF NOT EXISTS "version_number" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN IF NOT EXISTS "approved_by_worker_id" TEXT,
  ADD COLUMN IF NOT EXISTS "approved_at" TIMESTAMP(3);

ALTER TABLE "route_stages"
  ADD COLUMN IF NOT EXISTS "sam_minutes" DECIMAL(8,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "setup_minutes" DECIMAL(8,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "work_centre" TEXT,
  ADD COLUMN IF NOT EXISTS "requires_qc" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "depends_on_stage" INTEGER;

CREATE TABLE IF NOT EXISTS "engineering_change_requests" (
  "id" TEXT NOT NULL,
  "ecr_number" TEXT NOT NULL,
  "product_id" TEXT NOT NULL,
  "bom_id" TEXT,
  "current_version_id" TEXT,
  "executed_version_id" TEXT,
  "title" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "proposed_changes_json" JSONB NOT NULL,
  "impact_summary" TEXT,
  "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
  "requested_by_worker_id" TEXT NOT NULL,
  "reviewed_by_worker_id" TEXT,
  "target_effective_date" TIMESTAMP(3),
  "idempotency_key" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "engineering_change_requests_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "engineering_change_requests_ecr_number_key" ON "engineering_change_requests"("ecr_number");
CREATE UNIQUE INDEX IF NOT EXISTS "engineering_change_requests_idempotency_key_key" ON "engineering_change_requests"("idempotency_key");

CREATE TABLE IF NOT EXISTS "technical_packs" (
  "id" TEXT NOT NULL,
  "pack_code" TEXT NOT NULL,
  "product_id" TEXT NOT NULL,
  "bom_version_id" TEXT,
  "route_id" TEXT,
  "version_number" INTEGER NOT NULL DEFAULT 1,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "garment_description" TEXT,
  "construction_details" TEXT,
  "stitching_instructions" TEXT,
  "finishing_instructions" TEXT,
  "packaging_instructions" TEXT,
  "measurements_json" JSONB,
  "attachments_json" JSONB,
  "approved_by_worker_id" TEXT,
  "approved_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "technical_packs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "technical_packs_pack_code_key" ON "technical_packs"("pack_code");
