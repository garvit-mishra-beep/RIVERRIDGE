# DATABASE_SCHEMA — Comprehensive 45-Entity Relational Data Model

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/03-database/DATABASE_SCHEMA.md`  
> **Requirement Traceability:** DEC-014, Section 12

---

## 1. Schema Domain Overview

The RIVERRIDGE relational schema comprises **45 concrete entities** distributed across 8 core domains:
1. **Identity & Access** (`users`, `workers`, `roles`, `permissions`, `role_permissions`, `sessions`)
2. **Product Catalog** (`categories`, `subcategories`, `products`, `variants`, `product_media`, `collections`, `collection_products`, `size_guides`)
3. **Finished Inventory** (`warehouses`, `storage_locations`, `stock_allocations`, `stock_reservations`, `stock_movements`, `stock_transfers`, `inventory_audits`)
4. **Commerce & Orders** (`carts`, `cart_items`, `orders`, `order_items`, `coupons`, `coupon_redemptions`, `payments`, `shipments`, `reviews`)
5. **After-Sales & Returns** (`return_requests`, `return_items`, `refunds`)
6. **Raw Materials & Supply** (`suppliers`, `raw_materials`, `fabric_rolls`, `purchase_orders`, `purchase_order_items`, `material_movements`)
7. **Manufacturing & MES** (`boms`, `bom_items`, `production_plans`, `production_orders`, `production_batches`, `mes_routings`, `work_orders`, `machines`, `machine_downtime`)
8. **Quality & Governance** (`qc_templates`, `qc_inspections`, `qc_defects`, `financial_entries`, `operational_alerts`, `audit_logs`, `system_settings`)

---

## 2. Core Entity Table Definitions (DDL Excerpts)

### 2.1 Finished Goods Stock Allocation (`stock_allocations`)
```sql
CREATE TABLE stock_allocations (
    id VARCHAR(36) PRIMARY KEY,
    variant_id VARCHAR(36) NOT NULL REFERENCES variants(id) ON DELETE RESTRICT,
    warehouse_id VARCHAR(36) NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
    wholesale_on_hand INTEGER NOT NULL DEFAULT 0 CHECK (wholesale_on_hand >= 0),
    online_on_hand INTEGER NOT NULL DEFAULT 0 CHECK (online_on_hand >= 0),
    shared_on_hand INTEGER NOT NULL DEFAULT 0 CHECK (shared_on_hand >= 0),
    wholesale_reserved INTEGER NOT NULL DEFAULT 0 CHECK (wholesale_reserved >= 0),
    online_reserved INTEGER NOT NULL DEFAULT 0 CHECK (online_reserved >= 0),
    shared_reserved INTEGER NOT NULL DEFAULT 0 CHECK (shared_reserved >= 0),
    wholesale_committed INTEGER NOT NULL DEFAULT 0 CHECK (wholesale_committed >= 0),
    online_committed INTEGER NOT NULL DEFAULT 0 CHECK (online_committed >= 0),
    shared_committed INTEGER NOT NULL DEFAULT 0 CHECK (shared_committed >= 0),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_variant_warehouse UNIQUE (variant_id, warehouse_id)
);
```

### 2.2 Fabric Roll Tracking (`fabric_rolls`)
```sql
CREATE TABLE fabric_rolls (
    id VARCHAR(36) PRIMARY KEY,
    roll_code VARCHAR(50) NOT NULL UNIQUE,
    material_id VARCHAR(36) NOT NULL REFERENCES raw_materials(id) ON DELETE RESTRICT,
    supplier_id VARCHAR(36) NOT NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
    po_item_id VARCHAR(36) REFERENCES purchase_order_items(id) ON DELETE SET NULL,
    dye_lot VARCHAR(50) NOT NULL,
    initial_length_meters DECIMAL(10,2) NOT NULL CHECK (initial_length_meters > 0),
    remaining_length_meters DECIMAL(10,2) NOT NULL CHECK (remaining_length_meters >= 0),
    width_inches DECIMAL(6,2) NOT NULL,
    gsm INTEGER NOT NULL,
    quality_status VARCHAR(20) NOT NULL DEFAULT 'QUARANTINE' 
        CHECK (quality_status IN ('QUARANTINE', 'AVAILABLE', 'REJECTED', 'EXHAUSTED')),
    warehouse_id VARCHAR(36) NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT,
    rack_bin VARCHAR(50),
    received_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```

### 2.3 Production Batches (`production_batches`)
```sql
CREATE TABLE production_batches (
    id VARCHAR(36) PRIMARY KEY,
    batch_code VARCHAR(50) NOT NULL UNIQUE,
    production_order_id VARCHAR(36) NOT NULL REFERENCES production_orders(id) ON DELETE RESTRICT,
    variant_id VARCHAR(36) NOT NULL REFERENCES variants(id) ON DELETE RESTRICT,
    bom_id VARCHAR(36) NOT NULL REFERENCES boms(id) ON DELETE RESTRICT,
    target_quantity INTEGER NOT NULL CHECK (target_quantity > 0),
    completed_quantity INTEGER NOT NULL DEFAULT 0 CHECK (completed_quantity >= 0),
    passed_qc_quantity INTEGER NOT NULL DEFAULT 0 CHECK (passed_qc_quantity >= 0),
    rework_quantity INTEGER NOT NULL DEFAULT 0 CHECK (rework_quantity >= 0),
    scrapped_quantity INTEGER NOT NULL DEFAULT 0 CHECK (scrapped_quantity >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'PLANNED'
        CHECK (status IN ('PLANNED', 'IN_PRODUCTION', 'QC_PENDING', 'COMPLETED', 'CANCELLED')),
    due_date TIMESTAMP WITH TIME ZONE NOT NULL,
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
```
