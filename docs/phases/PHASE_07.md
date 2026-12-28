# Phase 07 — Customer Account Portal, Order Tracking & Self-Service UI

> **Phase Classification:** COMPLETED IMPLEMENTATION SPECIFICATION & AUDIT  
> **Canonical Document:** `docs/phases/PHASE_07.md`  
> **Status:** **COMPLETE — ALL 38 ACCEPTANCE CRITERIA VERIFIED [PASS]**  
> **Completion Report:** `docs/phases/reports/phase-07/PHASE_07_COMPLETION_REPORT.md`  
> **Requirement Traceability:** DEC-017, FR-CUS-012, FR-CUS-013, FR-CUS-014, BR-ACC-001–003, BR-WIS-001, BR-RET-001–004, BR-SEC-002

---

## 1. Objective & Scope

Implement customer self-service account portal, address management, order history, live simulated fulfillment timeline, pre-dispatch cancellation, and return/exchange request filing.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 05, Phase 06 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-017, FR-CUS-012, FR-CUS-013, FR-CUS-014`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Implement customer order history and detail endpoints with strict ownership verification.
2. Build account dashboard with order history, profile settings, and saved addresses.
3. Build live order tracking view with milestone timeline (Confirmed, Packed, Dispatched, Delivered).
4. Implement pre-dispatch cancellation workflow with immediate atomic stock restoration.
5. Implement 7-day post-delivery return and exchange request form.
6. Implement simulated refund tracking screen.
7. Build verified-purchase review submission form.

---

## 5. Planned Files & Responsibilities

`apps/storefront/src/app/(account)/*`, `apps/api/src/modules/orders/customer-orders.controller.ts`, `apps/api/src/modules/after-sales/customer-returns.service.ts`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Customer accesses strictly their own orders; pre-dispatch cancellation restores available stock; return requests create pending inspection records.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
