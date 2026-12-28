# Phase 16 — Financial Management, Operational Reporting & Business Analytics

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_16.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-018, FR-OPS-009, FR-OPS-010, FR-OPS-011

---

## 1. Objective & Scope

Implement simplified financial ledgers, revenue and COGS recognition, gross margin calculations, operational reporting, formula-safe CSV exports, and structured audit logs.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 10, Phase 11, Phase 15 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-018, FR-OPS-009, FR-OPS-010, FR-OPS-011`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Implement double-entry financial ledger recording revenue, COGS, liabilities, and refunds.
2. Build financial overview dashboard showing Net Revenue, COGS, and Gross Margin.
3. Build operational reporting screens with multi-dimensional date and channel filters.
4. Implement formula-safe CSV export utility with sanitization against spreadsheet injection.
5. Build structured system audit log viewer with actor, resource, and timestamp filtering.
6. Connect worker notification center to operational event stream.

---

## 5. Planned Files & Responsibilities

`apps/worker-portal/src/app/(operations)/finance/*`, `apps/worker-portal/src/app/(operations)/analytics/*`, `apps/worker-portal/src/app/administration/audit/*`, `apps/api/src/modules/finance/*`, `apps/api/src/modules/analytics/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Financial reports reconcile exactly with sales and manufacturing costs; CSV exports escape dangerous formula characters; audit log records all sensitive mutations.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
