# WORK_IN_PROGRESS — Stage Conservation & Line Balancing

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/09-manufacturing/WORK_IN_PROGRESS.md`  
> **Requirement Traceability:** Section 7.5

---

## 1. Quantity Conservation Law

At every MES work order stage:

$$\text{Input Quantity} = \text{Completed Output} + \text{Active WIP} + \text{Sent to Rework} + \text{Scrapped}$$

The system prevents stage transfers that would create or destroy units.
