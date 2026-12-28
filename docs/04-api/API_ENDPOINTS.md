# API_ENDPOINTS — Master Endpoint Catalogue Across All Domains

> **Classification:** CONFIRMED-PROTOTYPE & COMPLETE INVENTORY VERIFIED  
> **Canonical Document:** `docs/04-api/API_ENDPOINTS.md`  
> **Verified Coverage Registry:** `372` unique Express endpoints (`167` GET + `205` mutations) verified & readiness probe `GET /api/v1/public/ready`.  
> **Requirement Traceability:** Section 13

---

## 1. Public Endpoints (`/api/v1/public` & `/api/v1/public/catalog`)

All public catalogue endpoints are strictly read-only and enforce zero exposure of confidential data. Internal manufacturing costs, wholesale price tiers, Bill of Materials, supplier linkages, and internal warehouse stock allocations are completely excluded from serialization.

### 1.1 Master Public Catalogue Endpoint Catalogue (Phase 04 Verified)

| # | Method | Route Path | Purpose | Query / Path / Body Parameters | Response DTO / Contract |
|---|---|---|---|---|---|
| 1 | `GET` | `/health` | Health & PostgreSQL readiness probe. | None | `{ status: 'ok', uptime: number, timestamp: string }` |
| 2 | `GET` | `/catalog/categories` | List active categories with live product counts. | None | `SuccessResponse<PublicCategory[]>` |
| 3 | `GET` | `/catalog/collections` | List 10 curated seasonal collections. | None | `SuccessResponse<PublicCollection[]>` |
| 4 | `GET` | `/catalog/collections/:slug` | View collection metadata and member garments. | Path: `slug` (string) | `SuccessResponse<PublicCollectionDetail>` |
| 5 | `GET` | `/catalog/products/featured` | Curated homepage editorial showcase garments. | Query: `limit` (int, 1-20, default: 4) | `SuccessResponse<PublicProductSummary[]>` |
| 6 | `GET` | `/catalog/products/new-in` | Latest published catalogue additions. | Query: `limit` (int, 1-24, default: 8) | `SuccessResponse<PublicProductSummary[]>` |
| 7 | `GET` | `/catalog/products` | Paginated, multi-faceted filtered catalogue. | Query: `category`, `collection`, `color`, `size`, `fit`, `minPrice`, `maxPrice`, `inStock`, `sort`, `page`, `limit` | `PaginatedResponse<PublicProductSummary[]>` |
| 8 | `GET` | `/catalog/products/:slug` | Full garment PDP details with gallery & variants. | Path: `slug` (string) | `SuccessResponse<PublicProductDetail>` |
| 9 | `GET` | `/catalog/search/suggestions`| Instant debounced search suggestions. | Query: `q` (string, min 2 chars), `limit` (default: 6) | `SuccessResponse<SearchSuggestions>` |
| 10| `GET` | `/catalog/search` | Full-text keyword search across catalogue. | Query: `q` (string), `category`, `color`, `size`, `sort`, `page`, `limit` | `PaginatedResponse<PublicProductSummary[]>` |
| 11| `GET` | `/catalog/filters` | Dynamic available filter values & price ranges. | Query: `category` (optional slug) | `SuccessResponse<PublicFilterOptions>` |
| 12| `GET` | `/catalog/size-guides` | Garment measurement specifications. | Query: `category` (optional: `shirts`, `trousers`, `t-shirts`) | `SuccessResponse<PublicSizeGuide[] \| PublicSizeGuide>` |
| 13| `GET` | `/catalog/availability/:sku`| 3-pool segregated stock status enum. | Path: `sku` (string) | `SuccessResponse<PublicSkuAvailability>` (`IN_STOCK` \| `LOW_STOCK` \| `OUT_OF_STOCK`) |
| 14| `GET` | `/worker/ping` | Loopback ingress test guard. | None (Loopback only; rejected from foreign IPs) | `SuccessResponse<{ message: string, authorized: true }>` |
| 15| `GET` | `/csrf-token` | Issue CSRF double-submit token cookie. | None | `SuccessResponse<{ csrfToken: string }>` |

---

