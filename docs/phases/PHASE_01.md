# Phase 01 — Monorepo Workspace, Tooling & Ingress Skeleton

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_01.md`  
> **Status:** COMPLETED, REMEDIATED & VERIFIED (Phase 01 and Phase 01.1 Passed All 16 Acceptance Gates)  
> **Remediation Reports:** `docs/phases/reports/phase-01-1/` (7 Verification Reports)  
> **Requirement Traceability:** DEC-002, DEC-014, DEC-015, DEC-020, SEC-001

---

## 1. Objective & Scope

Initialize the pnpm monorepo workspace, Next.js 15 Active LTS applications, Express backend, shared TypeScript packages, environment configurations, and loopback ingress boundaries. Remediated under Phase 01.1 to eliminate Next.js 14 CVEs and establish a clean, non-destructive PostgreSQL migration baseline.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 00 Approved
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-002, DEC-014, DEC-015, DEC-020, SEC-001`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Initialize pnpm workspace and root `package.json`.
2. Configure TypeScript, ESLint, Prettier configs.
3. Scaffold `apps/storefront` (Next.js 14 App Router, Port 3000).
4. Scaffold `apps/worker-portal` (Next.js 14 App Router, Port 3001, Loopback bind).
5. Scaffold `apps/api` (Express.js, Port 5000, Loopback bind).
6. Scaffold `packages/` (design-system, shared-types, validation, utilities, configuration).
7. Configure Helmet, CORS, and request logging.
8. Verify local network boundary isolation.

---

## 5. Planned Files & Responsibilities

`pnpm-workspace.yaml`, `package.json`, `apps/storefront/*`, `apps/worker-portal/*`, `apps/api/*`, `packages/*`, `.env.example`, `scripts/dev.ps1`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: All applications build and start concurrently; storefront responds on port 3000; worker portal and API reject non-loopback IPs; health checks return 200 OK.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
