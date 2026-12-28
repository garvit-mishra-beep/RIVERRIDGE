# RIVERRIDGE — Technical Handover Guide

**Release Identifier:** `v1.0.0-demo`  
**Verified Stack:** Node.js `v26.13.1`, pnpm `12.23.0`, TypeScript `~6.0.3`, Next.js `16.4.6` (App Router), React `19.3.1`, Express `5.3.0`, Prisma `7.10.1`, PostgreSQL `19`, Tailwind CSS `v4`, Zod `4.6.7`, Argon2id `^0.45.2`.

---

## 1. Architecture Summary

- **Modular Monolith Backend (`apps/api`):**
  - Strictly binds to `127.0.0.1:5000`.
  - Exposes `372` unique verified Express routes (`167` GET, `205` mutations) across 13 domain modules (`auth`, `workers`, `catalogue`, `catalogue-admin`, `cart`, `checkout`, `payment`, `order`, `customer/*`, `dashboard`, `inventory`, `fulfilment`, `wholesale`, `after-sales`, `suppliers`, `raw-materials`, `procurement`, `engineering`, `planning`, `mes`, `finance`, `audit`).
  - Database schema (`apps/api/prisma/schema.prisma`): `127` canonical Prisma models mapped 1:1 to `127` PostgreSQL tables (+1 `_prisma_migrations` = `128`), `46` native enums, `78` SQL CHECK constraints, `338` indexes, `12` applied migrations.
- **Storefront Next.js (`apps/storefront`, Port `3000`, `0.0.0.0`):**
  - `41` Next.js routes. Server-side BFF (`app/api/proxy/[...path]/route.ts`) enforces strict deny-by-default path allowlist (`customer` + `public` only; explicitly blocks `/worker` & `/admin` with `403 ERR_FORBIDDEN_INGRESS`), enforces origin validation (`validateStorefrontOrigin`), strips `; Secure` only when `COOKIE_SECURE=false` while preserving `HttpOnly` & `SameSite=Lax`.
- **Worker Portal Next.js (`apps/worker-portal`, Port `3001`, `127.0.0.1`):**
  - `42` Next.js routes. Server-side BFF enforces loopback-only origin checks (`validateWorkerOrigin`), blocks `/customer` ingress, and enforces server-side RBAC (`requirePermission`).
- **Shared Packages (`packages/`):**
  - `@riverridge/configuration`, `@riverridge/design-system`, `@riverridge/shared-types`, `@riverridge/utilities`, `@riverridge/validation`.

---

## 2. Security & Integrity Controls

1. **Dual-Audience Identity Separation:** Customers (`customers` table, `rr_cus_sid`) and Workers (`workers` table, `rr_wrk_sid`) use separate secrets (`CUSTOMER_SESSION_SECRET`, `WORKER_SESSION_SECRET`) and HMAC audience-bound CSRF tokens.
2. **Argon2id & Rate Limiting:** Memory-hard Argon2id (`64 MiB`, `t=3`, `p=4`) + per-route `authRateLimiter` (`10 req/min` in auth contexts).
3. **Minor-Unit Money & Row-Level Stock Locks:** All INR values stored in integer paise (`bigint`/`int`), stock mutations guarded with PostgreSQL `SELECT ... FOR UPDATE`, physical `saleableOnHand` deducted once on dispatch, and financial journals strictly immutable (reversals only).
4. **CORS & CSRF LAN Hardening (Phase 19):** Shared helpers in `packages/configuration/src/index.ts` permit private RFC1918 IPv4 HTTP origins strictly on Storefront port `3000` while restricting Worker Portal (`3001`) and Admin (`5000`) exclusively to loopback.

---

## 3. Essential Verification Commands

```powershell
pnpm typecheck      # Monorepo TypeScript check (0 errors)
pnpm lint           # ESLint across apps, packages, tests (0 errors/warnings)
pnpm build          # Full API + Storefront + Worker compilation
pnpm db:audit       # Comprehensive schema, dataset & ledger reconciliation audit
pnpm test           # Full Vitest suites (unit, security, database, integration)
pnpm test:e2e       # Playwright Desktop Chrome + Mobile Chrome suite
```