## 2. Customer Endpoints (`/api/v1/customer`)

All customer endpoints enforce strict server-side customer authentication and ownership validation. The Storefront BFF proxy forwards only this explicit allowlisted registry:

### 2.1 Customer Authentication Endpoints (Phase 05 Verified)

| Method | Route Path | Purpose | Required Auth & Guard | Response DTO / Contract |
|---|---|---|---|---|
| `POST` | `/auth/register` | Customer account registration. | Public. Body: `email`, `password`, `firstName`, `lastName`. | `SuccessResponse<{ customer: AuthenticatedCustomerResponse }>` |
| `POST` | `/auth/login` | Customer login & session creation. | Public. Body: `email`, `password`. Sets `rr_cus_sid`. | `SuccessResponse<{ customer: AuthenticatedCustomerResponse }>` |
| `POST` | `/auth/logout` | Revoke session & clear cookies. | Authenticated Customer (`requireCustomerAuth`). | `SuccessResponse<{ message: string }>` |
| `GET` | `/auth/me` | Fetch active customer session state. | Authenticated Customer (`requireCustomerAuth`). | `SuccessResponse<{ customer: AuthenticatedCustomerResponse }>` |
| `POST` | `/auth/password`| Authenticated customer password change. | Authenticated Customer (`requireCustomerAuth`). | `SuccessResponse<{ message: string }>` |

### 2.2 Customer Commerce Endpoints (Phase 06 Verified)

| Method | Route Path | Purpose | Required Auth & Guard | Status |
|---|---|---|---|:---:|
| `GET` | `/cart` | Fetch persistent customer shopping bag. | Authenticated Customer (`requireCustomerAuth`). | **Verified** |
| `POST` | `/cart/items` | Add SKU variant to customer bag (with live stock check). | Authenticated Customer. Body: `variantId`, `quantity`. | **Verified** |
| `PATCH`| `/cart/items/:id` | Update item quantity in bag (0 removes item). | Authenticated Customer. Body: `quantity`. | **Verified** |
| `DELETE`| `/cart/items/:id` | Remove item from customer bag. | Authenticated Customer. | **Verified** |
| `POST` | `/cart/coupon` | Apply promotional coupon to bag. | Authenticated Customer. Body: `code`. | **Verified** |
| `DELETE`| `/cart/coupon` | Remove active coupon from bag. | Authenticated Customer. | **Verified** |
| `DELETE`| `/cart` | Clear entire shopping bag. | Authenticated Customer. | **Verified** |
| `POST` | `/cart/merge` | Idempotent transactional merge of guest cart. | Authenticated Customer. Body: `{}` (uses `rr_guest_cart_id` cookie). | **Verified** |
| `POST` | `/checkout/initiate` | Initialize checkout session & lock bag items. | Authenticated Customer (`requireCustomerAuth`). | **Verified** |
| `POST` | `/checkout/address` | Submit shipping address & create 15m stock hold. | Authenticated Customer. Body: `checkoutAddressSchema`. | **Verified** |
| `GET` | `/checkout/quote` | Fetch commercial quote with GST, coupon, shipping. | Authenticated Customer (`requireCustomerAuth`). | **Verified** |
| `POST` | `/payment/initiate` | Process simulated payment & create atomic order. | Authenticated Customer. Header: `Idempotency-Key`. Body: `method`, `scenario`. | **Verified** |
| `GET` | `/orders/:orderNumber` | View order detail snapshot (strict 404 isolation). | Authenticated Customer (Ownership verified; 404 for foreign). | **Verified** |

### 2.3 Customer Account & Post-Purchase Endpoints (Phase 07 Verified)

