# EXCEPTION_HANDLING — Concurrency Conflicts, Timeouts & Stockouts

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/12-business-rules/EXCEPTION_HANDLING.md`  
> **Requirement Traceability:** Section 10.2

---

## 1. Concurrency Conflict Recovery

- **Stock Race (Last Unit)**: When two customers submit orders for the same final SKU, the second transaction catches `409 INSUFFICIENT_STOCK`. The checkout UI alerts the customer: *"This item was just claimed by another shopper."*
- **Payment Gateway Timeout**: If simulated payment does not return within 30 seconds, order remains `PENDING_PAYMENT` and reservation remains held for 15 minutes to allow customer retry.
