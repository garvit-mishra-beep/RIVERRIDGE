# Phase 06 — Shopping Bag, Early Transactional Inventory Core & Payment

> **Phase Classification:** COMPLETED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_06.md`  
> **Status:** **COMPLETE — ALL 38 GATES VERIFIED [PASS]** (See [`docs/phases/reports/phase-06/PHASE_06_COMPLETION_REPORT.md`](file:///d:/Divya/docs/phases/reports/phase-06/PHASE_06_COMPLETION_REPORT.md))  
> **Requirement Traceability:** DEC-003, DEC-017, FR-CUS-007, FR-CUS-010, FR-INV-002

---

## 1. Objective & Scope

Implement persistent shopping bag, guest-to-account cart merge, early transactional inventory reservation engine, simulated payments (Card, UPI, COD), and order creation.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 02, Phase 04, Phase 05 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-003, DEC-017, FR-CUS-007, FR-CUS-010, FR-INV-002`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Implement guest cart persistence in client localStorage.
2. Implement server-side cart merge and price revalidation (`/api/v1/customer/cart/merge`).
3. Implement early transactional inventory service (`stock_allocations`, row locking, 15m TTL).
4. Build multi-step checkout UI (Address, PIN validation, Coupon code, Payment selection).
5. Implement atomic checkout stock reservation with row-level locks (`SELECT ... FOR UPDATE`).
6. Implement simulated payment adapter (Card, UPI, Cash on Delivery).
7. Implement order creation and reservation-to-commitment transition.
8. Build order confirmation screen with unique `#RR-XXXX` reference.

---

## 5. Planned Files & Responsibilities

`apps/api/src/modules/cart/*`, `apps/api/src/modules/checkout/*`, `apps/api/src/modules/inventory/early-inventory.service.ts`, `apps/storefront/src/app/(commerce)/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Concurrent checkout race test on final unit passes without overselling; failed payments release reservations cleanly; order creates valid commitment.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
