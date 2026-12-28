# FILE_STRUCTURE — Complete Planned Repository Manifest

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/FILE_STRUCTURE.md`  
> **Requirement Traceability:** DEC-015, Section 10.3

---

## 1. Monorepo Root Directory Layout

```text
d:\Divya├── apps/
│   ├── storefront/                 # Next.js 16 Public Commerce Application (Port 3000, 0.0.0.0)
│   ├── worker-portal/              # Next.js 16 Private Operational Portal (Port 3001, 127.0.0.1)
│   └── api/                        # Express 5 + TypeScript Modular Monolith (Port 5000, 127.0.0.1)
│       ├── prisma/                 # schema.prisma (127 models), 12 migrations, seeds/
│       └── src/                    # Domain modules, security middleware, operational scripts
├── packages/
│   ├── design-system/              # Shared Tailwind v4 tokens, Radix primitives, editorial UI
│   ├── shared-types/               # TypeScript interfaces, DTOs, and domain entity types
│   ├── validation/                 # Zod 4 validation schemas for contracts and entities
│   ├── utilities/                  # Formatting, minor-unit (paise) currency math, date helpers
│   └── configuration/              # Env validation, cookie helpers, RFC1918 LAN origin helpers
├── storage/
│   ├── uploads/                    # Local runtime media assets & generated webp thumbnails
│   └── exports/                    # Local CSV & operational report outputs
├── docs/                           # Canonical specifications (01-18) & phase blueprints (phases/)
├── handover/                       # Customer, Worker & Owner manuals, deck, scripts, screenshots
├── scripts/                        # Native Windows PowerShell operational suite + zero-dep QR
│   ├── lib/                        # common.ps1 shared helpers + generate-qr.mjs
│   ├── setup.ps1                   # Clean-machine setup, migrations, secret bootstrap
│   ├── build.ps1                   # Production build orchestration (API + Storefront + Worker)
│   ├── start.ps1 / stop.ps1        # PID-tracked service lifecycle & LAN QR display
│   ├── status.ps1 / health-check.ps1 # Bindings, health & readiness inspection
│   ├── backup.ps1 / restore.ps1    # Compressed pg_dump + media ZIP + SHA-256 verification
│   └── reset-demo.ps1              # Guarded demo reset with automatic pre-reset backup
├── tests/                          # Unit, Security, Database, Integration, Performance & E2E suites
├── START_RIVERRIDGE.cmd            # One-click launch & browser/QR starter
├── STOP_RIVERRIDGE.cmd             # One-click graceful stop
├── RIVERRIDGE_STATUS.cmd           # Live health, bindings & LAN status check
├── BUILD_RIVERRIDGE.cmd            # Compiled production build launcher
├── BACKUP_RIVERRIDGE.cmd           # Database + media backup launcher
├── RESET_DEMO_DATA.cmd             # Guarded demonstration dataset reset
├── .env.example                    # Sanitized local configuration template (Port 5433)
├── .gitignore                      # Excludes runtime .env, logs/, backups/, build outputs
├── pnpm-workspace.yaml             # pnpm monorepo workspace configuration
├── package.json                    # Root monorepo script manifest
├── README.md                       # Repository overview and setup guide
├── AGENTS.md                       # Permanent operating instructions for coding agents
├── CHANGELOG.md                    # Project change history
└── PROJECT_STATUS.md               # Current phase status and verification results
```

---

## 2. Granular Module Manifest (`apps/api/src/modules/`)

Every domain in the Express backend follows a strict, standardized 7-file pattern:

```text
apps/api/src/modules/<module-name>/
├── <module>.routes.ts              # Express router definitions and middleware guards
├── <module>.controller.ts          # HTTP request parsing, status codes, and response mapping
├── <module>.service.ts             # Domain business logic, transaction orchestration
├── <module>.repository.ts          # Prisma queries, database operations, row-level locking
├── <module>.validation.ts          # Zod input schemas for query, params, and body
├── <module>.types.ts               # Domain-specific DTOs and internal type signatures
└── <module>.test.ts                # Vitest unit and integration test suite
```

### Enumerated Domain Modules:
1. `auth/` — Session management, login/logout, password hashing, and CSRF checks.
2. `customers/` — Customer profiles, address books, and preference settings.
3. `workers/` — Employee profiles, role assignments, and credential administration.
4. `catalog/` — Products, variants, SKUs, categories, collections, and size guides.
5. `pricing/` — MRP, retail prices, wholesale price tiers, and promotional coupons.
6. `cart/` — Guest cart persistence, server cart merge, and item quantity validation.
7. `checkout/` — Quote calculation, address validation, and stock reservation coordination.
8. `payment/` — Simulated payment execution (Card, UPI, COD) and transaction recording.
9. `orders/` — Order state machine, line items, customer order tracking, and cancellation.
10. `inventory/` — Finished goods stock, 3-pool allocation, transfers, and movement ledger.
11. `wholesale/` — B2B buyer profiles, bulk draft orders, and channel fulfillment.
12. `logistics/` — Pick/pack queues, label generation, carrier dispatch, and RTO handling.
13. `after-sales/` — Return requests, quarantine inspection, exchanges, and refund simulation.
14. `suppliers/` — Supplier master records, material offerings, and lead-time metrics.
15. `procurement/` — Material shortage analysis, purchase order drafting, and receiving.
16. `raw-materials/` — Fabric roll master, dye lots, roll lengths, and line issues.
17. `bom/` — Versioned Bill of Materials, component overrides, and substitute approvals.
18. `production-planning/` — Rule-based demand forecasting and production order release.
19. `mes/` — Multi-stage routing execution, work orders, WIP, and machine downtime.
20. `quality/` — 4-stage inspection engine, defect logging, rework, and grade release.
21. `finance/` — Simplified revenue, COGS, gross margins, and liability ledgers.
22. `analytics/` — Executive KPI aggregation, sales trends, and CSV data exports.
23. `audit/` — Structured audit logging for administrative and sensitive actions.
24. `notifications/` — Operational alert dispatch and customer tracking event feeds.
25. `admin/` — System settings, health monitoring, and protected demo database reset.

---

## 3. Storefront Application Manifest (`apps/storefront/`)

The Storefront application is built on Next.js 16 with the App Router, providing server-rendered pages with client-hydrated interactive islands:

```text
apps/storefront/
├── app/
│   ├── layout.tsx                   # Root HTML shell with font definitions and global CSS
│   ├── page.tsx                     # Live database-driven customer homepage
│   ├── not-found.tsx                # Custom 404 handler with brand recovery links
│   ├── error.tsx                    # Graceful runtime error boundary
│   ├── loading.tsx                  # Global route transition skeleton fallback
│   ├── api/proxy/[...path]/route.ts # Same-origin BFF proxy forwarding allowlisted public requests
│   ├── products/
│   │   ├── page.tsx                 # Full catalogue listing with multi-faceted filtering & sorting
│   │   └── [slug]/page.tsx          # Rich Product Detail Page (PDP) with variant selection
│   ├── category/
│   │   └── [slug]/page.tsx          # Category-filtered catalogue view (shirts, trousers, t-shirts)
│   ├── collections/
│   │   ├── page.tsx                 # Curated seasonal collections overview gallery
│   │   └── [slug]/page.tsx          # Individual collection detail page with member garments
│   ├── new-in/
│   │   └── page.tsx                 # Recent catalogue additions listing
│   ├── search/
│   │   └── page.tsx                 # Full-text catalogue search results page
│   ├── login/
│   │   └── page.tsx                 # Customer sign-in page with password visibility toggle
│   ├── register/
│   │   └── page.tsx                 # Customer registration with real-time complexity indicators
│   ├── account/
│   │   └── page.tsx                 # Customer account overview with active session details
│   └── (content)/                   # Informational brand and operational policy pages
│       ├── about/page.tsx           # Brand story and heritage
│       ├── factory/page.tsx         # Vertical manufacturing integration overview
│       ├── craftsmanship/page.tsx   # Garment engineering and tailoring standards
│       ├── size-guide/page.tsx      # Comprehensive garment measurement charts
│       ├── shipping/page.tsx        # Domestic shipping rates and transit timelines
│       ├── returns-policy/page.tsx  # 7-day return and exchange policy details
│       ├── privacy/page.tsx         # Customer data protection and privacy policy
│       ├── terms/page.tsx           # Terms of service and commercial conditions
│       ├── contact/page.tsx         # Customer concierge and support directory
│       └── faq/page.tsx             # Frequently asked questions accordion
├── components/
│   ├── StorefrontLayout.tsx         # Editorial page container with announcement bar
│   ├── StorefrontHeader.tsx         # Editorial navigation bar with mobile hamburger drawer
│   ├── StorefrontFooter.tsx         # Corporate footer with newsletter and directory links
│   ├── SearchOverlay.tsx            # Debounced search drawer with instant suggestions
│   ├── ProductCard.tsx              # Standardized 3:4 portrait product card with swatches
│   ├── ProductImageGallery.tsx      # Multi-angle image preview with thumbnail switching
│   ├── VariantSelector.tsx          # Real-time SKU option picker with 3-pool stock badges
│   ├── SizeGuideModal.tsx           # Dynamic size specification dialog with measurement tables
│   ├── ProductDetailView.tsx        # Client orchestrator for PDP interactions
│   ├── FilterPanel.tsx              # Responsive multi-faceted filter drawer/sidebar
│   ├── SortSelector.tsx             # Editorial dropdown for catalogue ordering
│   └── Pagination.tsx               # Accessible page navigation controls
└── lib/
    └── api.ts                       # Isomorphic API client (direct server-side / BFF client-side)
