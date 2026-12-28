# BOM_VERSIONING — Revision Lifecycle, Immutability & Substitutions

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/09-manufacturing/BOM_VERSIONING.md`  
> **Requirement Traceability:** DEC-008, Section 7.3

---

## 1. Immutability & Pinning Rules

- **Approved Version Immutability**: Once a BOM revision is transitioned to `APPROVED`, its component lines are permanently immutable. Any engineering modification creates a new revision (`V2`, `V3`).
- **Production Pinning**: An active production batch pins the specific BOM revision ID at the moment of batch approval. Subsequent BOM updates never rewrite the component history of active or historical batches.
- **Approved Substitutions**: If a button or fabric is unavailable, a substitute material can be approved by the production manager, recording price and quantity variance.
