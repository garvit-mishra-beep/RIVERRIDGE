# ENTITY_RELATIONSHIPS — Foreign Key Constraints, Cardinality & Cascades

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/03-database/ENTITY_RELATIONSHIPS.md`  
> **Requirement Traceability:** DEC-014, Section 12

---

## 1. Cardinality & Deletion Policies

| Parent Entity | Child Entity | Cardinality | FK Column | On Delete Action | Business Justification |
|---|---|---|---|---|---|
| `products` | `variants` | 1 to Many | `product_id` | `RESTRICT` | Cannot delete a parent product if SKU variants exist. |
| `variants` | `order_items` | 1 to Many | `variant_id` | `RESTRICT` | Historical purchase line items must preserve variant references permanently. |
| `variants` | `stock_allocations`| 1 to Many | `variant_id` | `RESTRICT` | Active stock buckets must be explicitly archived, never cascade deleted. |
| `orders` | `order_items` | 1 to Many | `order_id` | `CASCADE` | Deleting a draft order cascades to its ephemeral draft lines. |
| `orders` | `payments` | 1 to Many | `order_id` | `RESTRICT` | Payment records represent financial transactions and must never be deleted. |
| `purchase_orders` | `purchase_order_items`| 1 to Many | `po_id` | `CASCADE` | Draft PO deletion removes draft lines. |
| `suppliers` | `fabric_rolls` | 1 to Many | `supplier_id` | `RESTRICT` | Cannot delete a supplier who supplied existing fabric rolls. |
| `production_orders`| `production_batches` | 1 to Many | `production_order_id`| `RESTRICT` | Production orders cannot be removed if physical factory batches exist. |
