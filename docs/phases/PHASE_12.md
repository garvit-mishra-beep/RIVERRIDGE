# Phase 12 — Supplier Portal, Material Master, Fabric Rolls & Procurement

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_12.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-006, DEC-007, FR-MFG-001, FR-MFG-004, FR-MFG-005

---

## 1. Objective & Scope

Implement approved supplier directory, raw material masters, fabric roll tracking with dye lots and lengths, rule-based shortage recommendations, and purchase order lifecycles.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 08, Phase 10 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-006, DEC-007, FR-MFG-001, FR-MFG-004, FR-MFG-005`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Build supplier directory with material offerings, pricing, and delivery performance metrics.
2. Build raw material master catalog (Fabrics, Trims, Threads, Packaging).
3. Implement fabric roll inventory tracking (Roll ID, Dye Lot, Length, Width, GSM, Storage Bin).
4. Implement deterministic shortage calculation algorithm from production demand.
5. Build purchase order drafting and multi-tier approval workflow.
6. Implement incoming delivery receiving into Quarantine with partial delivery support.
7. Implement incoming fabric roll quality inspection releasing approved rolls to Available stock.

---

## 5. Planned Files & Responsibilities

`apps/worker-portal/src/app/(operations)/procurement/*`, `apps/worker-portal/src/app/(operations)/raw-materials/*`, `apps/api/src/modules/suppliers/*`, `apps/api/src/modules/procurement/*`, `apps/api/src/modules/raw-materials/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Shortage recommendations accurately evaluate open POs; fabric rolls enforce dye lot integrity; rejected rolls remain quarantined.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
