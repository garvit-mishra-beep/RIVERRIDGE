# DECISION_LOG — Non-Negotiable Architecture Decisions

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/01-project/DECISION_LOG.md`  
> **Requirement Traceability:** DEC-001 through DEC-022

---

## 1. Approved Decision Register

| ID | Title | Approved Decision Summary | Rationale & Tradeoffs |
|---|---|---|---|
| `DEC-001` | Primary User Types | Exactly two user types: Customer and Worker. Guest is an unauthenticated Customer state. | Eliminates unnecessary user entity duplication; ensures clean authorization boundaries. |
| `DEC-002` | Interface Separation | Two independent Next.js applications; no worker links or bundles exposed on storefront. | Enforces strict network and security boundaries; prevents route sniffing. |
| `DEC-003` | Finished Goods Inventory | Hybrid 3-pool allocation: Wholesale-Only, Online-Only, and Shared pools. | Prevents channel conflict while allowing dynamic stock pooling. |
| `DEC-004` | Manufacturing Scope | Complete manufacturing ERP and MES from procurement to finished stock. | Fulfills core business differentiator: in-house manufacturing connectivity. |
| `DEC-005` | Production Planning | Intelligent hybrid: explainable rule-based recommendations with human approvals. | Avoids opaque black-box AI algorithms; guarantees operator accountability. |
| `DEC-006` | Procurement Management | Intelligent procurement shortage tracking with mandatory worker approval gates. | Prevents duplicate purchasing while ensuring material availability. |
| `DEC-007` | Raw Material Inventory | Lot and fabric roll tracking with dye lot, roll length, reservation, and scrap tracking. | Provides end-to-end defect traceability back to source fabric rolls. |
| `DEC-008` | Bill of Materials (BOM) | Versioned, variant-specific BOMs with approved substitutes and wastage modeling. | Supports manufacturing precision across diverse garment styles and fits. |
| `DEC-009` | Manufacturing Execution | Complete MES with multi-stage routings, batch work orders, WIP, and machine tracking. | Enables real-time shop floor visibility and labour/machine bottleneck tracking. |
| `DEC-010` | Quality Control (QC) | 4-stage functional QC module (Incoming, In-Process, Finished Garment, Returns). | Guarantees only Grade A approved garments enter saleable inventory pools. |
| `DEC-011` | Customer UI Design | Approved homepage reference: 95% premium editorial, 5% quirky; strictly no CSS gradients. | Delivers sophisticated, trustworthy aesthetic matching premium menswear. |
| `DEC-012` | Worker UI Design | Modern commerce + enterprise hybrid based on selected 3rd dashboard reference; 0% quirky. | Optimizes for dense, actionable operational data entry and throughput. |
| `DEC-013` | Initial Catalogue | Exactly 60 unique parent products (20 Shirts, 20 Trousers, 20 T-Shirts), 900+ valid SKUs. | Provides realistic, diverse catalog scale to prove filtering and search. |
| `DEC-014` | Prototype Architecture | Modular monolith with Express.js, TypeScript, PostgreSQL 16, and Prisma ORM. | Minimizes microservice complexity while maintaining clean domain boundaries. |
| `DEC-015` | Technology Stack | Next.js 14, Express.js, TypeScript, Tailwind CSS, Radix UI, Zustand, TanStack Query. | Industry-standard modern TypeScript ecosystem with robust typing. |
| `DEC-016` | Worker Access Control | Configurable RBAC with module/action permissions; owner-managed worker accounts. | Enforces principle of least privilege across internal factory operations. |
| `DEC-017` | Connected Commerce | Persistent cart, atomic checkout reservation, simulated payments, and after-sales. | Demonstrates full commercial lifecycle without requiring live banking APIs. |
| `DEC-018` | ERP Demonstration Scope | All major modules support real persistent database operations, not fake CRUD. | Demonstrates genuine architectural value to executive stakeholders. |
| `DEC-019` | Extensive Demo Dataset | Deterministic 24-month business history pre-seeded across all operational domains. | Provides immediate, rich analytical charts and historical reporting. |
| `DEC-020` | Local Deployment Target | 100% local native Windows deployment; no Docker or cloud hosting dependencies. | Guarantees reliable, offline demonstration capability anywhere. |
| `DEC-021` | Acceptance Framework | 14 mandatory quality gates with verifiable automated and manual evidence. | Ensures rigorous verification before prototype sign-off. |
| `DEC-022` | Phased Delivery | 20 sequential development phases (Phase 00 to 19); Phase 00 documentation-only. | Establishes disciplined, verified execution without premature coding. |
