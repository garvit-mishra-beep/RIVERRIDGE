# CODING_STANDARDS — TypeScript, React & Express Engineering Standards

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/13-development/CODING_STANDARDS.md`  
> **Requirement Traceability:** Section 10.1

---

## 1. Engineering Rules

- **TypeScript Strictness**: `strict: true`, `noImplicitAny: true`, `strictNullChecks: true`.
- **Server Components**: Keep components as Server Components by default; add `'use client'` only when interactive state or hooks are needed.
- **Service Invariant**: Business rules reside in domain services, never inside Express route controllers or React components.
