# CANCELLATIONS — Pre-Dispatch Cancellation & Stock Reversal

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/06-customer/CANCELLATIONS.md`  
> **Requirement Traceability:** Section 4.3

---

## 1. Cancellation Rules

- **Eligibility Window**: Customers may cancel an order only while its status is `CONFIRMED` or `PROCESSING` (prior to `DISPATCHED`).
- **Atomic Reversal**: Cancelling an order immediately:
  - Transitions order status to `CANCELLED`.
  - Decrements `online_committed` (or `shared_committed`) in `stock_allocations`.
  - Increments available stock back to the original source pool.
  - Inserts compensating `STOCK_CANCEL_RESTORE` movement in `stock_movements`.
  - Creates simulated refund record for prepaid orders.