| Method | Route Path | Purpose | Required Auth & Guard | Status |
|---|---|---|---|:---:|
| `GET` | `/profile` | Retrieve customer profile details. | Authenticated Customer (`requireCustomerAuth`). | **Verified** |
| `PATCH`| `/profile` | Update customer profile details. | Authenticated Customer. Body: `firstName`, `lastName`, `phone`, `marketingOptIn`. | **Verified** |
| `GET` | `/addresses` | List customer saved addresses (max 5). | Authenticated Customer (`requireCustomerAuth`). | **Verified** |
| `POST` | `/addresses` | Add a new saved address with quota check. | Authenticated Customer. Body: `label`, `recipientName`, `phone`, `addressLine1`, `city`, `state`, `postalCode`. | **Verified** |
| `PATCH`| `/addresses/:id` | Update saved address details. | Authenticated Customer (Ownership verified; 404 for foreign). | **Verified** |
| `DELETE`| `/addresses/:id` | Remove saved address. | Authenticated Customer (Ownership verified; 404 for foreign). | **Verified** |
| `PATCH`| `/addresses/:id/default-shipping`| Set address as default shipping. | Authenticated Customer (Atomic transactional swap). | **Verified** |
| `PATCH`| `/addresses/:id/default-billing`| Set address as default billing. | Authenticated Customer (Atomic transactional swap). | **Verified** |
| `GET` | `/wishlist` | Retrieve customer relational wishlist. | Authenticated Customer (`requireCustomerAuth`). | **Verified** |
| `POST` | `/wishlist` | Add product to customer wishlist. | Authenticated Customer. Body: `productId`, `productVariantId`. | **Verified** |
| `DELETE`| `/wishlist/:id` | Remove item from customer wishlist. | Authenticated Customer (Ownership verified). | **Verified** |
| `POST` | `/wishlist/merge` | Merge guest cookie wishlist on login. | Authenticated Customer. Body: `productIds[]`. | **Verified** |
| `GET` | `/orders` | List paginated customer order history with status filter. | Authenticated Customer (`requireCustomerAuth`). | **Verified** |
| `GET` | `/orders/:orderNumber` | Retrieve full itemized order specification dossier. | Authenticated Customer (Ownership verified; 404 for foreign). | **Verified** |
| `GET` | `/orders/:orderNumber/tracking` | View 5-stage milestone tracking and courier AWB. | Authenticated Customer (Ownership verified; 404 for foreign). | **Verified** |
| `POST` | `/orders/:orderNumber/buy-again`| Re-add in-stock order items to bag. | Authenticated Customer. Evaluates live inventory. | **Verified** |
| `POST` | `/orders/:orderNumber/cancel`| Pre-dispatch cancellation review request. | Authenticated Customer (Pre-dispatch check; pending review). | **Verified** |
| `GET` | `/orders/:orderNumber/returns/eligibility`| Evaluate 7-day post-delivery return eligibility. | Authenticated Customer (Delivery check & returnable qty). | **Verified** |
| `POST` | `/orders/:orderNumber/returns`| Submit return for refund request. | Authenticated Customer (`SELECT FOR UPDATE` concurrency lock). | **Verified** |
| `POST` | `/orders/:orderNumber/exchanges`| Submit complimentary size exchange request. | Authenticated Customer. Same pattern & live stock check. | **Verified** |
| `GET` | `/returns` | List customer's return and exchange requests. | Authenticated Customer (`requireCustomerAuth`). | **Verified** |
| `GET` | `/returns/:returnNumber`| Check details and instructions of after-sales request. | Authenticated Customer (Ownership verified). | **Verified** |
| `GET` | `/refunds` | List customer refund disbursement records. | Authenticated Customer (`requireCustomerAuth`). | **Verified** |
| `GET` | `/refunds/:refundNumber`| Check settlement status of specific refund. | Authenticated Customer (Ownership verified). | **Verified** |

---

## 3. Worker Endpoints (`/api/v1/worker`) — Loopback Only

### 3.1 Worker Authentication & Identity Endpoints (Phase 05 Verified)

| Method | Route Path | Purpose | Required Permission Guard | Response DTO / Contract |
|---|---|---|---|---|
| `POST` | `/auth/login` | Worker login & session creation. | Loopback only. Public. Body: `email`/`identifier`, `password`. | `SuccessResponse<{ worker: AuthenticatedWorkerResponse }>` |
| `POST` | `/auth/logout` | Revoke worker session. | `requireWorkerAuth`. | `SuccessResponse<{ message: string }>` |
| `GET` | `/auth/me` | Fetch active worker session profile, roles & permissions. | `requireWorkerAuth`. | `SuccessResponse<{ worker: AuthenticatedWorkerResponse }>` |
| `POST` | `/auth/password`| Authenticated worker password change. | `requireWorkerAuth`. | `SuccessResponse<{ message: string }>` |

