# REFUND_MANAGEMENT — Simulated Refund Calculations & Ledgers

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/10-operations/REFUND_MANAGEMENT.md`  
> **Requirement Traceability:** Section 4.3, Section 8.1

---

## 1. Refund Rules

- **Cap Invariant**: Cumulative refunds on an order cannot exceed the total collected payment amount.
- **COD Orders**: Orders delivered with Cash on Delivery can only be refunded if the COD cash collection was formally recorded by staff.
