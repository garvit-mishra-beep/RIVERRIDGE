# Phase 09 — Worker Catalog Management, Media Administration & Pricing

> **Phase Classification:** IMPLEMENTED & VERIFIED (STOP DIRECTIVE ACTIVE PRIOR TO PHASE 10)  
> **Canonical Document:** `docs/phases/PHASE_09.md`  
> **Status:** COMPLETE (Verified 2026-12-01; Formal Reports in `docs/phases/reports/phase-09/`)  
> **Requirement Traceability:** Section 4.2, Section 5

---

## 1. Objective & Scope

Implement worker-side product and SKU administration, category management, collection curation, variant pricing, promotional coupon creation, and media uploading.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 04, Phase 08 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `Section 4.2, Section 5`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Build product catalog management table with status filtering (Draft, Published, Archived).
2. Build product creation and editing form with variant generator.
3. Implement local file upload adapter for product photography.
4. Build category and subcategory taxonomy management UI.
5. Build curated collection membership editor.
6. Build pricing and discount management UI (MRP, retail base price, wholesale tiers).
7. Implement promotional coupon configuration and usage cap management.

---

## 5. Planned Files & Responsibilities

`apps/worker-portal/src/app/(operations)/products/*`, `apps/api/src/modules/catalog/worker-catalog.controller.ts`, `apps/api/src/modules/pricing/*`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Published product edits immediately reflect on storefront; historical order snapshots remain immutable; unpublished drafts hidden from public API.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
