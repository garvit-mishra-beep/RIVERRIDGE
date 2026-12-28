# Phase 14 — Intelligent Production Planning, Demand Signals & Scheduling

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_14.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-005, FR-MFG-008, FR-MFG-009

---

## 1. Objective & Scope

Implement hybrid production order planning, explainable rule-based recommendations from sales velocity, capacity checking, manager approval gates, and material reservation.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 10, Phase 13 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-005, FR-MFG-008, FR-MFG-009`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Implement demand signal aggregator (30-day sales velocity, wholesale backorders, reorder points).
2. Implement explainable production recommendation engine.
3. Build production planning workspace showing recommended batches, reasoning, and required materials.
4. Build manager approval workflow with manual quantity override and reason capture.
5. Implement factory capacity and machine availability validation.
6. Implement raw material reservation against approved BOM versions for scheduled batches.
7. Handle material shortage blocking and automated PO recommendation triggering.

---

## 5. Planned Files & Responsibilities

`apps/worker-portal/src/app/(operations)/manufacturing/plans/*`, `apps/api/src/modules/production-planning/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Recommendations display transparent calculation formulas; production orders require human approval; approved orders atomically reserve raw materials.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
