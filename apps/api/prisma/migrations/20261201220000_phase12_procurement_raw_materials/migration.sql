-- Phase 12: Procurement, Supplier Management, Raw Material Inventory, Fabric Rolls, Incoming QC & Payables

-- Alter existing tables (additive nullable / default columns)
ALTER TABLE "suppliers"
  ADD COLUMN IF NOT EXISTS "billing_address" TEXT,
  ADD COLUMN IF NOT EXISTS "dispatch_address" TEXT,
  ADD COLUMN IF NOT EXISTS "tax_identifier" TEXT,
  ADD COLUMN IF NOT EXISTS "notes" TEXT;

ALTER TABLE "supplier_materials"
  ADD COLUMN IF NOT EXISTS "purchase_unit" "MaterialUom",
  ADD COLUMN IF NOT EXISTS "conversion_factor" DECIMAL(10,4) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "order_multiple" DECIMAL(10,2) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "valid_until" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "specs_json" JSONB;

ALTER TABLE "purchase_requirements"
  ADD COLUMN IF NOT EXISTS "requisition_number" TEXT,
  ADD COLUMN IF NOT EXISTS "uom" "MaterialUom",
  ADD COLUMN IF NOT EXISTS "department" TEXT,
  ADD COLUMN IF NOT EXISTS "reason" TEXT,
  ADD COLUMN IF NOT EXISTS "source_type" TEXT NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN IF NOT EXISTS "requested_by_worker_id" TEXT,
  ADD COLUMN IF NOT EXISTS "approved_by_worker_id" TEXT,
  ADD COLUMN IF NOT EXISTS "approved_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "rejected_reason" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "purchase_requirements_requisition_number_key" ON "purchase_requirements"("requisition_number");

ALTER TABLE "purchase_orders"
  ADD COLUMN IF NOT EXISTS "requisition_id" TEXT,
  ADD COLUMN IF NOT EXISTS "quotation_id" TEXT,
  ADD COLUMN IF NOT EXISTS "warehouse_id" TEXT,
  ADD COLUMN IF NOT EXISTS "payment_terms" TEXT,
  ADD COLUMN IF NOT EXISTS "delivery_charge_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "tax_amount_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "discount_amount_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "amendment_version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "notes" TEXT;

ALTER TABLE "goods_receipts"
  ADD COLUMN IF NOT EXISTS "carrier_ref" TEXT,
  ADD COLUMN IF NOT EXISTS "storage_zone_id" TEXT,
  ADD COLUMN IF NOT EXISTS "idempotency_key" TEXT,
  ADD COLUMN IF NOT EXISTS "notes" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "goods_receipts_idempotency_key_key" ON "goods_receipts"("idempotency_key");

ALTER TABLE "supplier_invoices"
  ADD COLUMN IF NOT EXISTS "goods_receipt_id" TEXT,
  ADD COLUMN IF NOT EXISTS "subtotal_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "tax_amount_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "discount_amount_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "delivery_charge_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "three_way_match_status" TEXT NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS "match_discrepancy_notes" TEXT,
  ADD COLUMN IF NOT EXISTS "approved_by_worker_id" TEXT,
  ADD COLUMN IF NOT EXISTS "approved_at" TIMESTAMP(3);

ALTER TABLE "supplier_payments"
  ADD COLUMN IF NOT EXISTS "payment_type" TEXT NOT NULL DEFAULT 'INVOICE_PAYMENT',
  ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'COMPLETED',
  ADD COLUMN IF NOT EXISTS "idempotency_key" TEXT,
  ADD COLUMN IF NOT EXISTS "notes" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "supplier_payments_idempotency_key_key" ON "supplier_payments"("idempotency_key");

