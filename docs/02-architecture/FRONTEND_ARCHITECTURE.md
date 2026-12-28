# FRONTEND_ARCHITECTURE — Next.js 14 App Router, Layouts & State

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/FRONTEND_ARCHITECTURE.md`  
> **Requirement Traceability:** DEC-002, DEC-011, DEC-012, DEC-015

---

## 1. Dual-Application Architecture

The platform provides two completely separate Next.js 14 applications:
1. `apps/storefront` (Port 3000): Customer-facing D2C digital flagship store.
2. `apps/worker-portal` (Port 3001): High-density operational ERP and MES workspace.

### Core Architectural Decisions:
- **Zero Shared Bundles**: The Storefront application never imports, bundles, or compiles worker components, admin routes, or internal API clients.
- **Server vs Client Component Boundary**:
  - *Server Components (RSC)*: Data fetching, static page layouts, SEO metadata, and initial HTML rendering.
  - *Client Components (`'use client'`)*: Interactive filters, variant selection, shopping bag drawers, checkout forms, and real-time dashboard charts.
- **Backend-For-Frontend (BFF) Pattern**:
  Both Next.js apps implement route handlers (`/api/*`) that act as server-side proxies to the Express backend. This protects internal network tokens, manages HttpOnly cookies, and prevents direct client-side calls to the backend API.

---

## 2. Storefront App Route Structure (`apps/storefront/src/app/`)

```text
apps/storefront/src/app/
├── layout.tsx                      # Root HTML layout with font declarations and token providers
├── page.tsx                        # Editorial Homepage (Hero, Categories, Featured, Factory Story)
├── (catalog)/
│   ├── category/[slug]/page.tsx    # Category listing with faceted filters and sorting
│   ├── collections/[slug]/page.tsx # Curated seasonal collection showcase
│   ├── product/[slug]/page.tsx     # Rich Product Detail Page (PDP) with variant selector
│   └── search/page.tsx             # Live debounced search results with facet counts
├── (commerce)/
│   ├── bag/page.tsx                # Shopping bag management and quantity editing
│   ├── checkout/page.tsx           # Multi-step checkout (Address, Shipping, Payment)
│   └── order-confirmation/page.tsx # Order confirmation with unique business reference
├── (account)/
│   ├── login/page.tsx              # Customer login with return-to-checkout redirect
│   ├── register/page.tsx           # Customer registration form
│   ├── account/
│   │   ├── page.tsx                # Account dashboard overview
│   │   ├── orders/page.tsx         # Order history list
│   │   ├── orders/[id]/page.tsx    # Order details, tracking timeline, invoice download
│   │   ├── returns/page.tsx        # Self-service return & exchange request form
│   │   └── addresses/page.tsx      # Saved delivery address book
├── (content)/
│   ├── about-us/page.tsx           # Brand story and in-house manufacturing ethos
│   ├── our-factory/page.tsx        # Factory tour, cutting, stitching, and finishing
│   ├── our-craftsmanship/page.tsx  # Fabric sourcing, tailoring standards, and longevity
│   ├── size-guide/page.tsx         # Detailed measurement tables for all categories
│   ├── shipping-policy/page.tsx    # Demonstration shipping rules and estimates
│   ├── return-policy/page.tsx      # 7-day return guidelines and QC terms
│   └── contact-us/page.tsx         # In-memory customer support inquiry form
└── not-found.tsx                   # Branded 404 page with recovery navigation
```

---

## 3. Worker Portal Route Structure (`apps/worker-portal/src/app/`)

```text
apps/worker-portal/src/app/
├── layout.tsx                      # Root workspace shell with dark sidebar and top header
├── page.tsx                        # Executive Overview Dashboard (KPIs, Charts, Orders)
├── login/page.tsx                  # Private loopback-only worker authentication
├── (operations)/
│   ├── orders/
│   │   ├── page.tsx                # Retail orders queue with status filtering
│   │   └── [id]/page.tsx           # Order fulfillment, pick/pack, and dispatch actions
│   ├── products/
│   │   ├── page.tsx                # Product catalog management list
│   │   └── [id]/page.tsx           # Product editor, variant pricing, and media upload
│   ├── inventory/
│   │   ├── page.tsx                # 3-pool stock balances and warehouse locations
│   │   ├── transfers/page.tsx      # Inter-pool and inter-warehouse stock transfers
│   │   └── audit/page.tsx          # Physical inventory counts and reconciliation
│   ├── manufacturing/
│   │   ├── plans/page.tsx          # Production orders and demand recommendations
│   │   ├── batches/page.tsx        # Active MES batches and stage progress
│   │   └── machines/page.tsx       # Machine maintenance logs and breakdown events
│   ├── procurement/
│   │   ├── suppliers/page.tsx      # Supplier directory and performance ratings
│   │   └── purchase-orders/page.tsx# PO approvals and incoming delivery receipt
│   ├── raw-materials/
│   │   ├── catalog/page.tsx        # Fabric, trims, and accessories master
│   │   └── rolls/page.tsx          # Fabric roll inspection and dye lot tracking
│   ├── product-engineering/
│   │   └── bom/page.tsx            # Versioned Bill of Materials editor
│   ├── quality/
│   │   ├── inspections/page.tsx    # 4-stage quality inspection logs
│   │   └── defects/page.tsx        # Defect categorization and rework tracking
│   ├── wholesale/
│   │   ├── buyers/page.tsx         # B2B buyer accounts and pricing tiers
│   │   └── orders/page.tsx         # Wholesale bulk order entry and allocation
│   ├── customers/page.tsx          # Customer directory and order history
│   ├── finance/page.tsx            # Simplified revenue, COGS, and gross margin reports
│   ├── analytics/page.tsx          # Sales velocity, defect trends, and CSV exports
│   └── administration/
│       ├── workers/page.tsx        # Worker account creation and role assignment
│       ├── roles/page.tsx          # RBAC permissions matrix editor
│       ├── audit/page.tsx          # Structured system audit log viewer
│       └── settings/page.tsx       # Demo database reset and system preferences
```
