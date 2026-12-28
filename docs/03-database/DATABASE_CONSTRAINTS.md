# DATABASE_CONSTRAINTS — Check Constraints, Unique Indexes & Invariants

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/03-database/DATABASE_CONSTRAINTS.md`  
> **Requirement Traceability:** DEC-003, Section 12

---

## 1. Non-Negotiable Mathematical Constraints

```sql
-- 1. Anti-Negative Inventory Invariants
ALTER TABLE stock_allocations ADD CONSTRAINT chk_stock_non_negative 
CHECK (
    wholesale_on_hand >= 0 AND 
    online_on_hand >= 0 AND 
    shared_on_hand >= 0 AND
    wholesale_reserved >= 0 AND
    online_reserved >= 0 AND
    shared_reserved >= 0 AND
    wholesale_committed >= 0 AND
    online_committed >= 0 AND
    shared_committed >= 0
);

-- 2. Physical Stock Availability Invariant
-- Available stock formula: available = on_hand - reserved - committed
-- Enforced per-pool across saleable inventory pools.
-- Both Prepaid and COD confirmed orders contribute to committed stock.
ALTER TABLE stock_allocations ADD CONSTRAINT chk_stock_availability_valid
CHECK (
    (online_on_hand >= (online_reserved + online_committed)) AND
    (wholesale_on_hand >= (wholesale_reserved + wholesale_committed)) AND
    (shared_on_hand >= (shared_reserved + shared_committed))
);

-- 2b. Warehouse Total Inventory Non-Negative Invariant
-- Non-saleable inventory (quarantined, damaged) is physically tracked but segregated from saleable pools.
ALTER TABLE warehouse_inventories ADD CONSTRAINT chk_wh_inventory_non_negative
CHECK (
    total_physical_on_hand >= 0 AND
    quarantined_on_hand >= 0 AND
    damaged_on_hand >= 0 AND
    total_physical_on_hand >= (quarantined_on_hand + damaged_on_hand)
);

-- 3. Quantity Conservation for Manufacturing Work Orders
ALTER TABLE work_orders ADD CONSTRAINT chk_wo_qty_conservation
CHECK (
    input_quantity = (output_quantity + rework_quantity + scrapped_quantity + current_wip)
);

-- 4. Positive Money Amounts
ALTER TABLE products ADD CONSTRAINT chk_product_price_positive
CHECK (base_price_minor > 0 AND mrp_minor >= base_price_minor);
```