```

---

## 4. Express Catalogue Domain Module (`apps/api/src/modules/catalogue/`)

```text
apps/api/src/modules/catalogue/
├── catalogue.routes.ts              # Express router for 14 public catalogue endpoints
├── catalogue.controller.ts          # Request parsing, parameter validation, and HTTP responses
├── catalogue.service.ts             # 3-pool stock segregation and data projection logic
├── catalogue.repository.ts          # Optimized Prisma queries with relational joins
└── catalogue.types.ts               # Domain-specific DTOs and serialization contracts
```

---

## 5. Worker Portal Application Manifest (`apps/worker-portal/`)

```text
apps/worker-portal/
├── app/
│   ├── layout.tsx                   # Enterprise shell with responsive sidebar & measuring tape footer
│   ├── page.tsx                     # Protected executive operational overview dashboard
│   ├── login/
│   │   └── page.tsx                 # Clean enterprise worker login supporting employee code or email
│   ├── admin/
│   │   ├── workers/
│   │   │   └── page.tsx             # Worker directory with status management & modal creation
│   │   └── roles/
│   │       └── page.tsx             # Interactive Role & Permission Matrix editor
│   └── api/proxy/[...path]/
│       └── route.ts                 # Dedicated Worker BFF proxy enforcing loopback & cookie stripping
├── components/
│   ├── DashboardLayout.tsx          # Responsive navigation shell with mobile drawer & desktop sidebar
│   ├── WorkerHeader.tsx             # Header with identity badge, demo pill, and logout
│   └── StatCard.tsx                 # Enterprise KPI stat card with neutral trends
└── lib/
    └── api.ts                       # Isomorphic worker API client with error handling
