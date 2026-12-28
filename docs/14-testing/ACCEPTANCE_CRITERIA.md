# ACCEPTANCE_CRITERIA — The 14 Mandatory Quality Gates

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/14-testing/ACCEPTANCE_CRITERIA.md`  
> **Requirement Traceability:** DEC-021, Section 18.2

---

## 1. The 14 Mandatory Quality Gates

| Gate ID | Quality Dimension | Mandatory Evidence Required for Sign-Off | Target Phase |
|---|---|---|---|
| **Gate 01** | UI/UX Fidelity | Screenshot comparison against approved PNGs; 95/5 & 0% verified; zero gradients. | Phase 03/18 |
| **Gate 02** | Responsiveness | Responsive visual pass across 390px, 768px, 1024px, 1440px viewports without overflow. | Phase 18 |
| **Gate 03** | Navigation & Completeness| 100% of routes and visible buttons functional; zero dead links (`href="#"`). | Phase 18 |
| **Gate 04** | Data Integrity | Exact 24-month seed counts verified; zero orphan records; non-negative stock. | Phase 02/17 |
| **Gate 05** | Security & Isolation | Worker login unreachable from LAN; session namespaces isolated; RBAC enforced. | Phase 01/05/17 |
| **Gate 06** | Connected Commerce | End-to-end checkout, stock commitment, dispatch, cancellation, and returns verified. | Phase 06/11 |
| **Gate 07** | Finished Inventory | 3-Pool allocation, atomic row locks, and ledger reconciliation verified under race tests. | Phase 06/10 |
| **Gate 08** | Manufacturing ERP | Supplier PO → fabric rolls → BOM → MES stages → QC → finished receipt verified. | Phase 12-15 |
| **Gate 09** | Business Analytics | Worker dashboard KPIs and charts dynamically calculated from underlying records. | Phase 08/16 |
| **Gate 10** | Automated Testing | All unit, integration, E2E, and security test suites executed and passing. | Phase 17/18 |
| **Gate 11** | Performance | Routine API < 250ms; checkout reservation < 500ms; dashboard query < 600ms. | Phase 18 |
| **Gate 12** | Demo Recovery | Owner demo reset restores 24-month deterministic baseline in < 15 seconds. | Phase 16/19 |
| **Gate 13** | Documentation Quality | 100% of documentation manifest complete, consistent, and cross-linked. | Phase 00 (Pass) |
| **Gate 14** | Presentation Readiness | Full scripted rehearsal executed across laptop and mobile phone without failure. | Phase 19 |
