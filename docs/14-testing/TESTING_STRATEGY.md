# TESTING_STRATEGY — Quality Strategy, Test Pyramid & Verification

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/14-testing/TESTING_STRATEGY.md`  
> **Requirement Traceability:** DEC-021, Section 18

---

## 1. Test Pyramid Framework

```text
       ▲
      / \      E2E Tests (Playwright)
     /   \     - Multi-app user journeys, mobile/desktop viewports,
    /     \      network isolation, concurrent stock races.
   /───────\
  /         \    Integration Tests (Vitest + Real PostgreSQL)
 /           \   - Transaction boundaries, ACID locks, seed count audits,
/             \    RBAC route guards, idempotency key assertions.
/───────────────\
/                 \  Domain Unit Tests (Vitest)
/                   \ - Price math, BOM formulas, Zod schema validation,
/                     \  state transition guards, token generation.
───────────────────────
```
