# BACKEND_ARCHITECTURE — Express.js Modular Monolith & Services

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/BACKEND_ARCHITECTURE.md`  
> **Requirement Traceability:** DEC-014, DEC-015, Section 10.2

---

## 1. Modular Monolith Pattern

The backend application (`apps/api`) is structured as an **Express.js Modular Monolith** written in strict TypeScript. It consolidates all commercial, inventory, and manufacturing logic into a single cohesive runtime, enforcing domain boundaries through strict directory conventions and explicit TypeScript interfaces.

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   HTTP REQUEST                                         │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 MIDDLEWARE PIPELINE                                    │
│  1. Helmet (Security Headers)              4. Cookie Parser (Session Namespaces)       │
│  2. CORS (Loopback & LAN allowlists)       5. CSRF Protection (Double-Submit Token)     │
│  3. Rate Limiter (Token Bucket per IP)     6. Request Correlation Logger (Pino)        │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 ROUTER & GUARDS                                        │
│  - Public Routes: `/api/v1/public/*` (Unauthenticated catalog & content)              │
│  - Customer Routes: `/api/v1/customer/*` (Requires authenticated customer session)     │
│  - Worker Routes: `/api/v1/worker/*` (Requires authenticated worker + RBAC permission) │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              CONTROLLER LAYER (HTTP Adapter)                           │
│  - Validates request body, query, and params against Zod schemas.                      │
│  - Maps HTTP primitives to typed domain method arguments.                              │
│  - Serializes domain outputs into standardized JSON response envelopes.                │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              DOMAIN SERVICE LAYER (Core Logic)                         │
│  - Executes business invariants, state transitions, and calculations.                  │
│  - Orchestrates multi-entity workflows within Prisma ACID transactions.                │
│  - Emits domain events to the internal event bus.                                      │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                            REPOSITORY LAYER (Data Access)                              │
│  - Encapsulates Prisma Client queries and relational joins.                            │
│  - Executes pessimistic row-level locking (`SELECT ... FOR UPDATE`).                   │
│  - Isolates direct database calls from business logic.                                 │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                                            ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                POSTGRESQL 16 DATABASE                                  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Standardized Module Structure

Each domain module implements four cohesive layers:
1. **Route (`*.routes.ts`)**: Defines path signatures, binds authentication middleware, and attaches permission guards.
2. **Controller (`*.controller.ts`)**: Validates incoming payload using Zod, calls the domain service, and returns `ApiResponse<T>`.
3. **Service (`*.service.ts`)**: Encapsulates business rules. Does not interact with HTTP objects (`req`, `res`).
4. **Repository (`*.repository.ts`)**: Executes Prisma queries and raw SQL locks.
