# PURCHASE_ORDERS — PO Lifecycle, Partial Receipts & Invoicing

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/09-manufacturing/PURCHASE_ORDERS.md`  
> **Requirement Traceability:** DEC-006, Section 7.1

---

## 1. PO States & Partial Deliveries

- **States**: `DRAFT` → `AWAITING_APPROVAL` → `APPROVED` → `PARTIALLY_RECEIVED` → `RECEIVED` → `CLOSED`.
- **Partial Receiving**: Allows receiving 5 rolls against a 10-roll order. Remaining 5 rolls stay in `OPEN` inbound status.
- **Over-Receipt Blocking**: System blocks receiving more than approved PO quantity without an authorized PO amendment.
