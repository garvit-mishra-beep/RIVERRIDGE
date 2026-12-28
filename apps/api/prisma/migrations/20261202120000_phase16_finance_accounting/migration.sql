-- Phase 16: Double-Entry Accounting, Chart of Accounts, Cost Layers, Budgets & Finance Policies

CREATE TABLE IF NOT EXISTS "finance_policies" (
  "id" TEXT NOT NULL,
  "policy_code" TEXT NOT NULL,
  "base_currency" TEXT NOT NULL DEFAULT 'INR',
  "fiscal_year_start_month" INTEGER NOT NULL DEFAULT 4,
  "revenue_recognition_rule" TEXT NOT NULL DEFAULT 'DISPATCH_OR_DELIVERY',
  "inventory_valuation_rule" TEXT NOT NULL DEFAULT 'FIFO',
  "tax_policy_note" TEXT NOT NULL,
  "is_provisional_demo" BOOLEAN NOT NULL DEFAULT true,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "finance_policies_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "finance_policies_policy_code_key" ON "finance_policies"("policy_code");

CREATE TABLE IF NOT EXISTS "accounts" (
  "id" TEXT NOT NULL,
  "account_code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" TEXT NOT NULL,
  "normal_balance" TEXT NOT NULL,
  "parent_account_id" TEXT,
  "is_summary_only" BOOLEAN NOT NULL DEFAULT false,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "description" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "accounts_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "accounts_account_code_key" ON "accounts"("account_code");
CREATE INDEX IF NOT EXISTS "accounts_category_idx" ON "accounts"("category");

CREATE TABLE IF NOT EXISTS "financial_periods" (
  "id" TEXT NOT NULL,
  "period_code" TEXT NOT NULL,
  "fiscal_year" TEXT NOT NULL,
  "start_date" TIMESTAMP(3) NOT NULL,
  "end_date" TIMESTAMP(3) NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "closed_by_worker_id" TEXT,
  "closed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "financial_periods_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "financial_periods_period_code_key" ON "financial_periods"("period_code");

CREATE TABLE IF NOT EXISTS "cost_centres" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "department" TEXT NOT NULL,
  "is_active" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cost_centres_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "cost_centres_code_key" ON "cost_centres"("code");

CREATE TABLE IF NOT EXISTS "journal_entries" (
  "id" TEXT NOT NULL,
  "journal_number" TEXT NOT NULL,
  "period_id" TEXT NOT NULL,
  "transaction_date" TIMESTAMP(3) NOT NULL,
  "posting_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "source_type" TEXT NOT NULL,
  "source_id" TEXT NOT NULL,
  "event_type" TEXT NOT NULL,
  "source_event_key" TEXT,
  "description" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "total_debit_paise" BIGINT NOT NULL DEFAULT 0,
  "total_credit_paise" BIGINT NOT NULL DEFAULT 0,
  "reversal_of_journal_id" TEXT,
  "created_by_worker_id" TEXT,
  "approved_by_worker_id" TEXT,
  "posted_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "journal_entries_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "journal_entries_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "financial_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "chk_journal_balanced_when_posted" CHECK ("status" != 'POSTED' OR "total_debit_paise" = "total_credit_paise")
);
CREATE UNIQUE INDEX IF NOT EXISTS "journal_entries_journal_number_key" ON "journal_entries"("journal_number");
CREATE UNIQUE INDEX IF NOT EXISTS "journal_entries_source_event_key_key" ON "journal_entries"("source_event_key");
CREATE INDEX IF NOT EXISTS "journal_entries_period_id_status_idx" ON "journal_entries"("period_id", "status");
CREATE INDEX IF NOT EXISTS "journal_entries_source_type_source_id_idx" ON "journal_entries"("source_type", "source_id");

CREATE TABLE IF NOT EXISTS "journal_lines" (
  "id" TEXT NOT NULL,
  "journal_id" TEXT NOT NULL,
  "account_id" TEXT NOT NULL,
  "cost_centre_id" TEXT,
  "description" TEXT,
  "debit_paise" BIGINT NOT NULL DEFAULT 0,
  "credit_paise" BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT "journal_lines_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "journal_lines_journal_id_fkey" FOREIGN KEY ("journal_id") REFERENCES "journal_entries"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "journal_lines_account_id_fkey" FOREIGN KEY ("account_id") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "journal_lines_cost_centre_id_fkey" FOREIGN KEY ("cost_centre_id") REFERENCES "cost_centres"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "chk_journal_lines_non_negative" CHECK ("debit_paise" >= 0 AND "credit_paise" >= 0)
);
CREATE INDEX IF NOT EXISTS "journal_lines_journal_id_idx" ON "journal_lines"("journal_id");
CREATE INDEX IF NOT EXISTS "journal_lines_account_id_idx" ON "journal_lines"("account_id");

CREATE TABLE IF NOT EXISTS "operating_expenses" (
  "id" TEXT NOT NULL,
  "expense_number" TEXT NOT NULL,
  "expense_date" TIMESTAMP(3) NOT NULL,
  "category" TEXT NOT NULL,
  "cost_centre_id" TEXT,
  "amount_paise" BIGINT NOT NULL,
  "tax_paise" BIGINT NOT NULL DEFAULT 0,
  "payee" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "journal_id" TEXT,
  "created_by_worker_id" TEXT NOT NULL,
  "approved_by_worker_id" TEXT,
  "idempotency_key" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "operating_expenses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "operating_expenses_cost_centre_id_fkey" FOREIGN KEY ("cost_centre_id") REFERENCES "cost_centres"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "chk_operating_expenses_positive" CHECK ("amount_paise" > 0 AND "tax_paise" >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "operating_expenses_expense_number_key" ON "operating_expenses"("expense_number");
CREATE UNIQUE INDEX IF NOT EXISTS "operating_expenses_idempotency_key_key" ON "operating_expenses"("idempotency_key");

CREATE TABLE IF NOT EXISTS "budgets" (
  "id" TEXT NOT NULL,
  "budget_code" TEXT NOT NULL,
  "period_id" TEXT NOT NULL,
  "cost_centre_id" TEXT,
  "category" TEXT NOT NULL,
  "metric_type" TEXT NOT NULL DEFAULT 'EXPENSE_LIMIT',
  "amount_paise" BIGINT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'APPROVED',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "budgets_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "budgets_period_id_fkey" FOREIGN KEY ("period_id") REFERENCES "financial_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "budgets_cost_centre_id_fkey" FOREIGN KEY ("cost_centre_id") REFERENCES "cost_centres"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "chk_budgets_non_negative" CHECK ("amount_paise" >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "budgets_budget_code_key" ON "budgets"("budget_code");

CREATE TABLE IF NOT EXISTS "inventory_cost_layers" (
  "id" TEXT NOT NULL,
  "layer_number" TEXT NOT NULL,
  "inventory_type" TEXT NOT NULL,
  "material_id" TEXT,
  "variant_id" TEXT,
  "warehouse_id" TEXT NOT NULL,
  "source_type" TEXT NOT NULL,
  "source_id" TEXT NOT NULL,
  "original_quantity" DECIMAL(12,2) NOT NULL,
  "remaining_quantity" DECIMAL(12,2) NOT NULL,
  "unit_cost_paise" INTEGER NOT NULL,
  "original_total_paise" BIGINT NOT NULL,
  "remaining_total_paise" BIGINT NOT NULL,
  "valuation_method" TEXT NOT NULL DEFAULT 'FIFO',
  "is_estimated_cost" BOOLEAN NOT NULL DEFAULT false,
  "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "inventory_cost_layers_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "chk_cost_layers_non_negative" CHECK ("remaining_quantity" >= 0 AND "remaining_total_paise" >= 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "inventory_cost_layers_layer_number_key" ON "inventory_cost_layers"("layer_number");
CREATE INDEX IF NOT EXISTS "inventory_cost_layers_inventory_type_material_id_idx" ON "inventory_cost_layers"("inventory_type", "material_id");
CREATE INDEX IF NOT EXISTS "inventory_cost_layers_inventory_type_variant_id_idx" ON "inventory_cost_layers"("inventory_type", "variant_id");
