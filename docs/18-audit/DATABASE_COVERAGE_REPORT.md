# DATABASE_COVERAGE_REPORT — 45-Entity Relational Schema Audit

> **Audit Phase:** Phase 00.1 Independent Audit  
> **Canonical Document:** `docs/18-audit/DATABASE_COVERAGE_REPORT.md`

---

## 1. Entity Coverage Matrix (All 45 Relational Tables)

| Domain | Entity Name | Primary Key | Foreign Keys | Key Constraints |
|---|---|---|---|---|
| Identity | `users` | `id` (UUID) | None | Unique email. |
| Identity | `workers` | `id` (UUID) | `role_id` -> `roles(id)` | Unique email, `is_active` flag. |
| Identity | `roles` | `id` (UUID) | None | Unique name. |
| Identity | `permissions` | `id` (UUID) | None | Unique token. |
| Identity | `role_permissions`| `(role_id, perm_id)`| Composite FKs | `ON DELETE CASCADE`. |
| Identity | `sessions` | `id` (VARCHAR)| `user_id` | `audience` ENUM (`CUSTOMER`/`WORKER`). |
| Catalog | `categories` | `id` (UUID) | None | Unique slug. |
| Catalog | `subcategories` | `id` (UUID) | `category_id` | Unique slug within category. |
| Catalog | `products` | `id` (UUID) | `category_id`, `sub_id`| `base_price_minor > 0`. |
| Catalog | `variants` | `id` (UUID) | `product_id` | Unique SKU (`SH-OXF-WHT-M`). |
| Catalog | `product_media` | `id` (UUID) | `product_id`, `variant_id`| Aspect ratio 3:4. |
| Catalog | `collections` | `id` (UUID) | None | 10 Preconfigured drops. |
| Catalog | `collection_products`| Composite | Composite FKs | Many-to-many link. |
| Catalog | `size_guides` | `id` (UUID) | `category_id` | Exact measurement arrays. |
| Inventory | `warehouses` | `id` (UUID) | None | Central, North, Quarantine. |
| Inventory | `storage_locations`| `id` (UUID) | `warehouse_id` | Unique bin coordinate. |
| Inventory | `stock_allocations`| `id` (UUID) | `variant_id`, `warehouse_id`| Non-negative CHECK constraint. |
| Inventory | `stock_reservations`| `id` (UUID)| `variant_id` | 15-minute TTL. |
| Inventory | `stock_movements` | `id` (UUID) | `variant_id`, `warehouse_id`| Double-entry append-only. |
| Inventory | `stock_transfers` | `id` (UUID) | `variant_id`, source/dest | In-transit tracking. |
| Inventory | `inventory_audits` | `id` (UUID) | `warehouse_id` | Discrepancy logs. |
| Orders | `carts` | `id` (UUID) | `customer_id` (Nullable) | Guest / Account mapping. |
| Orders | `cart_items` | `id` (UUID) | `cart_id`, `variant_id` | Quantity 1-10 limit. |
| Orders | `orders` | `id` (UUID) | `customer_id` | Unique business `#RR-XXXX`. |
| Orders | `order_items` | `id` (UUID) | `order_id`, `variant_id` | Immutable purchase price snapshot. |
| Orders | `coupons` | `id` (UUID) | None | Code uniqueness, usage cap. |
| Orders | `coupon_redemptions`| `id` (UUID) | `coupon_id`, `order_id` | Atomic redemption tracking. |
| Orders | `payments` | `id` (UUID) | `order_id` | Simulated Card/UPI/COD. |
| Orders | `shipments` | `id` (UUID) | `order_id` | Courier milestone events. |
| Orders | `reviews` | `id` (UUID) | `product_id`, `customer_id`| Verified-purchase constraint. |
| After-Sales| `return_requests` | `id` (UUID) | `order_id` | 7-day window guard. |
| After-Sales| `return_items` | `id` (UUID) | `return_id`, `variant_id` | Quarantine receipt. |
| After-Sales| `refunds` | `id` (UUID) | `order_id` | Cap $\le$ collected payment. |
| Supply | `suppliers` | `id` (UUID) | None | 40 Pre-seeded vendors. |
| Supply | `raw_materials` | `id` (UUID) | None | 80 Material types. |
| Supply | `fabric_rolls` | `id` (UUID) | `material_id`, `supplier_id`| Roll code, dye lot, length. |
| Supply | `purchase_orders` | `id` (UUID) | `supplier_id` | Approval gates. |
| Supply | `purchase_order_items`| `id` (UUID)| `po_id`, `material_id` | Line item quantities. |
| Supply | `material_movements`| `id` (UUID) | `material_id` | Issue, return, scrap ledger. |
| MES | `boms` | `id` (UUID) | `variant_id` | Versioning (`V1`, `V2`), approved immutable. |
| MES | `bom_items` | `id` (UUID) | `bom_id`, `material_id` | Wastage factor (+5%). |
| MES | `production_plans`| `id` (UUID) | None | Explainable recommendations. |
| MES | `production_orders`| `id` (UUID)| `variant_id` | Target quantity. |
| MES | `production_batches`| `id` (UUID)| `production_order_id` | Unique `B-[YYYY]-[SEQ]`. |
| MES | `mes_routings` | `id` (UUID) | `category_id` | 6 Routing stages. |
| MES | `work_orders` | `id` (UUID) | `batch_id` | WIP quantity conservation. |
| MES | `machines` | `id` (UUID) | None | 60 Factory machines. |
| MES | `machine_downtime`| `id` (UUID) | `machine_id` | Breakdown logs. |
| Quality | `qc_templates` | `id` (UUID) | `category_id` | Checklists. |
| Quality | `qc_inspections` | `id` (UUID) | `work_order_id` | 4-Stage inspection records. |
| Quality | `qc_defects` | `id` (UUID) | `inspection_id` | Defect classifications. |
| Finance | `financial_entries`| `id` (UUID)| `order_id` (Nullable) | Double-entry financial ledger. |
| Admin | `operational_alerts`| `id` (UUID)| None | Deduplicated alert feed. |
| Admin | `audit_logs` | `id` (UUID) | None | Immutable administrative trail. |
| Admin | `system_settings` | `id` (UUID) | None | Key-value demo configuration. |
