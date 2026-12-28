# WHOLESALE_MANAGEMENT — B2B Buyer Accounts, Bulk Pricing & Allocations

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/10-operations/WHOLESALE_MANAGEMENT.md`  
> **Requirement Traceability:** DEC-003, Section 6.2

---

## 1. Wholesale Operations Model

- **50 Wholesale Buyers**: Managed internally by workers; no self-registration.
- **Bulk Allocation**: Wholesale orders draw from `wholesale_on_hand` first. If insufficient, they draw from `shared_on_hand`. They are strictly blocked from consuming `online_on_hand` stock.
- **Offline Payment Recording**: Workers record partial or full wire transfer/cheque receipts against wholesale orders.
