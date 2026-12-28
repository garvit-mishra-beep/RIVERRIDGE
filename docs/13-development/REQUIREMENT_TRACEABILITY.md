# REQUIREMENT_TRACEABILITY — Master Requirements Traceability Matrix (RTM)

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/13-development/REQUIREMENT_TRACEABILITY.md`  
> **Requirement Traceability:** DEC-001 through DEC-022, All FR/NFRs

---

## 1. Master Requirements Traceability Matrix

| Requirement ID | Domain & Description | Decision Reference | Canonical Specification | Database Entity | API Endpoint / Route | Phase | Positive Test ID | Negative / Security Test ID | Acceptance Gate |
|---|---|---|---|---|---|---|---|---|---|
| `FR-CUS-001` | Guest Product Browsing | `DEC-001`, `DEC-013` | `PRODUCT_DISCOVERY.md` | `products`, `variants` | `GET /api/v1/public/catalog/products` | Phase 04 | `TC-CUS-001` | `TC-SEC-003` (No worker data leak) | Gate 04 |
| `FR-CUS-002` | Multi-Faceted Filters | `DEC-011`, `DEC-013` | `PRODUCT_DISCOVERY.md` | `variants`, `attributes`| `GET /api/v1/public/catalog/products` | Phase 04 | `TC-CUS-002` | `TC-CUS-003` (Zero variant match) | Gate 01 |
| `FR-CUS-003` | Rich PDP & Variant Pick| `DEC-011`, `DEC-013` | `PRODUCT_DETAIL.md`    | `products`, `variants` | `GET /api/v1/public/catalog/products/:slug` | Phase 04 | `TC-CUS-004` | `TC-CUS-005` (Non-existent SKU) | Gate 04 |
| `FR-CUS-004` | Debounced Search Auto  | `DEC-011`, `DEC-013` | `PRODUCT_DISCOVERY.md` | `products`, `categories`| `GET /api/v1/public/catalog/search` | Phase 04 | `TC-CUS-006` | `TC-CUS-007` (Short query guard) | Gate 04 |
| `FR-CUS-005` | Collections & Categories| `DEC-011`, `DEC-013` | `COLLECTIONS.md`       | `collections`, `categories`| `GET /api/v1/public/catalog/collections` | Phase 04 | `TC-CUS-008` | `TC-CUS-009` (Unpublished hidden) | Gate 04 |
| `FR-CUS-015` | Brand Story & Policies | `DEC-011`, `DEC-013` | `BRAND_CONTENT.md`     | Static / Content Routes | `/about`, `/factory`, `/shipping` | Phase 04 | `TC-CUS-010` | `TC-CUS-011` (Broken policy links) | Gate 04 |
| `FR-CUS-006` | Customer Auth & Argon2id| `DEC-014`, `DEC-015` | `CUSTOMER_AUTHENTICATION.md`| `users`, `sessions` | `POST /api/v1/customer/auth/login` | Phase 05 (VERIFIED) | `TC-AUTH-001`| `TC-AUTH-002` (Invalid password) | Gate 05 (PASS) |
| `FR-CUS-007` | Persistent Bag & Merge | `DEC-017` | `SHOPPING_CART.md` | `carts`, `cart_items` | `POST /api/v1/customer/cart/merge` | Phase 06 (VERIFIED) | `TC-CART-001`| `TC-CART-002` (Exceeded available) | Gate 06 (PASS) |
| `FR-CUS-010` | Payment Simulation | `DEC-017` | `PAYMENT_SIMULATION.md`| `payments`, `orders` | `POST /api/v1/customer/payment/initiate`| Phase 06 (VERIFIED) | `TC-ORD-001` | `TC-ORD-004` (Card decline retry) | Gate 06 (PASS) |
| `FR-CUS-013` | Pre-Dispatch Cancellation| `DEC-017` | `CANCELLATIONS.md` | `orders`, `stock_allocations`| `POST /api/v1/customer/orders/:id/cancel`| Phase 07 (VERIFIED) | `TC-ORD-002` | `TC-ORD-003` (Post-dispatch block)| Gate 07 (PASS) |
| `FR-CUS-014` | Returns & Exchanges | `DEC-017` | `RETURNS_AND_EXCHANGES.md`| `return_requests` | `POST /api/v1/customer/orders/:id/returns`|Phase 07 (VERIFIED) | `TC-RET-001` | `TC-RET-002` (> 7 days rejected) | Gate 07 (PASS) |
| `FR-INV-001` | Hybrid 3-Pool Stock | `DEC-003` | `HYBRID_INVENTORY_MODEL.md`| `stock_positions` | `ReservationService` (ONLINE/SHARED) | Phase 06 (VERIFIED) | `TC-INV-004` | `TC-INV-003` (Wholesale isolation)| Gate 06 (PASS) |
| `FR-INV-002` | Atomic Stock Reservation| `DEC-017` | `STOCK_RESERVATION.md` | `stock_reservations`| `POST /api/v1/customer/checkout/address` | Phase 06 (VERIFIED) | `TC-ORD-001` | `TC-INV-001` (Concurrent race) | Gate 06 (PASS) |
| `FR-INV-003` | Anti-Overselling Guard | `DEC-003`, `DEC-017` | `OVERSELLING_PREVENTION.md`| `stock_positions` | Pessimistic Lock (`FOR UPDATE`)| Phase 06 (VERIFIED) | `TC-INV-001` | `TC-INV-005` (Negative stock CHECK)| Gate 06 (PASS) |
| `FR-INV-004` | Inter-Pool Transfers | `DEC-003` | `STOCK_ALLOCATION.md` | `stock_allocations` | `POST /api/v1/worker/inventory/transfers`| Phase 10 (VERIFIED) | `TC-INV-006` | `TC-INV-007` (Committed transfer block)|Gate 07 (PASS) |
| `FR-MFG-001` | Supplier Directory | `DEC-006` | `SUPPLIER_MANAGEMENT.md`| `suppliers` | `GET /api/v1/worker/suppliers`|Phase 12 (VERIFIED) | `TC-PRC-001` | `TC-PRC-002` (Duplicate vendor) | Gate 08 (PASS) |
| `FR-MFG-002` | Shortage Recommendations| `DEC-005`, `DEC-006` | `PROCUREMENT.md` | `purchase_orders` | `GET /api/v1/worker/procurement/requirements`|Phase 12 (VERIFIED) | `TC-PRC-003` | `TC-PRC-004` (Inbound PO counted)| Gate 08 (PASS) |
| `FR-MFG-005` | Fabric Roll Lot Tracking| `DEC-007` | `FABRIC_ROLL_TRACKING.md`| `fabric_rolls` | `GET /api/v1/worker/raw-materials/rolls` | Phase 12 (VERIFIED) | `TC-RMI-001` | `TC-RMI-002` (Dye-lot mismatch) | Gate 08 (PASS) |
| `FR-MFG-006` | Versioned BOM & Wastage | `DEC-008` | `BILL_OF_MATERIALS.md` | `boms`, `bom_items` | `GET /api/v1/worker/engineering/boms` | Phase 13 (VERIFIED) | `TC-BOM-001` | `TC-BOM-002` (Circular dependency)| Gate 08 (PASS) |
| `FR-MFG-008` | Production Planning | `DEC-005` | `PRODUCTION_PLANNING.md` | `production_orders` | `POST /api/v1/worker/planning/runs` |Phase 14 (VERIFIED) | `TC-PRD-001` | `TC-PRD-002` (Material shortage)| Gate 08 (PASS) |
| `FR-MFG-010` | MES Multi-Stage Routing | `DEC-009` | `MANUFACTURING_EXECUTION.md`| `work_orders` | `POST /api/v1/worker/mes/work-orders/:id/output`|Phase 15 (VERIFIED) | `TC-MFG-001` | `TC-MFG-003` (Invalid stage hop)| Gate 08 (PASS) |
| `FR-MFG-013` | 4-Stage Quality Control | `DEC-010` | `QUALITY_CONTROL.md` | `qc_inspections` | `POST /api/v1/worker/mes/quality/inspections` |Phase 15 (VERIFIED) | `TC-QC-001` | `TC-QC-002` (Non-Grade A release)| Gate 08 (PASS) |
| `FR-OPS-001` | Executive Overview UI | `DEC-012` | `WORKER_DASHBOARD.md` | Aggregated Views | `GET /api/v1/worker/dashboard/summary`| Phase 08 (VERIFIED) | `TC-DASH-001`| `TC-DASH-002` (Unauthorized role)| Gate 09 (PASS) |
| `FR-OPS-002` | Worker RBAC Enforcement | `DEC-016` | `PERMISSION_MATRIX.md` | `roles`, `permissions` | Express Middleware (`requirePermission`)|Phase 05 (VERIFIED)|`TC-RBAC-001`| `TC-RBAC-002` (Permission denied) | Gate 05 (PASS) |
| `FR-OPS-012` | Protected Demo DB Reset | `DEC-019` | `DATA_RESET_STRATEGY.md` | All Tables | `RESET_DEMO_DATA.cmd` (`scripts/reset-demo.ps1`) | Phase 16/19 (VERIFIED) | `TC-DEMO-002`| `TC-DEMO-003` (Confirmation abort)| Gate 12 (PASS) |
| `SEC-001` | Loopback Private Access | `DEC-002` | `PRIVATE_WORKER_ACCESS.md`| Express Ingress | Port 3001 & Port 5000 Loopback | Phase 01/19 (VERIFIED) | `TC-SEC-001` | `TC-SEC-003` (LAN blocked on 3001/5000) | Gate 05 (PASS) |
| `SEC-002` | Dual Session Isolation | `DEC-001`, `DEC-002` | `SESSION_MANAGEMENT.md` | `sessions` (`audience`)| Cookie Namespaces: `rr_cus_sid` vs `rr_wrk_sid` | Phase 05/19 (VERIFIED) | `TC-SEC-002` | `TC-SEC-007` (Cross-cookie & LAN HTTP cookies)| Gate 05 (PASS) |
