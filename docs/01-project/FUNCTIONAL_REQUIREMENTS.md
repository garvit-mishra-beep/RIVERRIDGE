# FUNCTIONAL_REQUIREMENTS — Master Functional Requirements Catalogue

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/01-project/FUNCTIONAL_REQUIREMENTS.md`  
> **Requirement Traceability:** DEC-001 through DEC-022

---

## 1. Domain Requirements Inventory

### 1.1 Customer & Storefront (`FR-CUS-xxx`)

| Requirement ID | Description | Traceability / Rationale | Target Phase |
|---|---|---|---|
| `FR-CUS-001` | Public Guest Browsing without authentication across all 60 published products. | DEC-001, DEC-013 | Phase 04 |
| `FR-CUS-002` | Multi-faceted product catalog filtering (Category, Subcategory, Size, Color, Fit, Fabric, Price). | DEC-011, DEC-013 | Phase 04 |
| `FR-CUS-003` | Debounced live search suggestions and comprehensive search results view. | Section 4.1 | Phase 04 |
| `FR-CUS-004` | Curated collections view supporting 10 distinct seasonal edits. | DEC-013, Section 4.2 | Phase 04 |
| `FR-CUS-005` | Rich Product Detail Page (PDP) with image gallery, variant selectors, size guide, and stock status. | Section 4.1 | Phase 04 |
| `FR-CUS-006` | Customer registration and authentication using Argon2id password hashing and session cookies. | DEC-014, DEC-015 | Phase 05 |
| `FR-CUS-007` | Persistent guest shopping bag with automatic, deterministic server merge upon login. | DEC-017, Section 4.3 | Phase 06 |
| `FR-CUS-008` | Checkout address management and PIN code serviceability verification. | Section 4.1 | Phase 06 |
| `FR-CUS-009` | Promotional coupon code validation, discount calculation, and usage cap enforcement. | Section 4.3 | Phase 06 |
| `FR-CUS-010` | Simulated payment processing supporting Card, UPI, and Cash on Delivery (COD). | DEC-017, Section 4.3 | Phase 06 |
| `FR-CUS-011` | Order confirmation screen with unique business order ID and itemized financial snapshot. | Section 4.1 | Phase 06 |
| `FR-CUS-012` | Customer self-service order tracking with live fulfillment milestone timeline. | DEC-017, Section 4.3 | Phase 07 |
| `FR-CUS-013` | Self-service pre-dispatch order cancellation with immediate atomic stock release. | Section 4.3 | Phase 07 |
| `FR-CUS-014` | Post-delivery return and exchange request creation with photo/reason submission. | Section 4.3 | Phase 07 |
| `FR-CUS-015` | Customer profile, address book management, and account settings update. | Section 4.1 | Phase 07 |
| `FR-CUS-016` | Customer product review submission restricted to verified purchases. | Section 4.3 | Phase 07 |

### 1.2 Finished Goods Inventory (`FR-INV-xxx`)

| Requirement ID | Description | Traceability / Rationale | Target Phase |
|---|---|---|---|
| `FR-INV-001` | Hybrid 3-pool logical allocation tracking (Wholesale-Only, Online-Only, Shared). | DEC-003 | Phase 06/10 |
| `FR-INV-002` | Atomic stock reservation during checkout with 15-minute TTL and automatic background release. | DEC-017, Section 6.1 | Phase 06 |
| `FR-INV-003` | Anti-overselling guarantee via pessimistic row-level locking (`SELECT ... FOR UPDATE`). | Section 6.1 | Phase 06/10 |
| `FR-INV-004` | Inter-pool stock transfers of uncommitted inventory with authorized worker audit logging. | DEC-003, Section 6.1 | Phase 10 |
| `FR-INV-005` | Multi-warehouse inventory balances across Central, Secondary, and Quarantine locations. | Section 6.1 | Phase 10 |
| `FR-INV-006` | Immutable double-entry stock movement ledger recording all issues, receipts, and transfers. | Section 6.1 | Phase 10 |
| `FR-INV-007` | Physical inventory count discrepancy recording and compensating adjustments. | Section 6.1 | Phase 10 |
| `FR-INV-008` | Reorder threshold monitoring and automated low-stock operational alert generation. | Section 6.1 | Phase 10 |
| `FR-INV-009` | Inventory valuation calculation utilizing weighted average and actual batch costing. | Section 6.1 | Phase 10 |

### 1.3 Manufacturing Execution & Planning (`FR-MFG-xxx`)

| Requirement ID | Description | Traceability / Rationale | Target Phase |
|---|---|---|---|
| `FR-MFG-001` | Supplier directory management with material capabilities, pricing, and lead times. | DEC-006, Section 7.1 | Phase 12 |
| `FR-MFG-002` | Deterministic shortage recommendations derived from pending production orders and BOMs. | DEC-005, DEC-006 | Phase 12 |
| `FR-MFG-003` | Purchase order lifecycle management with multi-tier approval gates. | DEC-006, Section 7.1 | Phase 12 |
| `FR-MFG-004` | Raw material receiving, partial shipment acceptance, and incoming inspection quarantine. | DEC-007, Section 7.2 | Phase 12 |
| `FR-MFG-005` | Fabric roll tracking with individual roll IDs, dye lots, roll lengths, and inspection states. | DEC-007, Section 7.2 | Phase 12 |
| `FR-MFG-006` | Master and variant-specific Bill of Materials (BOM) management with component wastage factors. | DEC-008, Section 7.3 | Phase 13 |
| `FR-MFG-007` | BOM versioning, approval workflows, immutable approved revisions, and component cycle checks. | DEC-008, Section 7.3 | Phase 13 |
| `FR-MFG-008` | Hybrid production order planning with explainable rule-based recommendations. | DEC-005, Section 7.4 | Phase 14 |
| `FR-MFG-009` | Factory capacity checks, worker skill constraints, and machine availability validation. | Section 7.4 | Phase 14 |
| `FR-MFG-010` | Configurable multi-stage MES routings (Cutting, Stitching, Finishing, QC, Packaging, FG Receipt). | DEC-009, Section 7.5 | Phase 15 |
| `FR-MFG-011` | Work order tracking with stage-by-stage WIP quantity conservation and line balance. | DEC-009, Section 7.5 | Phase 15 |
| `FR-MFG-012` | Machine tracking, scheduled maintenance logging, breakdown events, and downtime alerts. | Section 7.5 | Phase 15 |
| `FR-MFG-013` | 4-stage Quality Control module with configurable checklists, defect tagging, and rework loops. | DEC-010, Section 7.6 | Phase 15 |
| `FR-MFG-014` | Finished goods receipt linked to approved Grade A QC output with idempotent stock release. | Section 7.6 | Phase 15 |
| `FR-MFG-015` | Batch actual costing calculation combining material consumption, labour, and overhead. | Section 7.3 | Phase 15 |

### 1.4 Operations & Administration (`FR-OPS-xxx`)

| Requirement ID | Description | Traceability / Rationale | Target Phase |
|---|---|---|---|
| `FR-OPS-001` | Worker Portal operational dashboard with live KPIs, sales charts, and production status. | DEC-012, Section 5 | Phase 08 |
| `FR-OPS-002` | Role-Based Access Control (RBAC) with fine-grained module/action permissions. | DEC-016, Section 3.2 | Phase 08 |
| `FR-OPS-003` | Worker account management, credential resets, and immediate session revocation. | Section 3.2 | Phase 08 |
| `FR-OPS-004` | Product catalog administration, draft/publish/archive lifecycle, and media management. | Section 5 | Phase 09 |
| `FR-OPS-005` | Retail order processing queue with pick, pack, dispatch, and delivery workflows. | Section 6.2 | Phase 11 |
| `FR-OPS-006` | Wholesale customer directory, custom pricing tiers, bulk order draft, and fulfillment. | DEC-003, Section 6.2 | Phase 11 |
| `FR-OPS-007` | Return package receiving, quarantine inspection, disposition grading, and restock. | Section 6.2 | Phase 11 |
| `FR-OPS-008` | Simulated refund calculation, authorization, and financial ledger posting. | Section 6.2 | Phase 11 |
| `FR-OPS-009` | Simplified financial reporting (Revenue, COGS, Gross Margin, Liabilities). | DEC-018, Section 8.1 | Phase 16 |
| `FR-OPS-010` | Operational business analytics with date/channel filters and CSV export sanitization. | Section 8.2 | Phase 16 |
| `FR-OPS-011` | Immutable audit logging for all sensitive administrative, inventory, and financial events. | Section 8.3 | Phase 16 |
| `FR-OPS-012` | Protected owner-only demo database reset and deterministic re-seeding mechanism. | DEC-019, Section 11 | Phase 16 |
