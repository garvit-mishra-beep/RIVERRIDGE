# OVERSELLING_PREVENTION — Anti-Oversell Locks & Race Testing

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/08-inventory/OVERSELLING_PREVENTION.md`  
> **Requirement Traceability:** DEC-003, DEC-017, Section 6.1

---

## 1. Concurrency Defense Architecture

- **Pessimistic Locking**: All reservation mutations execute `SELECT ... FOR UPDATE` on `stock_allocations`.
- **Database CHECK Constraint**: `CHECK (online_on_hand >= (online_reserved + online_committed))` acts as an immovable database-level safety net. Even if application code fails, the PostgreSQL engine will abort any statement that would produce negative availability.
