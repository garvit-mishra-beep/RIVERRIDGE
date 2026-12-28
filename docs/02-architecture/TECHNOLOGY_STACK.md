# TECHNOLOGY_STACK — Canonical Technology Stack & Dependency Governance

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/TECHNOLOGY_STACK.md`  
> **Requirement Traceability:** DEC-014, DEC-015, DEC-020

---

## 1. Locked Technology Choices & Compatibility Governance

All dependencies are governed by active LTS support, mutual peer dependency compatibility, and security patch verification. Version ranges specified below are evaluated and pinned during Phase 01:

| Layer | Selected Technology | Exact Version Range | Rationale & Tradeoffs |
|---|---|---|---|
| **Language Runtime** | Node.js (Active LTS) | `v26.13.1` (`>= 26.1.0`) | Enterprise JavaScript runtime with native fetch and stable crypto support. Active LTS v26.13.1 installed. |
| **Package Manager** | pnpm | `12.23.0` (`>= 12.23.0`) | Fast, disk-efficient workspace management with strict symlink boundaries. Upgraded to latest 12.x stable. |
| **Frontend Framework** | Next.js (App Router) | `16.4.6` (Active LTS) | Server Components, streaming SSR, built-in async route handlers for BFF proxies, Turbopack. Upgraded in Pre-Phase 02 modernisation. |
| **Frontend Core** | React & React DOM | `19.3.1` | Latest stable React release aligned with Next.js 16 peer dependencies. |
| **Backend Framework** | Express.js | `5.3.0` (Stable Major) | Modernized Express 5 runtime with Helmet 8.3 and Pino 10.4. |
| **Language** | TypeScript | `~6.0.3` | Strict end-to-end type safety across shared packages and API contracts. Validated against `@typescript-eslint` peer bounds. |
| **Database** | PostgreSQL | `19.x` (Native Windows Service) | Canonical relational state on host loopback target `127.0.0.1:5433` (`riverridge_dev` / `riverridge_test`). |
| **ORM / Query Builder**| Prisma & @prisma/adapter-pg | `7.10.1` / `^8.23.1` | Modernized Prisma 7 with driver adapter pattern and decoupled `prisma.config.ts`. |
| **Styling Engine** | Tailwind CSS | `^4.3.5` (v4 Stable) | Utility-first CSS with CSS-first `@theme` configuration, `@tailwindcss/postcss`, zero runtime overhead, and 0% gradients. |
| **UI Primitives** | Radix UI | Latest stable | Unstyled, fully accessible primitives (dialogs, dropdowns, tabs, popovers). |
| **Icons** | Lucide React | `^1.80.0` | Clean, consistent, functional outline icon set. Upgraded to latest 1.x stable. |
| **Client State** | Zustand | `^4.5.4` | Lightweight, unopinionated client store for UI toggles and local cart state. |
| **Server State** | TanStack Query | `^5.40.0` | Declarative async data fetching, caching, query invalidation, and refetching. |
| **Form Management** | React Hook Form | `^7.52.0` | Performant, uncontrolled form validation with minimal re-renders. |
| **Validation** | Zod | `^4.6.7` (v4 Patched) | Universal runtime schema validation shared between client and backend. Upgraded to Zod 4.6.7, resolving GHSA-mrhx-c7xc-m3w5. |
| **Password Hashing** | Argon2id (`argon2`) | `^0.45.2` | Memory-hard Argon2id (`memoryCost: 65536`, `timeCost: 3`, `parallelism: 4`) defense against GPU cracking. |
| **Data Visualization** | Recharts | `^2.12.7` | Declarative React charting library for flat, accessible data representations. |
| **Security Headers** | Helmet | `^8.3.0` | Automated HTTP response header hardening (CSP, HSTS, X-Frame-Options). Express 5 compatible. |
| **Logging** | Pino & Pino Pretty | `^10.4.0` / `^13.2.0` | Blazing-fast JSON structured logger with automatic PII redaction. |
| **Media Processing** | Sharp & Multer | `0.35.6` / `2.5.0` | Verified local image decoding, dimension enforcement, EXIF stripping, and multipart upload parsing (Apache-2.0 / MIT). |
| **Unit Testing** | Vitest | `^5.1.2` | Vite-native unit, security, database, and integration test runner with parallel workspace support. |
| **E2E Testing** | Playwright | `^1.65.1` | Cross-browser desktop & mobile Playwright automation across Storefront and Worker Portal. |

---

## 2. Forbidden Technologies & Anti-Dependencies

To maintain system simplicity, local deployment reliability, and performance, the following libraries and architectures are **strictly prohibited**:

- **No Microservices or Message Brokers**: No Kafka, RabbitMQ, or NATS. All inter-module communication is direct TypeScript function invocation within the Express monolith.
- **No Redis Dependency**: Sessions and rate limits are managed in PostgreSQL and memory to guarantee zero external service dependencies during local demos.
- **No Heavy Enterprise Frameworks**: No NestJS, Spring Boot, or Ruby on Rails.
- **No GraphQL**: The system standardizes 100% on RESTful JSON APIs with OpenAPI documentation.
- **No Cloud Services**: No AWS S3, Google Firebase, Cloudflare Workers, or Stripe SDKs.

---

## 3. Permanent Technology Version Governance Policy

Before introducing any new dependency during development phases:
1. **Verify Latest Stable**: Confirm latest generally available release. Reject alpha, beta, rc, nightly, and experimental packages.
2. **Verify Security & Support**: Run `pnpm audit` to verify zero known vulnerabilities.
3. **Verify Peer Compatibility**: Ensure compatibility with Next.js 16, React 19, Express 5, Prisma 7, and TypeScript 5.8.
4. **Verify Necessity & Licensing**: Ensure the package is strictly necessary and uses an approved permissive license (MIT, Apache-2.0, BSD).
5. **Pin & Lock**: Record exact version in `TECHNOLOGY_STACK.md` and lock in `pnpm-lock.yaml`.
6. **Regression Testing**: Execute `pnpm typecheck`, `pnpm build`, `pnpm test`, and `pnpm test:e2e`.

Once modernized, this foundation stack must be preserved without churn unless mandated by a critical CVE or approved in writing by the project owner.
