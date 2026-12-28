# RIVERRIDGE — Premium Menswear D2C & Connected Manufacturing ERP

> **NOTICE: Local Demonstration Prototype & Enterprise Handover Package**  
> This repository contains the complete specification, system architecture, database design, API contracts, domain workflows, and verified native Windows implementation for **RIVERRIDGE** (`v1.0.0-demo`).  
> **Status:** **Phase 19 Technically Complete — Owner Acceptance Pending.** Verified: 127 PostgreSQL tables (`12` migrations), `372` Express endpoints, `83` Next.js App Router pages, `0` TS/ESLint warnings, native one-click `.cmd` launchers, LAN Storefront QR access, and complete `handover/` package.

---

## 1. Executive Summary

**RIVERRIDGE** is an integrated platform coupling a direct-to-consumer (D2C) e-commerce storefront for refined menswear with an end-to-end manufacturing Enterprise Resource Planning (ERP) and Manufacturing Execution System (MES). It bridges the entire garment lifecycle—from fiber and fabric procurement, bill of materials (BOM) management, multi-stage factory production, and quality control (QC), through hybrid inventory management, omnichannel retail/wholesale sales, and post-purchase customer operations.

The platform is designed as an interactive, fully functional, locally runnable **brand-approval prototype**. It executes on a local PostgreSQL 19.0 database with real server-side session authentication, strictly isolated network interfaces, deterministic state persistence, and simulated external services (payments, carrier logistics, and notifications).

---

## 2. Key Architecture Characteristics

| Dimension | Specification | Authority Reference |
|---|---|---|
| **Architecture Pattern** | Modular Monolith (Express.js 5 + TypeScript Backend) | DEC-014, DEC-015 |
| **Storefront App** | Next.js 16 (App Router, Turbopack) + React 19, Port 3000 | DEC-015 |
| **Worker Portal App** | Next.js 16 (App Router, Turbopack) + React 19, Port 3001 (Loopback only) | DEC-002, DEC-012 |
| **Database & ORM** | PostgreSQL 19.0 + Prisma 7.10.1 ORM (Port 5433) | DEC-014, DEC-015 |
| **Network Isolation** | Public LAN access allowed for Storefront (3000); Worker (3001) & API (5000) bound strictly to `127.0.0.1` | DEC-002, SEC-001 |
| **Inventory Model** | Hybrid 3-Pool Allocation (Wholesale-Only, Online-Only, Shared) | DEC-003, DEC-017 |
| **Initial Catalogue** | 60 Parent Products (20 Shirts, 20 Trousers, 20 T-Shirts), 960 SKUs | DEC-013 |
| **Manufacturing Scope**| In-House MES: Cutting → Stitching → Finishing → QC → Packaging → Stock Receipt | DEC-004, DEC-009 |
| **Deployment Target** | 100% Local Native Windows (Node.js v26.13.1 LTS, pnpm 12.23.0) | DEC-020 |

---

## 3. Repository Documentation Hierarchy

