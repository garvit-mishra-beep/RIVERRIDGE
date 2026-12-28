# CONTRIBUTING — RIVERRIDGE Engineering Guidelines

This document outlines the development workflow, branching strategy, code standards, and verification procedures for the **RIVERRIDGE** platform.

---

## 1. Branching & Commit Conventions

- **Main Branch**: `main` contains stable, phase-gated code.
- **Phase Branches**: Feature branches follow the pattern `phase/XX-name` (e.g., `phase/01-workspace-setup`).
- **Commit Messages**: Follow Conventional Commits format:
  ```text
  feat(inventory): implement atomic stock reservation service
  fix(auth): enforce loopback binding on worker login route
  docs(api): update checkout quote response schema
  test(mfg): add quantity conservation assertions for cutting stage
  ```

---

## 2. Code Quality & Standards

- **TypeScript**: Strict mode enabled (`noImplicitAny`, `strictNullChecks`). No use of `any` without architectural justification.
- **Formatting & Linting**: Prettier and ESLint rules are enforced across all workspaces.
- **Error Handling**: Use domain-specific error classes extending `AppError`. Never swallow caught exceptions or leak raw stack traces to client responses.
- **Money Handling**: Represent all currency values in integer minor units (paise) or precise `Decimal` types. Floating-point arithmetic for authoritative financial calculations is strictly forbidden.
- **Database Access**: All database queries must run through Prisma service repositories with strict row-level locking (`SELECT ... FOR UPDATE`) where concurrency invariants apply.

---

## 3. Review & Acceptance Process

1. Every pull request must map to a specific phase deliverable and list associated requirement IDs (`FR-xxx`, `BR-xxx`).
2. All unit and integration test suites must pass.
3. The Phase Completion Report must be submitted and approved before merging into `main`.
