# RETURN_MANAGEMENT — Return Package Receiving & Quarantine Disposition

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/10-operations/RETURN_MANAGEMENT.md`  
> **Requirement Traceability:** Section 4.3, Section 6.2

---

## 1. Return Processing Invariants

1. Returned packages are delivered to `WH-QUARANTINE`.
2. A quality inspector audits the garment (checks tags, fabric pulls, odor).
3. If approved as Grade A, item is transferred to saleable online stock and a refund is authorized.
4. If damaged, item is marked `DAMAGED_WRITE_OFF` and no saleable stock is restored.
