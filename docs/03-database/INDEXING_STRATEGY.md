# INDEXING_STRATEGY — Compound Indexes, B-Trees & Query Optimization

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/03-database/INDEXING_STRATEGY.md`  
> **Requirement Traceability:** DEC-014, Section 12

---

## 1. Critical Performance Indexes

```sql
-- 1. Public Storefront Catalog Search & Multi-Faceted Filters
CREATE INDEX idx_products_catalog_search 
ON products (category_id, status, base_price_minor) 
WHERE status = 'PUBLISHED';

-- 2. Fast SKU Lookups and Barcode Scanning
CREATE UNIQUE INDEX idx_variants_sku ON variants (sku);
CREATE INDEX idx_variants_product ON variants (product_id);

-- 3. High-Throughput Inventory Allocation Checks
CREATE UNIQUE INDEX idx_allocations_variant_wh ON stock_allocations (variant_id, warehouse_id);

-- 4. Expired Reservation Cleanup Cron Queries
CREATE INDEX idx_reservations_status_expires 
ON stock_reservations (status, expires_at) 
WHERE status = 'ACTIVE';

-- 5. Customer Order History Queries
CREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at DESC);

-- 6. MES Production Batch Dashboard Queries
CREATE INDEX idx_batches_status_due ON production_batches (status, due_date ASC);
```