### 3.2 Worker Administration & RBAC Matrix Endpoints (Phase 05 Verified)

| Method | Route Path | Purpose | Required Permission Guard | Response DTO / Contract |
|---|---|---|---|---|
| `GET` | `/admin/workers` | List all workers with roles and departments. | `requireWorkerAuth`, `requirePermission('WORKER_READ')` | `SuccessResponse<WorkerSummaryDTO[]>` |
| `POST` | `/admin/workers` | Create new worker account with roles. | `requireWorkerAuth`, `requirePermission('WORKER_CREATE')` | `SuccessResponse<WorkerDetailDTO>` |
| `GET` | `/admin/workers/:id` | Retrieve detailed worker profile. | `requireWorkerAuth`, `requirePermission('WORKER_READ')` | `SuccessResponse<WorkerDetailDTO>` |
| `PATCH`| `/admin/workers/:id` | Update worker profile & role assignments. | `requireWorkerAuth`, `requirePermission('WORKER_UPDATE')` | `SuccessResponse<WorkerDetailDTO>` |
| `PATCH`| `/admin/workers/:id/status`| Update worker account status (with last-owner guard). | `requireWorkerAuth`, `requireAnyPermission(['WORKER_SUSPEND', 'WORKER_UPDATE'])` | `SuccessResponse<WorkerDetailDTO>` |
| `POST` | `/admin/workers/:id/reset-password`| Administrative password reset. | `requireWorkerAuth`, `requirePermission('WORKER_UPDATE')` | `SuccessResponse<{ message: string }>` |
| `GET` | `/admin/roles` | List all system roles with assigned counts. | `requireWorkerAuth`, `requirePermission('ROLE_READ')` | `SuccessResponse<RoleDTO[]>` |
| `POST` | `/admin/roles` | Create new system role. | `requireWorkerAuth`, `requirePermission('ROLE_CREATE')` | `SuccessResponse<RoleDTO>` |
| `GET` | `/admin/roles/:id` | Retrieve role details and assigned permissions. | `requireWorkerAuth`, `requirePermission('ROLE_READ')` | `SuccessResponse<RoleDTO>` |
| `PATCH`| `/admin/roles/:id` | Update role name or description. | `requireWorkerAuth`, `requirePermission('ROLE_UPDATE')` | `SuccessResponse<RoleDTO>` |
| `PUT` | `/admin/roles/:id/permissions`| Update permissions matrix for role. | `requireWorkerAuth`, `requirePermission('ROLE_PERMISSIONS_UPDATE')` | `SuccessResponse<RoleDTO>` |
| `GET` | `/admin/permissions` | List all available system permissions grouped by domain. | `requireWorkerAuth`, `requirePermission('ROLE_READ')` | `SuccessResponse<Record<string, PermissionDTO[]>>` |

### 3.3 Worker Operational Dashboard Endpoints (Phase 08 Verified)

| Method | Route Path | Purpose | Required Permission Guard | Status |
|---|---|---|---|:---:|
| `GET` | `/dashboard/summary` | Multi-domain executive telemetry summary (sales, inventory, production, procurement, quality, after-sales). | `requireWorkerAuth` (Widget-level RBAC filtering). | **Verified** |
| `GET` | `/dashboard/sales` | Dual-channel time-series data points with trend indicators. | `requireWorkerAuth`, `requireAnyPermission(['FINANCE_READ', 'SALES_READ'])`. | **Verified** |
| `GET` | `/dashboard/inventory` | 3-pool finished goods inventory breakdown and valuation. | `requireWorkerAuth`, `requirePermission('INVENTORY_READ')`. | **Verified** |
| `GET` | `/dashboard/production` | Active manufacturing batches and 6-stage work orders. | `requireWorkerAuth`, `requirePermission('MANUFACTURING_READ')`. | **Verified** |
| `GET` | `/dashboard/recent-orders` | Recent orders stream with customer privacy masking. | `requireWorkerAuth`, `requireAnyPermission(['ORDERS_READ', 'WHOLESALE_READ'])`. | **Verified** |
| `GET` | `/dashboard/alerts` | Active operational anomaly and threshold alerts. | `requireWorkerAuth` (Scattered domain permissions). | **Verified** |
| `POST`| `/dashboard/alerts/:id/acknowledge` | Acknowledge active operational alert signal. | `requireWorkerAuth` (CSRF protected). | **Verified** |
| `GET` | `/dashboard/search` | Permission-scoped multi-model global search. | `requireWorkerAuth` (Domain-filtered results). | **Verified** |

