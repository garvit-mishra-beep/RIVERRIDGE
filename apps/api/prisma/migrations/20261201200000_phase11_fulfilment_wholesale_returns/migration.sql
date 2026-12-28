-- Phase 11: Retail Fulfilment, Wholesale Operations, Logistics, COD & Returns Extensions

ALTER TABLE "retail_orders"
  ADD COLUMN "cancellation_reason" TEXT,
  ADD COLUMN "cancelled_by_worker_id" TEXT,
  ADD COLUMN "cod_collected_at" TIMESTAMP(3),
  ADD COLUMN "cod_collected_by_worker_id" TEXT;

ALTER TABLE "wholesale_orders"
  ADD COLUMN "cancelled_at" TIMESTAMP(3),
  ADD COLUMN "cancellation_reason" TEXT,
  ADD COLUMN "notes" TEXT,
  ADD COLUMN "created_by_worker_id" TEXT,
  ADD COLUMN "approved_by_worker_id" TEXT;

ALTER TABLE "fulfilment_orders"
  ADD COLUMN "idempotency_key" TEXT,
  ADD COLUMN "notes" TEXT;

CREATE UNIQUE INDEX "fulfilment_orders_idempotency_key_key" ON "fulfilment_orders"("idempotency_key");

ALTER TABLE "shipments"
  ADD COLUMN "idempotency_key" TEXT,
  ADD COLUMN "dispatched_by_worker_id" TEXT,
  ADD COLUMN "delivered_by_worker_id" TEXT;

CREATE UNIQUE INDEX "shipments_idempotency_key_key" ON "shipments"("idempotency_key");

ALTER TABLE "return_requests"
  ADD COLUMN "rejected_at" TIMESTAMP(3),
  ADD COLUMN "rejection_reason" TEXT,
  ADD COLUMN "rejected_by_worker_id" TEXT,
  ADD COLUMN "notes" TEXT;

ALTER TABLE "refund_records"
  ADD COLUMN "approved_by_worker_id" TEXT,
  ADD COLUMN "notes" TEXT;