```

---

## 6. Authentication & Identity Backend Modules (`apps/api/src/modules/`)

```text
apps/api/src/
├── lib/
│   ├── password.ts                  # Argon2id hashing, verification & complexity checks
│   ├── session.ts                   # PostgreSQL dual-audience session manager & HMAC signing
│   └── audit.ts                     # Immutable security audit logging with credential sanitization
├── middleware/
│   ├── auth.ts                      # requireCustomerAuth, requireWorkerAuth, requirePermission
│   ├── csrf.ts                      # Double-submit CSRF cookie & header validation
│   └── rate-limiter.ts              # In-memory sliding token-bucket rate limiter
└── modules/
    ├── auth/
    │   ├── auth.routes.ts           # Customer registration, login, logout, me, password
    │   ├── auth.controller.ts       # Request validation & cookie setting
    │   └── auth.service.ts          # Customer authentication & credential management
    └── workers/
        ├── workers.routes.ts        # Worker auth, worker CRUD, status, reset, roles & permissions
        ├── workers.controller.ts    # Worker & RBAC request parsing & responses
        └── workers.service.ts       # Worker management & role matrix assignment logic
```

---

## 7. Phase 05 Verification Test Manifest (`tests/`)

```text
tests/
├── integration/
│   ├── auth-customer.test.ts        # 9 tests: register, login, session validation, logout, passwords
│   └── auth-worker.test.ts          # 13 tests: login, RBAC permission enforcement, worker/role admin
├── security/
│   ├── auth-security.test.ts        # 16 tests: session isolation, tampering, rate limiting, CSRF
│   ├── loopback-ingress.test.ts     # 7 tests: 127.0.0.1 binding & foreign IP rejection
│   └── bff-proxy.test.ts            # 5 tests: Worker BFF proxy allowlists & cookie stripping
└── e2e/
    ├── auth-phase5.spec.ts          # 9 Playwright E2E scenarios across desktop & mobile viewports
    ├── worker-phase8.spec.ts        # 11 Playwright E2E dashboard scenarios
    └── catalogue-phase9.spec.ts     # 8 Playwright E2E catalogue & live storefront sync journeys
