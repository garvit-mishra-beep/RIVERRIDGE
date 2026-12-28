# WAREHOUSE_MANAGEMENT — Multi-Warehouse Zones, Racks & Bins

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/08-inventory/WAREHOUSE_MANAGEMENT.md`  
> **Requirement Traceability:** Section 6.1

---

## 1. Storage Location Hierarchy

- **Warehouses**:
  1. `WH-CENTRAL`: Primary facility attached to the manufacturing plant.
  2. `WH-NORTH`: Distribution warehouse for northern tier-1 retail orders.
  3. `WH-QUARANTINE`: Isolated depot for incoming fabric rolls and returned customer garments.
- **Bin Coordinates**: `Zone-Aisle-Rack-Shelf-Bin` (e.g. `Z1-A04-R02-S3-B12`).
