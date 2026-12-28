# FABRIC_ROLL_TRACKING — Dye Lots, Roll Lengths & Inspection

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/09-manufacturing/FABRIC_ROLL_TRACKING.md`  
> **Requirement Traceability:** DEC-007, Section 7.2

---

## 1. Roll-Level Traceability

- **Unique Roll Code**: Every roll received is assigned a barcode (e.g. `ROL-VARD-0914`).
- **Dye Lot Integrity**: Production cutting orders verify that all fabric rolls allocated to a single garment batch share the exact same `dye_lot` string to eliminate shading variances between shirt fronts and sleeves.
- **Roll Consumption**: As fabric is cut, `remaining_length_meters` is decremented. When zero, status transitions to `EXHAUSTED`.
