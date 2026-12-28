# PROCUREMENT — Shortage Recommendations & PO Approval Gates

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/09-manufacturing/PROCUREMENT.md`  
> **Requirement Traceability:** DEC-006, Section 7.1

---

## 1. Deterministic Shortage Algorithm

When a production order is approved, the procurement engine evaluates material availability:

$$\text{Shortage} = \text{Required BOM Qty} - (\text{Unreserved On-Hand} + \text{Open Inbound PO Qty})$$

If $\text{Shortage} > 0$, the system generates an actionable purchase recommendation. **Zero Automatic Commitments**: A worker must explicitly review and authorize the purchase order.