All canonical documentation is organized within the [`docs/`](file:///d:/Divya/docs/README.md) directory:

- [**01. Project Context & Requirements**](file:///d:/Divya/docs/01-project/PROJECT_OVERVIEW.md): Business vision, boundaries, functional catalog, and non-negotiable decision register.
- [**02. Architecture & File Structure**](file:///d:/Divya/docs/02-architecture/SYSTEM_ARCHITECTURE.md): System topology, C4 diagrams, modular monolith structure, data flow, and file manifests.
- [**03. Database Design & Seeds**](file:///d:/Divya/docs/03-database/DATABASE_ARCHITECTURE.md): Relational schema, ER diagrams, data dictionary, constraints, 24-month seed data, and reset strategy.
- [**04. API Contracts & Specifications**](file:///d:/Divya/docs/04-api/API_ARCHITECTURE.md): REST endpoints, Zod validation schemas, error envelopes, and RBAC matrix.
- [**05. UI/UX Design System**](file:///d:/Divya/docs/05-design/DESIGN_PHILOSOPHY.md): Visual design specs based on approved PNG references, tokens, component library, and responsive guidelines.
- [**06. Customer Workflows**](file:///d:/Divya/docs/06-customer/CUSTOMER_WORKFLOW.md): Browsing, persistent cart, checkout, payments, and self-service after-sales.
- [**07. Worker Workflows**](file:///d:/Divya/docs/07-worker/WORKER_WORKFLOW.md): Operational workspace, RBAC roles, product catalog management, and customer administration.
- [**08. Finished Goods Inventory**](file:///d:/Divya/docs/08-inventory/INVENTORY_ARCHITECTURE.md): 3-pool hybrid allocation, atomic reservations, ledger reconciliation, and anti-overselling.
- [**09. Manufacturing ERP & MES**](file:///d:/Divya/docs/09-manufacturing/MANUFACTURING_ARCHITECTURE.md): Suppliers, POs, raw materials, fabric rolls, BOM versioning, production planning, MES stages, and QC.
- [**10. Operations & Logistics**](file:///d:/Divya/docs/10-operations/ORDER_MANAGEMENT.md): Wholesale orders, pick/pack/dispatch, simulated carrier tracking, and financial reconciliation.
- [**11. Security Architecture**](file:///d:/Divya/docs/11-security/SECURITY_ARCHITECTURE.md): Threat modeling, network boundaries, session management, CSRF, and audit logging.
- [**12. Business Rules & Invariants**](file:///d:/Divya/docs/12-business-rules/BUSINESS_RULES.md): Formal business invariants, state transition matrices, and approval gates.
- [**13. Development Roadmap**](file:///d:/Divya/docs/13-development/DEVELOPMENT_ROADMAP.md): 20-phase delivery sequence, package structures, coding standards, and RTM.
- [**14. Testing & Quality Strategy**](file:///d:/Divya/docs/14-testing/TESTING_STRATEGY.md): Unit/integration/E2E test suites and the 14 mandatory quality gates.
- [**15. Deployment & Local Operations**](file:///d:/Divya/docs/15-deployment/LOCAL_DEPLOYMENT.md): Native Windows environment setup, PostgreSQL configuration, and startup scripts.
- [**16. Demonstration Strategy**](file:///d:/Divya/docs/16-demonstration/DEMO_DATASET.md): 24-month demo dataset, presenter walkthrough scripts, and isolated reset protocols.
- [**17. Governance & Risk Register**](file:///d:/Divya/docs/17-governance/RISK_REGISTER.md): Risk management, known limitations, technical debt, and deferred features.
- [**Development Phases (00–19)**](file:///d:/Divya/docs/phases/PHASE_00.md): Detailed implementation blueprints for every sequential engineering phase.

---

## 4. Planned Local Port & Network Map

```text
       [ Trusted Local LAN / Wi-Fi ]
                     │
       ┌─────────────┴─────────────┐
       │ (Port 3000)               │
       ▼                           ▼
┌──────────────┐            ┌──────────────┐
│ Brand Owner  │            │ Laptop Local │
│ Mobile Phone │            │ Browser Host │
└──────┬───────┘            └──────┬───────┘
       │                           │
───────┼───────────────────────────┼──────────────────────────────
       │                           │  [ Host Loopback (127.0.0.1) Only ]
       ▼                           ▼
┌──────────────────────────────────────────┐
│ Storefront App (Next.js - Port 3000)     │
│ Public Ingress BFF Proxy (/api/public)   │
└────────────────────┬─────────────────────┘
                     │
                     ▼
┌──────────────────────────────────────────┐  ┌──────────────────────────────────────────┐
│ Worker Portal (Next.js - Port 3001)      │  │ PostgreSQL 19 (Port 5433)                │
│ Private Ingress Loopback Only            │  │ Canonical Relational State (127 Tables)  │
└────────────────────┬─────────────────────┘  └────────────────────▲─────────────────────┘
                     │                                             │
                     ▼                                             │
┌──────────────────────────────────────────────────────────────────┴─────────────────────┐
│ Central Backend API (Express.js + TypeScript - Loopback Port 5000)                     │
│ Modules: Auth, Catalog, Inventory, Manufacturing, Orders, Logistics, Finance, Audit    │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 5. Native Windows One-Click Launchers & Database Controls

```powershell
# Double-click root launchers or run via pnpm:
.\START_RIVERRIDGE.cmd     # Launch API (127.0.0.1:5000), Storefront (0.0.0.0:3000), Worker (127.0.0.1:3001) + LAN QR
.\STOP_RIVERRIDGE.cmd      # Gracefully stop launcher-tracked RIVERRIDGE services
.\RIVERRIDGE_STATUS.cmd    # Check service health, port bindings, LAN URL, and latest backup
.\BUILD_RIVERRIDGE.cmd     # Compile fresh production builds for API, Storefront, and Worker Portal
.\BACKUP_RIVERRIDGE.cmd    # Create compressed pg_dump + media ZIP backup with SHA-256 checksums
.\RESET_DEMO_DATA.cmd      # Guarded demo reset (YES_RESET_DEMO confirmation + automatic pre-reset backup)

# CLI equivalents:
pnpm setup                 # Controlled environment bootstrap & migration check
pnpm start                 # Start compiled stack cleanly
pnpm db:audit              # Run comprehensive database & ledger integrity audit
```

See [**`handover/README_FIRST.md`**](file:///d:/Divya/handover/README_FIRST.md) for quick-start steps, demo credentials, user manuals, and presenter scripts.

# Run database integrity and quantity targets audit
pnpm db:audit

# Protected demonstration reset & recovery (requires explicit --confirm)
pnpm db:reset:demo -- --confirm

# Run automated database test suite (schema, integrity, concurrency, reset)
pnpm test:database

# Run full monorepo test suite (70 tests, 100% pass rate)
pnpm test
```

---

## 6. Development Phases Summary

Phase 00 documentation is authoritative. Implementation proceeds strictly phase-by-phase upon explicit user authorization:

1. **Phase 00:** Architecture, Documentation, and Governance Blueprint *(Complete)*
2. **Phase 01:** Monorepo Workspace, Tooling, and Ingress Skeleton *(Complete)*
3. **Phase 02:** Relational Database Schema, Migrations, and 24-Month Seed Engine *(Complete)*
4. **Phase 03–18.1:** Storefront, Auth/RBAC, Commerce, Customer Portal, Worker Portal, Catalogue, 3-Pool Inventory, Fulfilment/Wholesale/After-Sales, Procurement, Engineering BOM, Planning/MRP, MES/QC, Finance/BI, Hardening, UI/UX Polish, and Performance Optimization *(Complete)*
5. **Phase 19:** Native Windows Deployment, LAN Storefront QR Access, Backup/Restore, Handover Documentation, and Demonstration Rehearsal *(Technically Complete — Owner Acceptance Pending)*
