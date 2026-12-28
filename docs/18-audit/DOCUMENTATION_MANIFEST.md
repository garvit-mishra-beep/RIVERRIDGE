# DOCUMENTATION_MANIFEST — Authoritative Repository File Manifest

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/18-audit/DOCUMENTATION_MANIFEST.md`

---

## 1. Complete File Inventory by Directory

| Directory | File Count | Description |
|---|:---:|---|
| Root (`/`) | 5 files | `README.md`, `AGENTS.md`, `CHANGELOG.md`, `PROJECT_STATUS.md`, `CONTRIBUTING.md`. |
| `docs/` | 1 file | `README.md` (Master Table of Contents). |
| `docs/01-project/` | 10 files | Project overview, vision, scope, requirements, decisions, assumptions, out-of-scope. |
| `docs/02-architecture/` | 11 files | System architecture, tech stack, file structure, frontend/backend architecture, data flow, state. |
| `docs/03-database/` | 11 files | Database architecture, schema, ERDs, data dictionary, constraints, transactions, seed specs. |
| `docs/04-api/` | 7 files | API architecture, specifications, 140+ endpoints, formats, validation, errors, RBAC matrix. |
| `docs/05-design/` | 16 files | Design philosophy, design system, colors, typography, tokens, components, page specs, references. |
| `docs/06-customer/` | 13 files | Customer journey, auth, discovery, PDP, wishlist, cart, checkout, payments, tracking, returns. |
| `docs/07-worker/` | 12 files | Worker workflow, loopback auth, dashboard, employee management, roles, permissions, catalog. |
| `docs/08-inventory/` | 11 files | Central inventory, 3-pool allocation, SKUs, warehouses, reservations, transfers, ledger, anti-oversell. |
| `docs/09-manufacturing/`| 21 files | Manufacturing ERP/MES, suppliers, procurement, POs, fabric rolls, BOMs, planning, QC, costing. |
| `docs/10-operations/` | 11 files | Retail fulfillment, wholesale bulk, dispatch, simulated tracking, returns, refunds, finance, analytics. |
| `docs/11-security/` | 13 files | Security architecture, threat model, auth, sessions, RBAC, loopback access, CSRF, rate limits. |
| `docs/12-business-rules/`| 7 files | Master rules, invariants, state transitions, exception handling, edge cases, approval thresholds. |
| `docs/13-development/` | 9 files | Development roadmap, phase dependencies, coding standards, naming, git, pnpm, env, RTM. |
| `docs/14-testing/` | 11 files | Testing strategy, unit, integration, E2E, security, performance, data integrity, test scenarios, gates. |
| `docs/15-deployment/` | 7 files | Local deployment, PostgreSQL setup, environment setup, startup script, LAN access, backup/restore. |
| `docs/16-demonstration/`| 6 files | Demo dataset, personas, walkthrough scenarios, zero-downtime reset, presenter script, checklist. |
| `docs/17-governance/` | 5 files | Risk register, known limitations, technical debt, deferred requirements, future expansion. |
| `docs/18-audit/` | 9 files | 9 Phase 00.1 mandatory audit reports. |
| `docs/references/` | 3 assets | `README.md`, `customer-storefront.png` (1,820,727 bytes), `worker-dashboard.png` (1,894,215 bytes). |
| `docs/phases/` | 20 files | Executable blueprints for Phases 00 through 19. |
| `docs/phases/reports/` | 2 files | `PHASE_REPORT_TEMPLATE.md`, `PHASE_00_COMPLETION_REPORT.md`. |
| **TOTALS** | **219 Markdown + 2 PNG Assets** | **100% Comprehensive Coverage** |

---

## 2. File Count Discrepancy Resolution

- In the initial Phase 00 completion report, the table counted 209 files prior to the generation of the report itself. Adding `PHASE_00_COMPLETION_REPORT.md` brought the pre-audit total to **210 Markdown documents**.
- In this Phase 00.1 audit, 9 mandatory audit deliverables have been authored in `docs/18-audit/`, bringing the final authoritative project count to **219 Markdown documents + 2 PNG reference assets**.
