# STOCK_RESERVATION — Atomic Checkout Locks & TTL Cleanup

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/08-inventory/STOCK_RESERVATION.md`  
> **Requirement Traceability:** DEC-017, Section 6.1

---

## 1. Stock Reservation Engine

1. **Atomic Acquisition**: When checkout is initiated, stock is reserved in PostgreSQL inside a row-locked transaction (`FOR UPDATE`).
2. **Channel Priority**: Online retail orders draw from `online_reserved` first; if exhausted, they draw from `shared_reserved`. Retail orders never draw from `wholesale_reserved`.
3. **Background Expiration Job**: A background runner checks `stock_reservations` every 60 seconds. Any reservation with `status = 'ACTIVE'` and `expires_at < NOW()` is cancelled, restoring available stock back to its pool.