ALTER TABLE "raw_materials"
  ADD COLUMN IF NOT EXISTS "purchase_uom" "MaterialUom",
  ADD COLUMN IF NOT EXISTS "conversion_factor" DECIMAL(10,4) NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "storage_requirements" TEXT,
  ADD COLUMN IF NOT EXISTS "fabric_composition" TEXT,
  ADD COLUMN IF NOT EXISTS "fabric_color" TEXT,
  ADD COLUMN IF NOT EXISTS "gsm" INTEGER,
  ADD COLUMN IF NOT EXISTS "width_inches" DECIMAL(6,2),
  ADD COLUMN IF NOT EXISTS "weave_construction" TEXT,
  ADD COLUMN IF NOT EXISTS "finish_type" TEXT,
  ADD COLUMN IF NOT EXISTS "shrinkage_percent" DECIMAL(5,2),
  ADD COLUMN IF NOT EXISTS "stretch_type" TEXT,
  ADD COLUMN IF NOT EXISTS "requires_dye_lot" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "requires_inspection" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "material_batches"
  ADD COLUMN IF NOT EXISTS "goods_receipt_id" TEXT,
  ADD COLUMN IF NOT EXISTS "quarantined_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "rejected_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "storage_zone_id" TEXT;

ALTER TABLE "fabric_rolls"
  ADD COLUMN IF NOT EXISTS "supplier_roll_ref" TEXT,
  ADD COLUMN IF NOT EXISTS "weight_kg" DECIMAL(8,3),
  ADD COLUMN IF NOT EXISTS "unit_cost_paise" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "parent_roll_id" TEXT,
  ADD COLUMN IF NOT EXISTS "storage_zone_id" TEXT;

ALTER TABLE "material_stock_positions"
  ADD COLUMN IF NOT EXISTS "rejected_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "in_transit_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "issued_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0;

ALTER TABLE "material_movements"
  ADD COLUMN IF NOT EXISTS "storage_zone_id" TEXT,
  ADD COLUMN IF NOT EXISTS "previous_balance" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "resulting_balance" DECIMAL(10,2),
  ADD COLUMN IF NOT EXISTS "quality_classification" TEXT,
  ADD COLUMN IF NOT EXISTS "correlation_id" TEXT;

