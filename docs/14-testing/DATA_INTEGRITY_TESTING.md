# DATA_INTEGRITY_TESTING — Ledger Reconciliation & Conservation

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/14-testing/DATA_INTEGRITY_TESTING.md`  
> **Requirement Traceability:** Section 18.1

---

## 1. Data Integrity Assertions

- Assert sum of `stock_movements` equals current physical on-hand across all 900+ SKUs.
- Assert sum of work order outputs + scrap + rework equals batch input.
- Assert zero instances of negative stock in `stock_allocations`.
