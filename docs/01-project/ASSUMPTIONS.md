# ASSUMPTIONS — Working Technical & Business Assumptions

> **Classification:** PROPOSED-DEMO-RULE & CONFIRMED-BUSINESS-CONTEXT  
> **Canonical Document:** `docs/01-project/ASSUMPTIONS.md`  
> **Requirement Traceability:** DEC-014, DEC-019, DEC-020

---

## 1. Architectural & Operating Assumptions

| ID | Domain | Working Assumption | Proposed Default Value | Review Trigger |
|---|---|---|---|---|
| `ASM-001` | Inventory | Checkout reservation expiry window. | 15 minutes TTL before automatic unreserved release. | Production launch review. |
| `ASM-002` | Commercial | Currency representation and precision. | All authoritative money stored as integer minor units (paise: INR 1.00 = 100). | Confirmed. |
| `ASM-003` | Geography | Serviceability and PIN code validation. | 100 pre-seeded Indian tier-1/tier-2 PIN codes serviceable; standard delivery 3-5 days. | Real logistics onboarding. |
| `ASM-004` | Manufacturing | Fabric cutting wastage allowance. | 5% standard additive fabric wastage modeled in BOMs. | Factory floor audit. |
| `ASM-005` | Manufacturing | Standard garment sizing dimensions. | Shirts & T-Shirts: S, M, L, XL, XXL; Trousers: Waist 30, 32, 34, 36, 38. | Brand sizing sign-off. |
| `ASM-006` | Quality | Quality control grading classifications. | Grade A = Regular saleable stock; Grade B = Secondary/outlet hold (isolated in prototype). | Commercial policy review. |
| `ASM-007` | Environment | Host operating environment. | Native Windows 11 with Node.js 20+ LTS and PostgreSQL 16. | Development kickoff. |
| `ASM-008` | Network | Local demonstration network setup. | Presenter laptop runs on `127.0.0.1`; mobile phone connects to laptop LAN IP on port 3000. | Rehearsal. |
| `ASM-009` | Timezone | System timestamps and presentation. | UTC storage in PostgreSQL; `Asia/Kolkata` (IST, UTC+5:30) display in UI. | Confirmed. |
| `ASM-010` | Finance | Revenue recognition model for prototype. | Revenue recognized upon order delivery; shipping and discounts accounted explicitly. | Accounting team review. |
