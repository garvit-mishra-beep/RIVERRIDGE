# INVENTORY_RECONCILIATION — Physical Counts & Discrepancy Audits

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/08-inventory/INVENTORY_RECONCILIATION.md`  
> **Requirement Traceability:** Section 6.1

---

## 1. Physical Verification Protocol

- **Periodic Audit**: Workers count physical units in a warehouse bin and record the figure in an `inventory_audits` session.
- **Compensating Adjustments**: If physical count differs from system on-hand, an authorized manager must approve an `INVENTORY_ADJUST` movement. Direct overwrite of balance columns is blocked by trigger.
