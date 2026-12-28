-- Phase 18.1 Performance Indexes
CREATE INDEX IF NOT EXISTS "stock_positions_warehouse_id_pool_available_idx" ON "stock_positions"("warehouse_id", "pool", "available");
CREATE INDEX IF NOT EXISTS "retail_orders_customer_id_created_at_idx" ON "retail_orders"("customer_id", "created_at");
CREATE INDEX IF NOT EXISTS "wholesale_orders_order_status_created_at_idx" ON "wholesale_orders"("order_status", "created_at");
CREATE INDEX IF NOT EXISTS "journal_entries_status_transaction_date_idx" ON "journal_entries"("status", "transaction_date");
