# DEPENDENCY_MAP — Monorepo Packages & Forbidden Boundaries

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/DEPENDENCY_MAP.md`  
> **Requirement Traceability:** DEC-002, DEC-015

---

## 1. Monorepo Package Dependency Graph

```mermaid
graph TD
  StorefrontApp[apps/storefront] --> DesignSysPkg[packages/design-system]
  StorefrontApp --> SharedTypesPkg[packages/shared-types]
  StorefrontApp --> ValidationPkg[packages/validation]
  StorefrontApp --> UtilsPkg[packages/utilities]

  WorkerApp[apps/worker-portal] --> DesignSysPkg
  WorkerApp --> SharedTypesPkg
  WorkerApp --> ValidationPkg
  WorkerApp --> UtilsPkg

  ApiBackend[apps/api] --> SharedTypesPkg
  ApiBackend --> ValidationPkg
  ApiBackend --> UtilsPkg
  ApiBackend --> ConfigPkg[packages/configuration]

  DesignSysPkg --> SharedTypesPkg
  ValidationPkg --> SharedTypesPkg
  UtilsPkg --> SharedTypesPkg
```

---

## 2. Forbidden Dependency Boundaries

To preserve strict interface separation and prevent credential leakage:
1. **Storefront CANNOT Depend on Worker Portal**: `apps/storefront` must never import components, hooks, or assets from `apps/worker-portal`.
2. **Frontend Applications CANNOT Depend on Backend API Internals**: Neither `storefront` nor `worker-portal` may import files directly from `apps/api/src`. All communication must travel over HTTP JSON contracts.
3. **Frontend Applications CANNOT Import Prisma Client**: The Prisma Client (`@prisma/client`) and database connection strings are strictly confined to `apps/api`.
4. **No Server Secrets in Shared Packages**: `packages/` must contain purely isomorphic TypeScript code, types, and presentation tokens. No environment variables, secret keys, or database credentials may exist in shared packages.
