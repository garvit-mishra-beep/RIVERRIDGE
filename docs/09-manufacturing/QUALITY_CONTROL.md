# QUALITY_CONTROL — 4-Stage Inspection Engine & Dispositions

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/09-manufacturing/QUALITY_CONTROL.md`  
> **Requirement Traceability:** DEC-010, Section 7.6

---

## 1. 4-Stage QC Architecture

1. **Incoming Material QC**: Inspects raw fabric rolls for GSM, color fastness, and weaving flaws before releasing from quarantine.
2. **In-Process Line QC**: Inline inspection during cutting and assembly to catch sewing tension defects early.
3. **Final Garment QC**: 100% inspection of assembled garments against dimensional specifications, stitching symmetry, and buttons.
4. **Returns QC**: Inspection of returned customer garments to classify restock vs damaged write-off.

### Dispositions:
- `GRADE_A_PASS`: Released to saleable finished stock.
- `REWORK_REQUIRED`: Returned to stitching line with defect tag.
- `REJECTED_SCRAP`: Irreparable defect; written off to fabric scrap.
