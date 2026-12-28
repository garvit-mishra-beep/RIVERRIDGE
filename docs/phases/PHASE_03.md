# Phase 03 — Shared Design System, Tokens & UI Primitives

> **Phase Classification:** PLANNED IMPLEMENTATION SPECIFICATION  
> **Canonical Document:** `docs/phases/PHASE_03.md`  
> **Status:** PLANNED (Do not implement during Phase 00)  
> **Requirement Traceability:** DEC-011, DEC-012, DEC-015

---

## 1. Objective & Scope

Build the shared design system package with Tailwind CSS tokens, Radix UI primitives, typography hierarchy, and UI component foundations matching approved reference PNGs.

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

- **Requirement IDs**: `DEC-011, DEC-012, DEC-015`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Configure Tailwind CSS preset with approved tokens (Burgundy, Ink, Ivory, Stone).
2. Implement typography scales: Baskerville serif paired with Inter sans-serif.
3. Build button primitives (Primary Black, Secondary Outline, Burgundy Accent).
4. Build Radix UI accessible wrappers (Dialog, DropdownMenu, Tabs, Select, Tooltip).
5. Build data display components (DataTable, MetricCard, StatusBadge).
6. Build responsive layout shells (Storefront header/footer, Worker dark sidebar).
7. Verify zero CSS gradients and zero AI visual anti-patterns.

---

## 5. Planned Files & Responsibilities

`packages/design-system/src/tokens/*`, `packages/design-system/src/components/*`, `packages/design-system/src/tailwind.preset.ts`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: Design tokens render accurately across viewports; Radix components pass keyboard accessibility; component visual audit matches reference colors.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
