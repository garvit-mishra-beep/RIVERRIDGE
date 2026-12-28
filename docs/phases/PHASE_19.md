# Phase 19 — Local Deployment Package, Rehearsal Walkthrough & Final Acceptance

> **Phase Classification:** PHASE 19 SPECIFICATION & EXECUTION RECORD  
> **Canonical Document:** `docs/phases/PHASE_19.md`  
> **Status:** TECHNICALLY COMPLETE — OWNER ACCEPTANCE PENDING (`P19-AC-075`–`077`)  
> **Requirement Traceability:** DEC-020, DEC-021, Gates 01-14

---

## 1. Objective & Scope

Assemble the local native Windows execution package, verify single-command startup scripts, execute full scripted rehearsal across laptop and mobile phone, and verify all 14 quality gates.

---

## 2. Prerequisites & Required Reading

- **Prerequisites**: Phase 18 Complete
- **Required Reading**:
  - `docs/01-project/DECISION_LOG.md`
  - `docs/02-architecture/SYSTEM_ARCHITECTURE.md`
  - `docs/02-architecture/FILE_STRUCTURE.md`
  - Applicable domain documentation in `docs/`.

---

## 3. Requirements Addressed

- **Requirement IDs**: `DEC-020, DEC-021, Gates 01-14`
- **Architectural Invariants Enforced**:
  - Maintain strict separation between Storefront and Worker Portal.
  - Zero application mutations without server-side validation and authorization.
  - Money stored as integer minor units (paise); timestamps in UTC.
  - Stock allocations must never become negative (`available >= 0`).

---

## 4. Granular Implementation Tasks (In Dependency Order)

1. Finalize native Windows startup script (`scripts/dev.ps1`).
2. Verify local database backup and restore utility (`scripts/backup.ps1`).
3. Execute clean database reset to 24-month baseline.
4. Configure trusted local Wi-Fi LAN access for mobile smartphone demonstration.
5. Execute complete presenter scripted rehearsal (`BRAND_OWNER_PRESENTATION.md`).
6. Verify all 14 final quality gates with documented evidence.
7. Generate final platform presentation readiness report.

---

## 5. Planned Files & Responsibilities

`scripts/dev.ps1`, `scripts/backup.ps1`, `scripts/reset.ps1`, `docs/phases/reports/PHASE_19_FINAL_REPORT.md`.

---

## 6. Testing & Verification Requirements

- **Unit Testing**: Vitest test suites verifying domain calculations and Zod schemas.
- **Integration Testing**: Real PostgreSQL transactions verifying constraints and state transitions.
- **Security Testing**: Verify session isolation, RBAC guards, and loopback boundaries.
- **Manual Verification**: Execute explicit user journeys on both mobile and desktop viewports.

---

## 7. Exit Criteria & Deliverables

- **Exit Criteria**: All 14 quality gates verified PASS; single-command startup functions reliably; multi-device rehearsal completes flawlessly; ready for executive demonstration.
- **Mandatory Deliverables**: Scoped source files, passing automated test suites, and completed phase report in `docs/phases/reports/`.
- **STOP Directives**: **Stop after this phase and await explicit user approval before proceeding to the next phase.**
