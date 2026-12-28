# STOCK_TRANSFERS — Inter-Warehouse Shipments & In-Transit States

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/08-inventory/STOCK_TRANSFERS.md`  
> **Requirement Traceability:** Section 6.1

---

## 1. Warehouse Transfer Lifecycle

- **States**: `REQUESTED` → `APPROVED` → `IN_TRANSIT` → `RECEIVED`.
- **Conservation**: Stock in transit is removed from the origin warehouse's on-hand balance and tracked under `in_transit_quantity`. It is added to the destination warehouse only upon physical receipt and verification.
