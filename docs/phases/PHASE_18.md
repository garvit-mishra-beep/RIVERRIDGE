# Phase 18 — UI/UX Polish, Accessibility Review & Performance Hardening

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_18.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-011, DEC-012, DEC-021, Gates 01-03, Gate 11

---

## 1. Objective & Scope

Conduct pixel-level visual review against approved reference PNGs, responsive audit across 4 viewports, WCAG 2.2 AA accessibility evaluation, and local performance optimization.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 17 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-011, DEC-012, DEC-021, Gates 01-03, Gate 11`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Perform visual regression review against `customer-storefront.png` and `worker-dashboard.png`.
2. Audit responsive layout across 390px, 768px, 1024px, and 1440px viewports.
3. Verify 100% of interactive controls and links have functional behaviors (zero dead links).
4. Execute Axe accessibility audit asserting zero WCAG 2.2 AA violations.
5. Verify keyboard navigation and screen reader tags across all customer and worker screens.
6. Optimize local image loading, Next.js bundle sizes, and database indexes.
7. Verify API response times meet local performance targets (< 250ms routine, < 500ms checkout).

---

## 5. Planned Files & Responsibilities

`apps/storefront/src/styles/*`, `apps/worker-portal/src/styles/*`, `packages/design-system/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Visual fidelity approved; zero layout overflow across target viewports; zero accessibility violations; API benchmarks confirmed.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