### 3.4 Worker Catalogue Administration & Public Media Endpoints (Phase 09 Verified)

| Method | Route Path | Purpose | Required Permission Guard | Status |
|---|---|---|---|:---:|
| `GET` | `/public/merchandising` | Live storefront hero copy, campaign banner & badge configuration. | Public (no private/wholesale fields). | **Verified** |
| `GET` | `/public/media/:mediaId` | Serve optimized WebP image for `PUBLISHED` products only (`404` otherwise). | Public (draft isolation enforced). | **Verified** |
| `GET` | `/worker/catalogue/overview` | Catalogue product/SKU readiness & stock-health summary KPIs. | `CATALOG_READ` | **Verified** |
| `GET` | `/worker/catalogue/audit` | Catalogue audit event timeline (optionally filtered by `productId`). | `CATALOG_AUDIT_READ` | **Verified** |
| `GET` | `/worker/catalogue/products` | Server-paginated, searchable, multi-filtered master catalogue table. | `CATALOG_READ` (wholesale masked without `PRICING_WHOLESALE_READ`) | **Verified** |
| `POST` | `/worker/catalogue/products` | Create new product strictly in `DRAFT` status. | `CATALOG_WRITE` + CSRF | **Verified** |
| `POST` | `/worker/catalogue/products/bulk` | Bulk `PUBLISH`, `UNPUBLISH`, `ARCHIVE`, or collection assign/remove. | Action-specific (`CATALOG_PUBLISH`/`CATALOG_ARCHIVE`/`CATALOG_WRITE`) + CSRF | **Verified** |
| `GET/PATCH/DELETE` | `/worker/catalogue/products/:productId` | Inspect detail, optimistic-lock edit (`expectedVersion`), or safe unreferenced draft delete. | `CATALOG_READ` / `CATALOG_WRITE` / `CATALOG_ARCHIVE` + CSRF | **Verified** |
| `POST` | `/worker/catalogue/products/:productId/duplicate` | Clone product into new `DRAFT` with zero (`0`) stock positions. | `CATALOG_WRITE` + CSRF | **Verified** |
| `GET` | `/worker/catalogue/products/:productId/readiness` | Evaluate 6-point storefront publication readiness checklist. | `CATALOG_READ` | **Verified** |
| `POST` | `/worker/catalogue/products/:productId/submit-approval` | Transition product to `PENDING_APPROVAL`. | `CATALOG_WRITE` + CSRF | **Verified** |
| `POST` | `/worker/catalogue/products/:productId/publish` / `unpublish` | Publish ready product to Storefront or remove live visibility. | `CATALOG_PUBLISH` + CSRF | **Verified** |
| `POST` | `/worker/catalogue/products/:productId/archive` | Archive product permanently while preserving order & PO snapshots. | `CATALOG_ARCHIVE` + CSRF | **Verified** |
| `GET/POST` | `/worker/catalogue/products/:productId/variants` (`/generate`) | List SKUs or selectively generate canonical Colour × Size SKUs with `0` stock. | `CATALOG_READ` / `CATALOG_WRITE` + CSRF | **Verified** |
| `PATCH` | `/worker/catalogue/variants/:variantId` | Optimistic-locked variant status/barcode/weight mutation. | `CATALOG_WRITE` + CSRF | **Verified** |
| `PATCH` | `/worker/catalogue/variants/:variantId/retail-price` | Update variant retail MRP & selling price (`retail <= mrp`). | `PRICING_RETAIL_WRITE` + CSRF | **Verified** |
| `GET/PUT` | `/worker/catalogue/variants/:variantId/wholesale-price` | Read or update private wholesale base cost & buyer tier brackets. | `PRICING_WHOLESALE_READ` / `PRICING_WHOLESALE_WRITE` + CSRF | **Verified** |
| `POST/PATCH/DELETE` | `/worker/catalogue/products/:productId/media` (`/:mediaId`, `/reorder`) | Magic-byte validated image upload (`sharp` WebP), metadata edit, reorder & safe delete. | `CATALOG_WRITE` + CSRF | **Verified** |
| `GET` | `/worker/catalogue/media/:mediaId/file` | Authenticated worker preview stream (permits draft assets). | `CATALOG_READ` | **Verified** |
| `GET/POST/PATCH` | `/worker/catalogue/categories` (`/:categoryId`) | Manage hierarchical category tree with circular cycle detection. | `CATALOG_READ` / `CATALOG_WRITE` + CSRF | **Verified** |
| `GET/POST/PATCH` | `/worker/catalogue/attributes` (`/colors`, `/sizes`) | Manage canonical colour swatches & size scales + active flags. | `CATALOG_READ` / `CATALOG_WRITE` + CSRF | **Verified** |
| `GET/POST/PATCH` | `/worker/catalogue/size-guides` (`/:sizeGuideId`) | Create and update garment measurement tables (`INCHES`/`CM`). | `CATALOG_READ` / `CATALOG_WRITE` + CSRF | **Verified** |
| `GET/POST/PATCH/PUT` | `/worker/catalogue/collections` (`/:collectionId`, `/products`) | Create/publish collections & serialize product sequence curation. | `CATALOG_READ` / `CATALOG_WRITE` + CSRF | **Verified** |
| `GET/PUT` | `/worker/catalogue/merchandising` | Govern homepage hero, campaign banner & featured/new-arrival slots. | `CATALOG_READ` / `MERCHANDISING_WRITE` + CSRF | **Verified** |
| `GET/POST/PATCH` | `/worker/catalogue/coupons` (`/:couponId`) | Create and edit coupons while preserving immutable `usageCount`. | `CATALOG_READ` / `COUPON_MANAGE` + CSRF | **Verified** |

