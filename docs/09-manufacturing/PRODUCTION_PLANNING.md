# PRODUCTION_PLANNING — Hybrid Planning, Demand Signals & Overrides

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/09-manufacturing/PRODUCTION_PLANNING.md`  
> **Requirement Traceability:** DEC-005, Section 7.4

---

## 1. Hybrid Planning Architecture

- **Demand Inputs**: Evaluates 30-day retail sales velocity, open wholesale backorders, and current available finished stock against minimum reorder thresholds.
- **Explainable Recommendations**: When a recommendation is generated (e.g. "Produce 500 units of SKU SH-OXF-WHT-M"), the UI displays the exact calculation:
  $$\text{Target} = (\text{Daily Run Rate} \times 45 \text{ days}) + \text{Wholesale Backorders} - \text{Current Available}$$
- **Human Approval**: The production manager can approve the recommended batch size, edit the quantity, or reject it with an audit reason.
