# BUSINESS_RULES — Master Business Rules Catalogue

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/12-business-rules/BUSINESS_RULES.md`  
> **Requirement Traceability:** DEC-001 through DEC-022

---

## 1. Core Business Rules Inventory

| Rule ID | Domain | Business Rule Statement | Enforcement Layer |
|---|---|---|---|
| `BR-INV-001` | Inventory | Available stock in any pool must never drop below zero (`available >= 0`). | Database CHECK constraint & Service lock. |
| `BR-INV-002` | Inventory | Committed stock can never be transferred to another pool or warehouse. | Service validation. |
| `BR-INV-003` | Inventory | Physical inventory is deducted exactly once upon physical dispatch, not at order creation. | Domain transaction & Stock Ledger. |
| `BR-INV-004` | Inventory | Both prepaid and COD confirmed orders commit stock; inventory is reserved during checkout and committed upon order confirmation regardless of whether payment is collected upfront or pending on delivery. | Domain transaction (`tx_checkout_submit`). |
| `BR-INV-005` | Inventory | Total physical inventory includes saleable, quarantined, and damaged stock; only saleable stock is allocated to the three pools (Online, Wholesale, Shared) and available to promise. | Inventory Allocation Engine. |
| `BR-COM-001` | Commerce | Product price, discount, and availability are evaluated server-side at commit. | API Controller / Service. |
| `BR-COM-002` | Commerce | Checkout reservation automatically expires and releases after 15 minutes. | Background cleanup job. |
| `BR-COM-003` | Commerce | Order cancellation is permitted only prior to order dispatch (`DISPATCHED`). | State machine guard. |
| `BR-COM-004` | Commerce | Order status and payment status are orthogonal state machines. COD orders enter `CONFIRMED` order status with `PAYMENT_DUE` payment status. | State Machine Validator. |
| `BR-MFG-001` | Manufacturing| Work order stage transfers must satisfy input = (output + rework + scrap + WIP). | Service conservation check. |
| `BR-MFG-002` | Manufacturing| Garments cannot enter saleable inventory without passing Grade A QC inspection. | MES receipt service guard. |
| `BR-PRC-001` | Procurement | Purchase orders cannot be received beyond approved quantity without formal amendment. | PO receiving service. |
| `BR-SEC-001` | Security | Worker login and private operational APIs reject non-loopback connections. | Express ingress middleware. |
| `BR-ACC-001` | Account | Customer may maintain a maximum of 5 saved addresses; 6th attempt rejects with `ERR_MAX_ADDRESSES_EXCEEDED`. | Service validation & database count check. |
| `BR-ACC-002` | Account | Exactly one default shipping and one default billing address permitted; setting new default atomically unsets previous. | Database transaction. |
| `BR-ACC-003` | Account | Modifying or deleting a saved address has zero effect on historical orders; order retains immutable address snapshot. | Database schema & service design. |
| `BR-WIS-001` | Wishlist | Adding an existing item to customer wishlist is idempotent and never creates duplicate rows. | Unique index & service upsert. |
| `BR-RET-001` | After-Sales | Pre-dispatch cancellation transitions order to `PENDING_REVIEW` without immediate inventory/payment release; shipped/delivered orders reject cancellation. | State machine guard. |
| `BR-RET-002` | After-Sales | Return requests permitted only on `DELIVERED` orders within 7 calendar days of courier delivery; returned qty cannot exceed purchased qty. | Service time & quantity check. |
| `BR-RET-003` | After-Sales | Complimentary size exchange requires exact same product pattern and verified live stock for replacement variant. | Service validation. |
| `BR-RET-004` | After-Sales | Submitting return/exchange acquires row lock (`SELECT FOR UPDATE`) on order row to eliminate concurrent over-claiming race conditions. | Database transaction & row lock. |
| `BR-SEC-002` | Security | Cross-customer resource queries return silent `404 Not Found` (never 403) to eliminate ID enumeration vulnerabilities. | API controller & service scoping. |
| `BR-DSH-001` | Dashboard | Widget-Level RBAC Enforcement at the SQL query layer: Telemetry metrics are filtered at the database layer; unauthorized metrics return `null` and dedicated routes return `403 Forbidden`. | Service permission guards & SQL scoping. |
| `BR-DSH-002` | Dashboard | Financial minor unit arithmetic: All revenue and inventory metrics are computed in integer Paise without floating-point error, and formatted in Indian numbering (`₹XX,XX,XXX`). | Metrics formatting service. |
| `BR-DSH-003` | Dashboard | 3-Pool stock conservation invariant: For every SKU and warehouse, physical `onHand == allocated + available`, with `available >= 0`. | Database constraints & Dashboard service. |
| `BR-DSH-004` | Dashboard | Customer privacy protection: Patron names in recent order streams are masked (`A*** S***`) for general workers lacking customer administration rights. | Dashboard service anonymization. |
| `BR-DSH-005` | Dashboard | Editorial boundary governance: Navigation links to future phases render quiet luxury `ModuleUnavailable` views indicating the planned implementation phase without 404 errors. | Worker portal shell routing. |
| `BR-CAT-001` | Catalogue | Every newly created product or duplicated product enters strictly as `DRAFT` with zero (`0`) physical and saleable stock; SKU generation initializes zero-quantity `StockPosition` rows across all warehouses and pools. | Catalogue admin services & DB. |
| `BR-CAT-002` | Catalogue | Optimistic concurrency (`expectedVersion`) protects concurrent product and variant edits, rejecting stale writes with `409 ERR_CONCURRENT_MODIFICATION`. | Product/variant update transactions. |
| `BR-CAT-003` | Catalogue | Product publication requires all 6 readiness checks (name/slug, active category, >=10 char description, >=1 published SKU, valid positive retail <= MRP, >=1 media asset) and `CATALOG_PUBLISH`. | Readiness engine & controller guards. |
| `BR-CAT-004` | Catalogue | Private wholesale base costs and buyer-tier schedules (`wholesale_pricings`) are strictly omitted from public storefront APIs and restricted behind `PRICING_WHOLESALE_READ` / `PRICING_WHOLESALE_WRITE`. | RBAC middleware & DTO projections. |
| `BR-CAT-005` | Catalogue | Uploaded media undergoes server binary magic-byte inspection (`JPEG`/`PNG`/`WebP`), SVG/script rejection, `sharp` WebP re-encoding, and draft isolation (`404` publicly until `PUBLISHED`). | `MediaStorageService` & public media controller. |
| `BR-CAT-006` | Catalogue | Reserved checkout sessions and payment confirmation re-verify live product/variant publication and retail prices inside the DB transaction (`409 ERR_ITEM_UNAVAILABLE` / `ERR_PRICE_CHANGED`), leaving historical `OrderItem` snapshots immutable. | `CheckoutService` & `PaymentService`. |
| `BR-CAT-007` | Catalogue | Deleting products with existing order, wholesale, PO, or production references is forbidden (`409 ERR_REFERENCED_RECORD`), and editing promotional coupons strictly preserves immutable `usageCount`. | Delete safety checks & `Coupon` service. |
