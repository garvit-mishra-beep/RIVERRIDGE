-- Phase 14: Intelligent Production Planning, Demand Analysis, MRP, Finite Scheduling & Release

ALTER TABLE "production_recommendations"
  ADD COLUMN IF NOT EXISTS "planning_run_id" TEXT,
  ADD COLUMN IF NOT EXISTS "bom_version_id" TEXT,
  ADD COLUMN IF NOT EXISTS "route_id" TEXT,
  ADD COLUMN IF NOT EXISTS "allocation_pool" TEXT NOT NULL DEFAULT 'SHARED',
  ADD COLUMN IF NOT EXISTS "net_requirement" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "lot_rounded_quantity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "material_feasible" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "capacity_feasible" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "estimated_cost_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "explanation_json" JSONB,
  ADD COLUMN IF NOT EXISTS "blocking_constraints_json" JSONB,
  ADD COLUMN IF NOT EXISTS "released_order_id" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "production_recommendations_released_order_id_key" ON "production_recommendations"("released_order_id");

ALTER TABLE "production_orders"
  ADD COLUMN IF NOT EXISTS "planning_run_id" TEXT,
  ADD COLUMN IF NOT EXISTS "recommendation_id" TEXT,
  ADD COLUMN IF NOT EXISTS "route_id" TEXT,
  ADD COLUMN IF NOT EXISTS "allocation_pool" TEXT NOT NULL DEFAULT 'SHARED',
  ADD COLUMN IF NOT EXISTS "estimated_cost_paise" BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "idempotency_key" TEXT,
  ADD COLUMN IF NOT EXISTS "released_at" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "cancellation_reason" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "production_orders_recommendation_id_key" ON "production_orders"("recommendation_id");
CREATE UNIQUE INDEX IF NOT EXISTS "production_orders_idempotency_key_key" ON "production_orders"("idempotency_key");

ALTER TABLE "capacity_plans"
  ADD COLUMN IF NOT EXISTS "start_time" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "end_time" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "planned_minutes" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "work_centre" TEXT;

CREATE TABLE IF NOT EXISTS "planning_runs" (
  "id" TEXT NOT NULL,
  "run_number" TEXT NOT NULL,
  "horizon_days" INTEGER NOT NULL DEFAULT 30,
  "start_date" TIMESTAMP(3) NOT NULL,
  "end_date" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'CALCULATED',
  "is_scenario" BOOLEAN NOT NULL DEFAULT false,
  "scenario_name" TEXT,
  "scenario_overrides_json" JSONB,
  "snapshot_hash" TEXT,
  "version_number" INTEGER NOT NULL DEFAULT 1,
  "lock_version" INTEGER NOT NULL DEFAULT 1,
  "stale_reason" TEXT,
  "summary_json" JSONB,
  "created_by_worker_id" TEXT NOT NULL,
  "approved_by_worker_id" TEXT,
  "approved_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "planning_runs_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "planning_runs_run_number_key" ON "planning_runs"("run_number");

CREATE TABLE IF NOT EXISTS "shift_calendars" (
  "id" TEXT NOT NULL,
  "calendar_code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "shift_name" TEXT NOT NULL,
  "work_days_json" JSONB NOT NULL,
  "start_time_hhmm" TEXT NOT NULL,
  "end_time_hhmm" TEXT NOT NULL,
  "break_minutes" INTEGER NOT NULL DEFAULT 60,
  "efficiency_percent" INTEGER NOT NULL DEFAULT 85,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "shift_calendars_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "shift_calendars_calendar_code_key" ON "shift_calendars"("calendar_code");
