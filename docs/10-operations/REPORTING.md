# REPORTING — Scheduled Aggregations & Formula-Safe CSV Exports

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/10-operations/REPORTING.md`  
> **Requirement Traceability:** Section 8.2

---

## 1. CSV Formula-Injection Defense

When exporting orders, inventory balances, or audit logs to CSV, all string values starting with `=`, `+`, `-`, or `@` are automatically prefixed with a single quote (`'`) to prevent formula execution in spreadsheet software.
