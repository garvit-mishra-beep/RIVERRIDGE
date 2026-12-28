# DATA_RESET_STRATEGY — Protected Owner Reset & Zero-Downtime Reseeding

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/03-database/DATA_RESET_STRATEGY.md`  
> **Requirement Traceability:** DEC-019, Section 11

---

## 1. Protected Reset Architecture

To enable repeatable demonstrations for brand executives without leaving corrupted or exhausted inventory states, the platform includes a **Protected Database Reset Utility**:

1. **Owner-Only Authorization**:
   The reset capability is restricted exclusively to authenticated workers holding the `Owner` role. Requests from any other role or session are rejected with `403 Forbidden`.
2. **Environment Guard**:
   The reset endpoint verifies that `NODE_ENV === 'development'` or `DEMO_MODE === 'true'`. It refuses to execute if connected to any database name other than `riverridge_demo`.
3. **Atomic Reseeding Flow**:
   - Acquires global maintenance lock to reject concurrent incoming API requests.
   - Truncates all transactional tables in reverse topological order with `CASCADE`.
   - Re-executes the deterministic 24-month seed engine.
   - Clears in-memory caches and re-initializes baseline KPI aggregations.
   - Releases maintenance lock and records an audit log entry: `"DEMO_DATABASE_RESET_EXECUTED"`.
   - Entire reset execution completes in < 15 seconds.
