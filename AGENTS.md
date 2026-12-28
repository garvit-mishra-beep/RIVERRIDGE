# AGENTS.md — Permanent Operating Protocol for Coding Agents

> **CRITICAL DIRECTIVE:**  
> This file contains the permanent operating rules for all automated coding agents and human engineers working in the **RIVERRIDGE** repository. It must be read before undertaking any task.

---

## 1. Core Operating Principles

1. **Documentation is the Single Source of Truth**:
   Always consult the authoritative specifications in [`docs/`](file:///d:/Divya/docs/README.md) before writing or modifying code. Never invent unapproved business logic, commercial policies, or technical dependencies.
2. **Strict Phase Boundaries**:
   Operate exclusively within the explicitly authorized phase. Do not begin work on subsequent phases, install premature dependencies, or execute future database migrations without explicit user instruction.
3. **Never Trust the Client**:
   All state mutations, access controls, price calculations, inventory allocations, and business approvals must be enforced strictly server-side within the Express backend (`apps/api`). The client UI is purely a projection.
4. **Preserve Network and Interface Separation**:
   - The Storefront application (`apps/storefront`) on port 3000 must never expose worker routes, admin components, or worker session tokens.
   - The Worker Portal (`apps/worker-portal`) on port 3001 and Express API (`apps/api`) on port 5000 must remain strictly bound to the host loopback interface (`127.0.0.1`).
   - Customer sessions must never authorize internal worker endpoints under any circumstance.
5. **Data and Inventory Integrity**:
   - Stock allocations must never become negative (`available >= 0`).
   - Physical on-hand inventory is deducted exactly once upon physical dispatch, not upon order reservation or commitment.
   - Financial transactions and stock movements are immutable; corrections must be performed via compensating reversal records, never direct edits.
6. **No Real Money or External Communications**:
   All payment gateways (Card/UPI/COD), logistics carriers, SMS, and email services are simulated locally. No real credentials, personal information, or external webhooks may be introduced.
7. **Zero Gradients and AI Slop**:
   Frontend styling must strictly respect the approved design direction: 95% premium editorial and 5% restrained quirky for the storefront; 0% quirky, clean, dense enterprise UI for the worker portal. Strictly prohibit CSS gradients, glassmorphism, decorative pill boxes, or generic SaaS templates.

---

## 2. Pre-Task Execution Checklist

Before modifying any file, every agent must execute the following protocol:
- [ ] Read `PROJECT_STATUS.md` to confirm the currently active phase and blockers.
- [ ] Read the specific Phase specification in `docs/phases/PHASE_XX.md`.
- [ ] Review relevant domain requirements in `docs/` and verify traceability mappings.
- [ ] Inspect git status and existing directory structures without destructive changes.
- [ ] Confirm no foreign or unrelated user files are overwritten.

---

## 3. Post-Task Verification Checklist

Before reporting task completion:
- [ ] Run typechecks, linter, and domain unit/integration test suites.
- [ ] Confirm no regressions across previously completed phases.
- [ ] Ensure all new endpoints, entities, and UI routes map to stable requirement IDs (`FR-xxx`, `BR-xxx`, `TC-xxx`).
- [ ] Update `CHANGELOG.md` with factual additions, modifications, and fixes.
- [ ] Update `PROJECT_STATUS.md` with verified status.
- [ ] Generate the Phase Completion Report and await explicit user approval before proceeding.

---

## 4. Permanent Technology Version Governance Policy

To guarantee a modern, stable, and deterministic engineering foundation without uncontrolled dependency churn:

1. **Pre-Introduction Verification Protocol**:
   Before introducing any new package or dependency into any workspace, agents and engineers MUST:
   - Verify its latest stable release and verify it is not an alpha, beta, rc, or experimental build.
   - Verify active support status and security advisories (e.g. `pnpm audit`).
   - Verify peer dependency compatibility across Next.js 16, React 19, Prisma 7, Express 5, and TypeScript 5.8.
   - Verify necessity: Reject redundant or vanity libraries.
   - Verify licensing suitability (MIT, Apache 2.0, BSD; strictly prohibit copyleft GPL in commercial modules).
   - Record the selected version in `docs/02-architecture/TECHNOLOGY_STACK.md`.
   - Install and lock with exact semver in `package.json` and `pnpm-lock.yaml`.
   - Run full regression tests (`pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:e2e`).

2. **Stack Preservation Invariant**:
   Once foundation modernisation is approved, the verified technology stack must be strictly preserved across all remaining development phases (Phase 02 through Phase 19). Dependency upgrades are strictly forbidden unless:
   - A critical security vulnerability (CVE) mandates a patch.
   - A dependency reaches end-of-life (EOL) or becomes unsupported.
   - A required domain feature encounters an officially documented compatibility defect.
   - The project owner explicitly authorizes a major version migration in writing.
