# Phase 13 — Technical Specifications, Bill of Materials & Routing Revisions

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_13.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-008, FR-MFG-006, FR-MFG-007

---

## 1. Objective & Scope

Implement master and variant-specific Bill of Materials (BOM), revision versioning, component wastage factors, cycle detection, approved material substitutions, and cost estimation.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 12 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-008, FR-MFG-006, FR-MFG-007`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Build garment technical specification editor (measurements, tolerances, construction details).
2. Build master Bill of Materials (BOM) management UI with component line items.
3. Implement variant-specific BOM overrides (fabric length by size, button color by fabric).
4. Implement BOM revision lifecycle (`DRAFT`, `APPROVED`, `SUPERSEDED`) with immutable approved states.
5. Implement component cycle detection algorithm for multi-level subassemblies.
6. Implement approved material substitution workflow with cost variance calculation.
7. Build estimated garment costing calculator (Materials + Direct Labour + Factory Overhead).

---

## 5. Planned Files & Responsibilities

`apps/worker-portal/src/app/(operations)/product-engineering/*`, `apps/api/src/modules/bom/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: BOM component resolution covers all 900+ SKUs; approved revisions are strictly immutable; circular component references are rejected with validation error.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