### 3.5 Future Worker Operational Domain Endpoints (Phase 10–16 Scope)

| Method | Route Path | Purpose | Required Permission Guard | Target Phase |
|---|---|---|---|---|
| `GET` | `/orders` | Filterable retail orders queue. | `ORDERS_READ` | Phase 11 |
| `POST` | `/orders/:id/pack` | Mark order packed in warehouse. | `ORDERS_FULFILL` | Phase 11 |
| `POST` | `/orders/:id/dispatch`| Record carrier tracking and dispatch. | `ORDERS_FULFILL` | Phase 11 |
| `GET` | `/inventory/allocations`| View 3-pool stock balances. | `INVENTORY_READ` | Phase 10 |
| `POST` | `/inventory/transfers`| Transfer stock between pools/warehouses.| `INVENTORY_TRANSFER` | Phase 10 |
| `POST` | `/inventory/adjust` | Record physical discrepancy adjustment.| `INVENTORY_ADJUST` | Phase 10 |
| `GET` | `/manufacturing/batches`| List active MES production batches. | `MANUFACTURING_READ` | Phase 15 |
| `POST` | `/manufacturing/batches/:id/advance`| Advance batch to next MES stage. | `MANUFACTURING_EXECUTE` | Phase 15 |
| `POST` | `/quality/inspections`| Record garment inspection disposition. | `QUALITY_EXECUTE` | Phase 15 |
| `GET` | `/procurement/shortages`| View rule-based material shortages. | `PROCUREMENT_READ` | Phase 12 |
| `POST` | `/procurement/pos` | Create & approve purchase order. | `PROCUREMENT_APPROVE` | Phase 12 |
| `POST` | `/procurement/pos/:id/receive`| Record fabric roll delivery. | `PROCUREMENT_RECEIVE` | Phase 12 |
| `POST` | `/admin/demo-reset` | Execute protected demo database reset.| `OWNER_ONLY` | Phase 16 |
