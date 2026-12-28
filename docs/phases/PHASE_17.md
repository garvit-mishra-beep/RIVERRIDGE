# Phase 17 — Cross-App End-to-End Integration, Concurrency Races & Security Audit

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_17.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-021, Gates 04-10, All SEC requirements

---

## 1. Objective & Scope

Execute full end-to-end multi-app integration journeys, database concurrency race tests, security penetration audits, network boundary verification, and automated regression suites.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 01 through Phase 16 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-021, Gates 04-10, All SEC requirements`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Execute Playwright E2E customer-to-worker purchase and fulfillment journey.
2. Execute Playwright E2E low-stock to manufacturing and restock journey.
3. Execute high-concurrency race tests (10 competing checkouts on 1 unit; retail vs wholesale shared competition).
4. Execute security penetration test suite (LAN boundary scan, CSRF, IDOR, session namespace collision).
5. Execute data integrity audit: verify stock ledger sum equals physical on-hand.
6. Execute full monorepo automated test suite across unit, integration, and E2E suites.

---

## 5. Planned Files & Responsibilities

`tests/e2e/*`, `tests/integration/*`, `tests/security/*`, `tests/concurrency/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: All automated test suites pass with 100% success; zero concurrency oversell; network isolation verified; data integrity reconciles without error.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
