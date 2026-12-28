# REGRESSION_TESTING — Automated Test Suites & CI/CD Verification

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/14-testing/REGRESSION_TESTING.md`  
> **Requirement Traceability:** Section 18

---

## 1. Regression Execution Protocol

Before any development phase completion report is signed off:
```powershell
pnpm run lint
pnpm run typecheck
pnpm run test:unit
pnpm run test:integration
```
All suites must pass with zero errors.
