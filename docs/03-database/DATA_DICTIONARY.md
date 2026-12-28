# DATA_DICTIONARY — Entity Attributes, Types, Precise Units & Precisions

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/03-database/DATA_DICTIONARY.md`  
> **Requirement Traceability:** DEC-014, Section 12, Section 6  
> **Target Schema:** 65 Models, 41 Enums in Prisma 7 / PostgreSQL 19.0

---

## 1. Precision & Measurement Standards

1. **Monetary Precision**: All currency values are stored as integer minor units (paise: `INTEGER` or `BIGINT` where ₹1.00 = 100 paise). Floating-point currency representation is strictly prohibited.
2. **Fabric Roll Lengths**: Stored as `DECIMAL(10, 2)` representing linear meters (e.g. `124.50` meters).
3. **Fabric GSM**: Stored as `INTEGER` representing Grams per Square Meter (e.g. `180` GSM).
4. **BOM Component Quantities**: Stored as `DECIMAL(10, 4)` to support fractional fabric, trim, and thread lengths (e.g. `1.8500` meters).
5. **Costing & Variances**: Stored as integer paise per unit (e.g. `standard_cost_paise = 45000` = ₹450.00).

---

## 2. Comprehensive Attribute Data Dictionary

| Physical Table | Column Name | PostgreSQL Type | Nullable | Default | Business Meaning & Units |
|---|---|---|:---:|---|---|
| `customers` | `id` | `TEXT` | No | UUIDv4 | Primary key for customer account. |
| `customers` | `customer_code` | `TEXT` | No | - | Unique customer identifier (e.g. `CUS-0001`). |
| `customers` | `email` | `TEXT` | No | - | Unique customer login email. |
| `customers` | `phone` | `TEXT` | No | - | Customer contact phone number. |
| `customers` | `password_hash` | `TEXT` | No | - | Salted authentication password hash. |
| `workers` | `id` | `TEXT` | No | UUIDv4 | Primary key for factory/office personnel. |
| `workers` | `worker_code` | `TEXT` | No | - | Unique personnel identifier (e.g. `WRK-001`). |
| `workers` | `department` | `TEXT` | No | - | Department (Cutting, Stitching, QC, Warehouse). |
| `roles` | `name` | `TEXT` | No | - | Role name (`OWNER`, `MANAGER`, `OPERATOR`). |
| `sessions` | `token_hash` | `TEXT` | No | - | SHA-256 hash of active session token. |
| `products` | `sku_prefix` | `TEXT` | No | - | Garment style code (e.g. `RR-SHIRT-01`). |
| `products` | `slug` | `TEXT` | No | - | URL-friendly unique product slug. |
| `product_variants` | `sku` | `TEXT` | No | - | Unique SKU (`RR-SHIRT-01-ECR-38`). |
| `product_variants` | `color` | `TEXT` | No | - | Color name (e.g. `Ecru`, `Charcoal`). |
| `product_variants` | `size` | `TEXT` | No | - | Garment size (`38`, `40`, `M`, `L`). |
| `product_variants` | `mrp_paise` | `INTEGER` | No | - | Maximum Retail Price in paise (₹4,990 = 499000). |
| `product_variants` | `retail_price_paise` | `INTEGER` | No | - | Selling price in paise (₹3,990 = 399000). |
| `product_variants` | `wholesale_price_paise` | `INTEGER` | No | - | Wholesale contract price in paise (₹2,490 = 249000). |
| `product_variants` | `barcode` | `TEXT` | Yes | - | EAN-13 compatible unique barcode. |
| `stock_positions` | `warehouse_id` | `TEXT` | No | - | FK to `warehouses.id`. |
| `stock_positions` | `variant_id` | `TEXT` | No | - | FK to `product_variants.id`. |
| `stock_positions` | `pool` | `InventoryPool` | No | - | Enum: `ONLINE`, `WHOLESALE`, `SHARED`. |
| `stock_positions` | `saleable_on_hand`| `INTEGER` | No | `0` | Physical units in warehouse storage. |
| `stock_positions` | `reserved` | `INTEGER` | No | `0` | Active checkout reservations. |
| `stock_positions` | `committed` | `INTEGER` | No | `0` | Confirmed orders awaiting physical dispatch. |
| `stock_positions` | `available` | `INTEGER` | No | `0` | Available stock: `saleable_on_hand - reserved - committed`. |
| `retail_orders` | `order_number` | `TEXT` | No | - | Unique customer order identifier (`ORD-000001`). |
| `retail_orders` | `order_status` | `OrderStatus` | No | `'PENDING'` | Commercial order status. |
| `retail_orders` | `payment_status` | `PaymentStatus` | No | `'PENDING'` | Independent financial payment status. |
| `retail_orders` | `subtotal_paise` | `INTEGER` | No | - | Pre-tax, pre-discount subtotal in paise. |
| `retail_orders` | `total_amount_paise` | `INTEGER` | No | - | Final payable total in paise. |
| `order_items` | `quantity` | `INTEGER` | No | - | Number of units purchased (> 0). |
| `order_items` | `unit_price_paise` | `INTEGER` | No | - | Frozen snapshot of unit price in paise. |
| `raw_materials` | `material_code` | `TEXT` | No | - | Material code (`MAT-001`). |
| `raw_materials` | `category` | `RawMaterialCategory`| No | - | Enum: `FABRIC`, `SEWING_THREAD`, `BUTTONS`. |
| `raw_materials` | `uom` | `UnitOfMeasure` | No | - | Enum: `METERS`, `PIECES`, `CONES`. |
| `material_batches` | `batch_code` | `TEXT` | No | - | Supplier delivery lot code (`MBATCH-0001`). |
| `material_batches` | `initial_quantity` | `DECIMAL(10,2)`| No | - | Total quantity received from mill. |
| `material_batches` | `remaining_quantity`| `DECIMAL(10,2)`| No | - | Remaining unallocated quantity in lot. |
| `fabric_rolls` | `roll_code` | `TEXT` | No | - | Individual roll barcode (`ROLL-00001`). |
| `fabric_rolls` | `width_inches` | `DECIMAL(5,2)` | No | - | Usable textile width in inches. |
| `fabric_rolls` | `gsm` | `INTEGER` | No | - | Fabric weight (Grams per Square Meter). |
| `fabric_rolls` | `initial_length_meters`| `DECIMAL(10,2)`| No | - | Starting roll length in linear meters. |
| `fabric_rolls` | `remaining_length_meters`| `DECIMAL(10,2)`| No | - | Uncut remaining roll length in linear meters. |
| `boms` | `bom_code` | `TEXT` | No | - | Engineering specification identifier (`BOM-001`). |
| `bom_versions` | `version_number` | `INTEGER` | No | - | Version revision number (1, 2, 3). |
| `bom_components` | `required_quantity` | `DECIMAL(10,4)`| No | - | Fabric or trim consumption per garment. |
| `bom_components` | `wastage_allowance_percent`| `DECIMAL(5,2)`| No | `0.00` | Percentage cutting allowance. |
| `production_orders` | `order_number` | `TEXT` | No | - | Factory manufacturing order (`PO-0001`). |
| `production_orders` | `planned_quantity` | `INTEGER` | No | - | Scheduled batch production quantity. |
| `manufacturing_batches`| `batch_number` | `TEXT` | No | - | Factory floor WIP batch code (`BATCH-0001`). |
| `manufacturing_batches`| `current_stage` | `ManufacturingStage`| No | - | Enum: `CUTTING`, `STITCHING`, `FINISHING`, etc. |
| `quality_inspections` | `inspection_number`| `TEXT` | No | - | Quality audit identifier (`QC-INSP-00001`). |
| `quality_inspections` | `inspected_quantity`| `INTEGER` | No | - | Total sample units inspected. |
| `quality_inspections` | `approved_quantity` | `INTEGER` | No | - | Number of units passing inspection. |
| `quality_inspections` | `rejected_quantity` | `INTEGER` | No | - | Number of units scrapped or rejected. |
| `quality_inspections` | `rework_quantity` | `INTEGER` | No | - | Number of units sent for factory rework. |
