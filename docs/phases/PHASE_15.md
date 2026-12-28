# Phase 15 — Manufacturing Execution System (MES), Workforce Allocation & QC

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_15.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-009, DEC-010, FR-MFG-010, FR-MFG-013, FR-MFG-014

---

## 1. Objective & Scope

Implement shop floor MES execution across 6 routing stages, work order tracking, operator/machine assignments, machine downtime logging, 4-stage QC, and finished goods stock receipt.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 14 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-009, DEC-010, FR-MFG-010, FR-MFG-013, FR-MFG-014`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Build MES production batch tracking board (Cutting, Prep, Stitching, Finishing, QC, Packaging).
2. Implement work order stage advance actions with quantity conservation verification.
3. Implement workforce station assignment and direct labour hour tracking.
4. Build machine tracking and unscheduled maintenance/downtime logging.
5. Build 4-stage Quality Control module with configurable inspection checklists.
6. Implement defect logging with rework loops and scrap recording.
7. Implement finished goods receipt: releases Grade A passed garments into finished inventory and allocates across pools.

---

## 5. Planned Files & Responsibilities

`apps/worker-portal/src/app/(operations)/manufacturing/*`, `apps/worker-portal/src/app/(operations)/quality/*`, `apps/api/src/modules/mes/*`, `apps/api/src/modules/quality/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Garments advance through all MES stages conserving quantities; only Grade A garments enter finished stock; finished stock receipts update storefront availability.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