-- New Phase 12 Tables
CREATE TABLE IF NOT EXISTS "requests_for_quotation" (
  "id" TEXT NOT NULL,
  "rfq_number" TEXT NOT NULL,
  "requisition_id" TEXT,
  "title" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "response_deadline" TIMESTAMP(3) NOT NULL,
  "items_json" JSONB NOT NULL,
  "supplier_ids_json" JSONB NOT NULL,
  "notes" TEXT,
  "created_by_worker_id" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "requests_for_quotation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "requests_for_quotation_rfq_number_key" ON "requests_for_quotation"("rfq_number");

CREATE TABLE IF NOT EXISTS "supplier_quotations" (
  "id" TEXT NOT NULL,
  "quotation_number" TEXT NOT NULL,
  "rfq_id" TEXT,
  "supplier_id" TEXT NOT NULL,
  "material_id" TEXT NOT NULL,
  "quoted_quantity" DECIMAL(10,2) NOT NULL,
  "uom" "MaterialUom" NOT NULL,
  "unit_price_paise" INTEGER NOT NULL,
  "discount_paise" BIGINT NOT NULL DEFAULT 0,
  "tax_paise" BIGINT NOT NULL DEFAULT 0,
  "delivery_charge_paise" BIGINT NOT NULL DEFAULT 0,
  "min_order_quantity" DECIMAL(10,2) NOT NULL DEFAULT 1,
  "lead_time_days" INTEGER NOT NULL DEFAULT 14,
  "estimated_delivery_date" TIMESTAMP(3),
  "payment_terms" TEXT NOT NULL DEFAULT 'NET_30',
  "valid_until" TIMESTAMP(3) NOT NULL,
  "specs_compliant" BOOLEAN NOT NULL DEFAULT true,
  "notes" TEXT,
  "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
  "converted_po_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "supplier_quotations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "supplier_quotations_rfq_id_fkey" FOREIGN KEY ("rfq_id") REFERENCES "requests_for_quotation"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "supplier_quotations_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_quotations_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_quotations_quotation_number_key" ON "supplier_quotations"("quotation_number");

CREATE TABLE IF NOT EXISTS "material_transfers" (
  "id" TEXT NOT NULL,
  "transfer_number" TEXT NOT NULL,
  "source_warehouse_id" TEXT NOT NULL,
  "dest_warehouse_id" TEXT NOT NULL,
  "source_zone_id" TEXT,
  "dest_zone_id" TEXT,
  "material_id" TEXT NOT NULL,
  "material_batch_id" TEXT,
  "fabric_roll_id" TEXT,
  "quantity" DECIMAL(10,2) NOT NULL,
  "received_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "discrepancy_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "uom" "MaterialUom" NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "requested_by_worker_id" TEXT NOT NULL,
  "approved_by_worker_id" TEXT,
  "dispatched_at" TIMESTAMP(3),
  "received_at" TIMESTAMP(3),
  "idempotency_key" TEXT,
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "material_transfers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "material_transfers_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "material_transfers_transfer_number_key" ON "material_transfers"("transfer_number");
CREATE UNIQUE INDEX IF NOT EXISTS "material_transfers_idempotency_key_key" ON "material_transfers"("idempotency_key");

CREATE TABLE IF NOT EXISTS "material_adjustments" (
  "id" TEXT NOT NULL,
  "adjustment_number" TEXT NOT NULL,
  "warehouse_id" TEXT NOT NULL,
  "material_id" TEXT NOT NULL,
  "material_batch_id" TEXT,
  "fabric_roll_id" TEXT,
  "adjustment_type" TEXT NOT NULL,
  "quantity_delta" DECIMAL(10,2) NOT NULL,
  "uom" "MaterialUom" NOT NULL,
  "reason" TEXT NOT NULL,
  "notes" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "requested_by_worker_id" TEXT NOT NULL,
  "approved_by_worker_id" TEXT,
  "approved_at" TIMESTAMP(3),
  "idempotency_key" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "material_adjustments_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "material_adjustments_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "material_adjustments_adjustment_number_key" ON "material_adjustments"("adjustment_number");
CREATE UNIQUE INDEX IF NOT EXISTS "material_adjustments_idempotency_key_key" ON "material_adjustments"("idempotency_key");

CREATE TABLE IF NOT EXISTS "material_counts" (
  "id" TEXT NOT NULL,
  "count_number" TEXT NOT NULL,
  "warehouse_id" TEXT NOT NULL,
  "material_id" TEXT NOT NULL,
  "count_type" TEXT NOT NULL DEFAULT 'CYCLE',
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "expected_quantity" DECIMAL(10,2) NOT NULL,
  "counted_quantity" DECIMAL(10,2),
  "discrepancy_quantity" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "uom" "MaterialUom" NOT NULL,
  "observed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reconciled_at" TIMESTAMP(3),
  "created_by_worker_id" TEXT NOT NULL,
  "approved_by_worker_id" TEXT,
  "idempotency_key" TEXT,
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "material_counts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "material_counts_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "material_counts_count_number_key" ON "material_counts"("count_number");
CREATE UNIQUE INDEX IF NOT EXISTS "material_counts_idempotency_key_key" ON "material_counts"("idempotency_key");

CREATE TABLE IF NOT EXISTS "supplier_returns" (
  "id" TEXT NOT NULL,
  "return_number" TEXT NOT NULL,
  "supplier_id" TEXT NOT NULL,
  "purchase_order_id" TEXT,
  "goods_receipt_id" TEXT,
  "material_id" TEXT NOT NULL,
  "material_batch_id" TEXT,
  "fabric_roll_id" TEXT,
  "quantity" DECIMAL(10,2) NOT NULL,
  "uom" "MaterialUom" NOT NULL,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'REQUESTED',
  "credit_amount_paise" BIGINT NOT NULL DEFAULT 0,
  "requested_by_worker_id" TEXT NOT NULL,
  "approved_by_worker_id" TEXT,
  "dispatched_at" TIMESTAMP(3),
  "idempotency_key" TEXT,
  "notes" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "supplier_returns_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "supplier_returns_supplier_id_fkey" FOREIGN KEY ("supplier_id") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "supplier_returns_material_id_fkey" FOREIGN KEY ("material_id") REFERENCES "raw_materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_returns_return_number_key" ON "supplier_returns"("return_number");
CREATE UNIQUE INDEX IF NOT EXISTS "supplier_returns_idempotency_key_key" ON "supplier_returns"("idempotency_key");
