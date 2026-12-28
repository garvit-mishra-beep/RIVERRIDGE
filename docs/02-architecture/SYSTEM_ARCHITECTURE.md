# SYSTEM_ARCHITECTURE — Comprehensive System Topology, Boundaries & BFF Proxy

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/SYSTEM_ARCHITECTURE.md`  
> **Requirement Traceability:** DEC-002, DEC-014, DEC-015, DEC-020, SEC-001

---

## 1. Architectural Style & Core Pattern

The **RIVERRIDGE** platform adopts a **Modular Monolith** backend architecture coupled with **two physically isolated Next.js frontend applications**. 

To resolve local mobile-to-backend network access while preserving strict security boundaries, the architecture incorporates a **Same-Origin Server-Side Backend-For-Frontend (BFF) Proxy** inside the Storefront Next.js application.

```text
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                    LOCAL NETWORK TOPOLOGY MAP                                    │
│                                                                                                  │
│   [ Trusted Local LAN / Wi-Fi (e.g. 192.168.1.0/24) ]                                            │
│                 │                                                                                │
│                 ▼                                                                                │
│    ┌───────────────────────────┐                                                                 │
│    │  Brand Owner Smartphone   │ (Mobile Browser on LAN)                                         │
│    └────────────┬──────────────┘                                                                 │
│                 │                                                                                │
│                 │ http://192.168.1.45:3000 (Storefront Origin)                                   │
│                 ▼                                                                                │
│  ═══════════════╪═════════════════════════════════════════════════════════════════════════════  │
│                 │ [ Host Workstation Boundary: Windows 11 Laptop (192.168.1.45) ]               │
│                 ▼                                                                                │
│    ┌───────────────────────────────────────────┐       ┌─────────────────────────────────────┐   │
│    │       STOREFRONT NEXT.JS APP              │       │       WORKER PORTAL NEXT.JS         │   │
│    │       (Port 3000, Binds 0.0.0.0)          │       │       (Port 3001, Binds 127.0.0.1)  │   │
│    │                                           │       │                                     │   │
│    │  ┌─────────────────────────────────────┐  │       │  ┌───────────────────────────────┐  │   │
│    │  │ Restricted Server-Side BFF Proxy    │  │       │  │ Private Loopback BFF Proxy    │  │   │
│    │  │ Route: /api/proxy/[...path]         │  │       │  │ Route: /api/proxy/[...path]   │  │   │
│    │  │ - Strict Allowlist: Public/Customer │  │       │  │ - Strict Allowlist: Worker    │  │   │
│    │  │ - FORBIDDEN: /worker/*, /admin/*    │  │       │  │ - Loopback Origin Verified    │  │   │
│    │  │ - Payload Limit: 1MB (5MB Photos)   │  │       │  │ - Session: rr_wrk_sid         │  │   │
│    │  │ - Session Cookie: rr_cus_sid        │  │       │  └───────────────┬───────────────┘  │   │
│    │  └──────────────────┬──────────────────┘  │       └──────────────────┼──────────────────┘   │
│    └─────────────────────┼─────────────────────┘                          │                      │
│                          │                                                │                      │
│                          │ http://127.0.0.1:5000/api/v1/public/*          │                      │
│                          │ http://127.0.0.1:5000/api/v1/customer/*        │                      │
│                          │                                                │ http://127.0.0.1:5000│
│                          │                                                │        /api/v1/      │
│                          ▼                                                │        worker/*      │
│    ┌──────────────────────────────────────────────────────────────────────┴──────────────────┐   │
│    │                         CENTRAL EXPRESS.JS MONOLITH BACKEND                             │   │
│    │                         (Port 5000, Bound Strictly to 127.0.0.1)                        │   │
│    │                                                                                         │   │
│    │  [ Middleware Pipeline ]                                                                │   │
│    │  1. Ingress Host & IP Guard: Enforces 127.0.0.1 for worker endpoints.                   │   │
│    │  2. Session Isolation Engine: Validates session audience (CUSTOMER vs WORKER).          │   │
│    │  3. Cryptographic Signature Verifier: Separate customer and worker session secrets.     │   │
│    │  4. Helmet & CORS Headers: Strict origin checking.                                      │   │
│    │  5. CSRF Protection: Double-submit encrypted tokens.                                    │   │
│    │  6. Rate Limiter: In-memory token bucket per client IP.                                 │   │
│    │  7. Domain Modules: Catalog, Cart, Checkout, Inventory, MES, QC, Procurement, Finance   │   │
│    └─────────────────────────────────────────────┬───────────────────────────────────────────┘   │
│                                                  │ Prisma ORM Client                             │
│                                                  ▼                                               │
│    ┌─────────────────────────────────────────────────────────────────────────────────────────┐   │
│    │                                 POSTGRESQL 16 DATABASE                                  │   │
│    │                                 (Port 5432, Bound Strictly to 127.0.0.1)                │   │
│    │  - 45 Relational Tables with Full Referential Integrity Constraints                     │   │
│    │  - Pessimistic Row Locking (`SELECT ... FOR UPDATE`)                                    │   │
│    │  - Immutable Double-Entry Stock & Financial Movement Ledgers                            │   │
│    │  - Deterministic 24-Month Seed Baseline & Protected Owner Reset                         │   │
│    └─────────────────────────────────────────────────────────────────────────────────────────┘   │
│                                                                                                  │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Storefront Server-Side BFF Proxy Specification

Because the Central Express API (port 5000) is bound exclusively to loopback (`127.0.0.1`), a mobile browser running on the local Wi-Fi cannot directly contact port 5000. Attempting to call `http://127.0.0.1:5000` from a phone would fail because `127.0.0.1` refers to the mobile phone itself.

The Storefront application on port 3000 bridges this safely using a **Restricted Server-Side BFF Proxy**:

### 2.1 Explicit BFF Proxy Allowlist & Ingress Registry

The Storefront BFF proxy enforces a strict **Deny-by-Default** routing policy. Rather than permissive wildcard matching, the proxy matches incoming requests against an explicit, immutable registry of approved HTTP methods and canonical route patterns. Any request not matching an exact entry in this registry is rejected with `404 Not Found` or `403 Forbidden` and never forwarded to the internal Express API.

#### Permitted Public Routes (`/api/v1/public/*`)
| Method | Canonical Route Pattern | Description |
|---|---|---|
| `GET` | `/api/v1/public/health` | Health check probe (liveness/readiness). |
| `GET` | `/api/v1/public/catalog/products` | Paginated, filterable product listing. |
| `GET` | `/api/v1/public/catalog/products/:slug` | Product detail view with published variants. |
| `GET` | `/api/v1/public/catalog/categories` | Product categories and subcategories. |
| `GET` | `/api/v1/public/catalog/collections` | Curated editorial collections. |
| `GET` | `/api/v1/public/catalog/search` | Search suggestions and queries. |
| `GET` | `/api/v1/public/content/size-guides` | Garment measurement charts and guides. |
| `GET` | `/api/v1/public/content/policies` | Store commercial policies and terms. |
| `GET` | `/api/v1/public/reviews/product/:productId` | Approved customer product reviews. |

#### Permitted Customer Routes (`/api/v1/customer/*`)
| Method | Canonical Route Pattern | Description |
|---|---|---|
| `POST` | `/api/v1/customer/auth/register` | Customer account registration. |
| `POST` | `/api/v1/customer/auth/login` | Customer login; issues `rr_cus_sid`. |
| `POST` | `/api/v1/customer/auth/logout` | Session revocation; clears `rr_cus_sid`. |
| `GET` | `/api/v1/customer/auth/me` | Fetch active authenticated customer profile. |
| `GET` | `/api/v1/customer/profile` | Read detailed customer profile and preferences. |
| `PATCH` | `/api/v1/customer/profile` | Update profile information. |
| `GET` | `/api/v1/customer/addresses` | List saved shipping addresses. |
| `POST` | `/api/v1/customer/addresses` | Create a new delivery address. |
| `PATCH` | `/api/v1/customer/addresses/:id` | Update an existing delivery address. |
| `DELETE` | `/api/v1/customer/addresses/:id` | Remove a saved delivery address. |
| `PATCH` | `/api/v1/customer/addresses/:id/default` | Set an address as primary default. |
| `GET` | `/api/v1/customer/wishlist` | Retrieve customer wishlist items. |
| `POST` | `/api/v1/customer/wishlist/items` | Add variant SKU to customer wishlist. |
| `DELETE` | `/api/v1/customer/wishlist/items/:variantId` | Remove variant from wishlist. |
| `POST` | `/api/v1/customer/reviews` | Submit product review with star rating and text. |
| `GET` | `/api/v1/customer/reviews/me` | List reviews submitted by current customer. |
| `GET` | `/api/v1/customer/cart` | Retrieve current persistent shopping bag. |
| `POST` | `/api/v1/customer/cart/items` | Add SKU variant to bag. |
| `PATCH` | `/api/v1/customer/cart/items/:id` | Update item quantity in shopping bag. |
| `DELETE` | `/api/v1/customer/cart/items/:id` | Remove item from shopping bag. |
| `POST` | `/api/v1/customer/cart/merge` | Merge guest bag into customer shopping bag. |
| `DELETE` | `/api/v1/customer/cart` | Clear all items from shopping bag. |
| `POST` | `/api/v1/customer/checkout/quote` | Calculate delivery fees, taxes, coupon discount. |
| `POST` | `/api/v1/customer/checkout/submit` | Reserve stock and create order (prepaid or COD). |
| `POST` | `/api/v1/customer/payment/simulate` | Execute simulated payment gateway callback. |
| `GET` | `/api/v1/customer/orders` | List customer order history. |
| `GET` | `/api/v1/customer/orders/:id` | Detailed order summary and shipment tracking. |
| `POST` | `/api/v1/customer/orders/:id/cancel` | Pre-dispatch customer order cancellation. |
| `POST` | `/api/v1/customer/orders/:id/returns` | Submit return/exchange request for line items. |
| `GET` | `/api/v1/customer/returns/:returnId` | Check status of return/exchange request. |

#### Strictly Prohibited & Blocked Routes
- `ALL /api/v1/worker/*` — Returns immediate `403 Forbidden`. The proxy intercepts these before network transmission.
- `ALL /api/v1/admin/*` — Returns immediate `403 Forbidden`.
- Any path containing `..`, `%2e%2e`, `%2f`, `%5c`, or null bytes — Rejected with `400 Bad Request` prior to routing.
- Arbitrary external URL forwarding — Prohibited; proxy destination is strictly hardcoded to `http://127.0.0.1:5000`.

### 2.2 Security & Sanitation Safeguards
1. **Payload Size Restrictions**:
   - Standard JSON payloads: Maximum **1 MB**.
   - Photo upload payloads (return defect evidence): Maximum **5 MB**.
   - Payloads exceeding limits are rejected by the proxy with `413 Payload Too Large`.
2. **Credential & Secret Stripping**:
   - The proxy strips all internal environment tokens before forwarding requests.
   - Internal stack traces from Express are intercepted and replaced with standardized `ApiErrorResponse` envelopes.
3. **Cookie Forwarding & Scoping**:
   - Forwards `rr_cus_sid` session cookie to Express.
   - When Express sets or clears `rr_cus_sid`, the proxy re-writes the cookie header to ensure it binds to the Storefront origin (`http://<LAN-IP>:3000`), with `HttpOnly; SameSite=Lax; Path=/`.
   - Worker cookies (`rr_wrk_sid`) are stripped and never forwarded by the storefront proxy.

---

## 3. End-to-End Request Flows

### 3.1 Mobile Customer Storefront Journey (Over Trusted LAN)
```text
[Mobile Phone Browser] 
       │ (1) HTTP POST http://192.168.1.45:3000/api/checkout/submit
       ▼
[Storefront Next.js BFF Proxy (Port 3000)]
       │ (2) Validates path against Allowlist (Permitted: /api/v1/customer/checkout/submit)
       │ (3) Checks payload size (< 1MB) and parses JSON
       │ (4) Forwards cookie: rr_cus_sid
       ▼
[Central Express API (127.0.0.1:5000)]
       │ (5) Ingress Guard: Confirms target is customer namespace
       │ (6) Session Verifier: Verifies session audience === 'CUSTOMER'
       │ (7) Domain Logic: Executes atomic row lock & commits order
       ▼
[PostgreSQL 16 (127.0.0.1:5432)]
       │ (8) Executes ACID transaction, updates stock_allocations, inserts order
       ▼
[Express API -> Storefront BFF -> Mobile Browser]
       │ (9) Returns 201 Created with Order #RR-XXXX
```

### 3.2 Host Worker Portal Journey (Local Host Loopback)
```text
[Host Workstation Browser (Presenter)]
       │ (1) HTTP GET http://127.0.0.1:3001/api/proxy/orders
       ▼
[Worker Portal Next.js BFF Proxy (Port 3001)]
       │ (2) Ingress check: Verifies request origin is strictly 127.0.0.1
       │ (3) Forwards cookie: rr_wrk_sid
       ▼
[Central Express API (127.0.0.1:5000)]
       │ (4) Ingress Guard: Verifies connection is 127.0.0.1
       │ (5) Session Verifier: Verifies session audience === 'WORKER'
       │ (6) RBAC Middleware: Verifies worker possesses 'ORDERS_VIEW' permission
       ▼
[PostgreSQL 16 (127.0.0.1:5432)]
       │ (7) Reads active retail orders
       ▼
[Express API -> Worker BFF -> Host Browser]
       │ (8) Displays high-density operational orders queue
```

---

## 4. Workstation Protection & Physical Access Boundaries

- **LAN Defense vs Host Defense**: Loopback isolation (`127.0.0.1`) guarantees that no device on the Wi-Fi or LAN can connect to the Worker Portal (3001), Express API (5000), or Database (5432).
- **Workstation Physical Protection**: Loopback binding protects against network adversaries, but does not isolate against a user physically operating the host laptop. For the executive demonstration, the host workstation is assumed to be an authenticated, secure presenter environment. Sensitive administrative actions (such as demo database reset) require explicit re-authentication of the `Owner` account.
