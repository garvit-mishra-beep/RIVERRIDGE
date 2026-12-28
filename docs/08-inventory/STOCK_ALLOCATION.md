# STOCK_ALLOCATION — Inter-Pool Reallocation & Channel Safeguards

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/08-inventory/STOCK_ALLOCATION.md`  
> **Requirement Traceability:** DEC-003, Section 6.1

---

## 1. Inter-Pool Reallocation Protocol

- **Authorized Action**: Only workers holding the `INVENTORY_TRANSFER` permission can reallocate stock.
- **Transfer Boundary**: Workers can transfer **ONLY uncommitted, unreserved stock** (`available_qty`). Committed or active customer reservations can never be transferred out from under an in-flight order.
- **Audit Logging**: Every reallocation logs source pool, destination pool, quantity, authorized actor, and mandatory business reason.
