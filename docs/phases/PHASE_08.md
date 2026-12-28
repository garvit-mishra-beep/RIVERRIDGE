# Phase 08 — Worker Portal Foundation, Global Navigation & Executive Dashboard

> **Phase Classification:** COMPLETED & VERIFIED SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_08.md`  
> **Status:** COMPLETED & VERIFIED (See `docs/phases/reports/phase-08/PHASE_08_COMPLETION_REPORT.md`)  
> **Requirement Traceability:** DEC-012, DEC-016, Section 5

---

## 1. Objective & Scope

Implement the private worker operational shell, responsive sidebar, global search, real-time KPI metrics, sales performance chart, and worker account management matching approved reference.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 02, Phase 03, Phase 05 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-012, DEC-016, Section 5`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Build worker layout shell: Dark Slate sidebar (`#1A1A1A`), Deep Burgundy active states, top search header (`Ctrl K`).
2. Implement executive overview dashboard matching `worker-dashboard.png`.
3. Connect 4 KPI cards to real database aggregations (Total Revenue, Orders, Stock, Batches).
4. Implement 6-month Sales Performance bar chart using Recharts.
5. Implement In-Production highlight card (Batch B-1042 progress, due date, units).
6. Implement Recent Orders table with status badges and quick actions.
7. Implement Inventory Allocation donut chart (Wholesale 40%, Online 35%, Shared 25%).
8. Build worker account and role assignment management UI.

---

## 5. Planned Files & Responsibilities

`apps/worker-portal/src/app/*`, `apps/api/src/modules/analytics/dashboard.service.ts`, `apps/api/src/modules/workers/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Dashboard values reconcile with underlying database records; layout matches `worker-dashboard.png`; restricted roles see filtered dashboard views.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
