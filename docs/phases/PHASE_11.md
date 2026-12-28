# Phase 11 — Wholesale Operations, Order Fulfillment, Logistics & Returns

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_11.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-003, DEC-017, FR-WHO-001, FR-LOG-001

---

## 1. Objective & Scope

Implement wholesale bulk order processing, warehouse pick/pack queues, shipping label generation, carrier dispatch tracking, return package receipt, and refund processing.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 07, Phase 10 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-003, DEC-017, FR-WHO-001, FR-LOG-001`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Build retail order fulfillment queue with multi-status tabs (Confirmed, Packed, Dispatched).
2. Implement pick list generation and barcode packing verification.
3. Implement dispatch handover form: carrier selection, tracking code generation, physical on-hand stock deduction.
4. Build wholesale buyer directory and bulk order creation with wholesale price tiering.
5. Implement wholesale inventory allocation (Wholesale pool then Shared pool).
6. Build return package receiving into Quarantine and quality disposition logging.
7. Implement simulated refund authorization and customer order timeline update.

---

## 5. Planned Files & Responsibilities

`apps/worker-portal/src/app/(operations)/orders/*`, `apps/worker-portal/src/app/(operations)/wholesale/*`, `apps/api/src/modules/logistics/*`, `apps/api/src/modules/after-sales/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Retail dispatch deducts on-hand stock exactly once; wholesale orders respect pool protections; return inspection approves restock into saleable inventory.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
