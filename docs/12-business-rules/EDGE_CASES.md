# EDGE_CASES — Last-Unit Competition, RTO & Mixed Returns

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/12-business-rules/EDGE_CASES.md`  
> **Requirement Traceability:** Section 18.1

---

## 1. Edge Case Protocols

- **Simultaneous Retail vs Wholesale Competition**: Wholesale orders draw from Wholesale then Shared; Retail draws from Online then Shared. If 1 unit remains in Shared, the first serialized transaction wins; the second receives an explicit stock exhaustion error.
- **Return to Origin (RTO)**: If a courier fails 3 delivery attempts, package transitions to `RETURN_TO_ORIGIN`. Stock is not restored until physical package reaches Warehouse Quarantine and is verified intact.
