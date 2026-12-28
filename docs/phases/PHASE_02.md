# Phase 02 — Database Schema, Migrations & 24-Month Seed Engine

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_02.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-013, DEC-014, DEC-019

---

## 1. Objective & Scope

Implement the PostgreSQL 16 relational database schema with Prisma ORM, migrations, database constraints, deterministic 24-month seed engine, and protected reset utility.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 01 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-013, DEC-014, DEC-019`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Configure Prisma client and connection pool.
2. Author `schema.prisma` covering all 45 relational entities.
3. Execute initial Prisma migration `init_relational_schema`.
4. Apply database CHECK constraints and custom indexes.
5. Implement deterministic 24-month seed generator script.
6. Seed 60 parent products, 900+ SKUs, 500 customers, 2,000 orders, 40 suppliers, 300 rolls, 180 BOMs, 150 production orders.
7. Implement owner-only database reset utility.
8. Author seed count assertion test suite.

---

## 5. Planned Files & Responsibilities

`database/prisma/schema.prisma`, `database/prisma/migrations/*`, `database/seeds/seed.ts`, `database/scripts/reset-db.ts`, `database/scripts/verify-counts.ts`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Database migrations apply cleanly; exact seed counts verified by automated assertion script; database reset utility completes in < 15 seconds.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
