# INTEGRATION_TESTING — Real Database Transactions & Race Tests

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/14-testing/INTEGRATION_TESTING.md`  
> **Requirement Traceability:** Section 18

---

## 1. Real Database Transactional Integration

- **Isolated Test DB**: Runs against `riverridge_test` on local PostgreSQL.
- **Concurrency Stock Race**: Spawns 10 parallel asynchronous checkout transactions competing for 1 final unit of `SH-OXF-WHT-M`. Asserts exactly 1 succeeds and 9 fail with `409 INSUFFICIENT_STOCK`.
