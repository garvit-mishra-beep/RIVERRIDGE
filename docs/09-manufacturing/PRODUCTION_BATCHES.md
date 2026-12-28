# PRODUCTION_BATCHES — Batch Tracking, Lifecycles & Due Dates

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/09-manufacturing/PRODUCTION_BATCHES.md`  
> **Requirement Traceability:** Section 7.5

---

## 1. Batch Execution Tracking

- **Batch Codes**: Alphanumeric format `B-[YYYY]-[SEQ]` (e.g. `B-1042`).
- **Progress Calculation**:
  $$\text{Progress \%} = \frac{\text{Completed Stage Standard Minutes}}{\text{Total Routing Standard Minutes}} \times 100$$
  *(Reflects the 72% progress bar visible in `worker-dashboard.png` for Batch B-1042).*