```

---

## 8. Phase 09 Catalogue Administration & Media Security Manifest

```text
apps/api/src/modules/catalogue-admin/
├── media-storage.service.ts              # Binary magic-byte inspection & Sharp WebP storage
├── catalogue-admin.helpers.ts            # RBAC checks, DTO mapping & 6-point publication readiness
├── catalogue-admin.products.service.ts   # Overview KPIs, CRUD, optimistic lock, duplicate, bulk & audit
├── catalogue-admin.variants.service.ts   # Selective SKU matrix, retail/wholesale price books & media CRUD
├── catalogue-admin.taxonomy.service.ts   # Categories (cycle check), attributes, size guides, collections, coupons
├── catalogue-admin.controller.ts         # Express controllers + Zod parsing
└── catalogue-admin.routes.ts             # Worker /api/v1/worker/catalogue + /api/v1/public/media/:mediaId

apps/worker-portal/
├── lib/catalogue-api.ts                  # CSRF-aware typed fetch wrapper & status badge styles
├── components/catalogue/
│   ├── CatalogueSubNav.tsx               # Shared workspace navigation strip across catalogue tabs
│   ├── ProductEditTab.tsx                # Optimistic concurrency metadata & SEO editor
│   ├── ProductVariantsTab.tsx            # Selective Colour x Size SKU matrix + dual price book controls
│   ├── ProductMediaTab.tsx               # Multipart image upload, preview, ordering & primary toggle
│   └── ProductLifecycleTab.tsx           # 6-point readiness checklist, transitions & audit trail
└── app/
    ├── products/page.tsx                 # Overview KPIs, multi-filter DataTable, bulk bar, duplicate modal
    ├── products/new/page.tsx             # Draft product authoring flow
    ├── products/[productId]/page.tsx     # Tabbed Product Workspace
    ├── categories/page.tsx               # Parent-child category hierarchy management
    ├── attributes/page.tsx               # Canonical colour swatches & size scales
    ├── size-guides/page.tsx              # Garment measurement matrix editor
    ├── collections/page.tsx              # Collection registry & publish toggles
    ├── collections/[collectionId]/page.tsx # Product lineup assignment & sorting
    ├── merchandising/page.tsx            # Live storefront homepage hero & campaign banner config
    └── coupons/page.tsx                  # Promotional coupon configuration preserving usageCount
```
