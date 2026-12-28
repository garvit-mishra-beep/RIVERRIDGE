# Phase 10 — Hybrid Inventory Management, Physical Audits & Stock Ledger

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_10.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-003, FR-INV-001, FR-INV-004, FR-INV-006

---

## 1. Objective & Scope

Extend Phase 06 inventory core into full operational inventory module: 3-pool allocation UI, warehouse management, inter-pool transfers, physical count audits, and double-entry movement ledger.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 06, Phase 08 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-003, FR-INV-001, FR-INV-004, FR-INV-006`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Build hybrid 3-pool inventory management table (Wholesale, Online, Shared balances by SKU).
2. Implement authorized inter-pool stock transfer modal with audit logging.
3. Build multi-warehouse view (Central, North, Quarantine locations).
4. Implement inter-warehouse transfer shipment workflow with in-transit states.
5. Build physical inventory verification and discrepancy adjustment screen.
6. Implement double-entry stock movement ledger viewer with audit filters.
7. Implement low-stock threshold alert configuration.

---

## 5. Planned Files & Responsibilities

`apps/worker-portal/src/app/(operations)/inventory/*`, `apps/api/src/modules/inventory/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Uncommitted stock transfers successfully between pools; committed stock is strictly protected; physical discrepancy adjustments write compensating ledger entries.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
