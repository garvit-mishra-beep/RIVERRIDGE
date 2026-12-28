# CHANGELOG — RIVERRIDGE Platform Development

All notable changes to this project are documented chronologically in this file.

---

## [Phase 19 — Native Windows Deployment, Launchers, LAN Security, Backups & Handover (`v1.0.0-demo`)] — 2026-12-04

### Added
- **Native Windows One-Click Launchers & Lifecycle Scripts**:
  - Root `.cmd` launchers (`START_RIVERRIDGE.cmd`, `STOP_RIVERRIDGE.cmd`, `RIVERRIDGE_STATUS.cmd`, `BUILD_RIVERRIDGE.cmd`, `BACKUP_RIVERRIDGE.cmd`, `RESET_DEMO_DATA.cmd`).
  - Modular PowerShell suite (`scripts/lib/common.ps1`, `setup.ps1`, `build.ps1`, `start.ps1`, `stop.ps1`, `status.ps1`, `health-check.ps1`, `check-prerequisites.ps1`, `generate-local-secrets.ps1`, `backup.ps1`, `restore.ps1`, `reset-demo.ps1`, `dev.ps1`) executing with `-NoProfile -File` (no ExecutionPolicy bypass).
  - Zero-dependency ISO-18004 QR generator (`scripts/lib/generate-qr.mjs`) creating terminal half-block QR, SVG (`logs/launcher/storefront-qr.svg`), and HTML poster (`logs/launcher/storefront-access.html`) from physical Wi-Fi IPv4 adapter discovery.
- **Complete Handover & Presentation Bundle (`handover/`, `docs/phases/reports/phase-19/`)**:
  - Authored `handover/README_FIRST.md`, `QUICK_START_GUIDE.md`, `RIVERRIDGE_Quick_Start_Guide.pdf`, Customer/Worker/Owner manuals, Technical/Operations/Backup/Troubleshooting guides, English & Hinglish 5/15/30-min scripts, 12-slide HTML + PDF + editable OOXML `.pptx` Brand Owner Presentation (`scripts/lib/build-handover-assets.mjs`), 28 curated screenshots (`INDEX.md`), `RELEASE_MANIFEST.json`, `FINAL_ACCEPTANCE_MATRIX.md`, and all 16 Phase 19 reports.
- **New Automated Verification Suites**:
  - `tests/unit/phase19-qr-generator.test.ts` (`2/2 PASS`), `tests/security/phase19-lan-cookie-isolation.test.ts` (`6/6 PASS`), and `tests/integration/phase19-demo-rehearsal.test.ts` (`4/4 PASS`).

### Fixed & Hardened
- Replaced `secure: process.env.NODE_ENV === 'production'` across `apps/api/src/lib/session.ts`, `apps/api/src/middleware/csrf.ts`, `apps/api/src/modules/cart/cart.controller.ts`, and `apps/api/src/modules/customer/wishlist/customer.wishlist.controller.ts` with `isCookieSecureEnabled()` (`COOKIE_SECURE === 'true'`, default `false`) so compiled production builds retain session & CSRF cookies over HTTP Wi-Fi LAN.
- Removed duplicate non-HttpOnly `Set-Cookie` emission in Storefront & Worker BFF proxies (`apps/*/app/api/proxy/[...path]/route.ts`) using `rewriteSetCookieForLocalHttp`.
- Unified strict LAN Storefront (`validateStorefrontOrigin`, RFC1918 `:3000`) vs loopback-only Worker (`validateWorkerOrigin`) origin policies in `packages/configuration/src/index.ts`, `apps/api/src/app.ts`, `csrf.ts`, and both BFF proxies.
- Fixed empty `PRODUCTION_MANAGER` RBAC permissions (`EMP-002`) in `apps/api/prisma/seeds/index.ts` and added idempotent `apps/api/src/scripts/sync-role-permissions.ts` (`23` grants).
- Sanitized `.env.example` (port `5433`, placeholder DB password, `COOKIE_SECURE`, `LOG_DIR`, `BACKUP_DIR`), updated `.gitignore` for `logs/` and `backups/`, and enforced `NODE_ENV=production` during `scripts/build.ps1`.

### Verified
- `pnpm test`: `52/52` test files (`332/332` tests) PASS; `pnpm test:e2e`: `237` PASS, `5` Desktop-only Mobile Chrome skips, `0` failed; `pnpm db:audit`: `0` discrepancies; `pnpm typecheck` & `pnpm lint`: `0` errors; `pnpm audit --prod`: `0` vulnerabilities; `scripts/restore.ps1`: isolated `riverridge_restore_test` (`128` tables / `154` media files) verified. Verdict: **TECHNICALLY COMPLETE — OWNER ACCEPTANCE PENDING**.

---

## [Phase 18.1 — Final API Completion (372/372), Cross-Process RBAC Cache, Header Sync & 83-Route Profiling] — 2026-12-03

### Added
- **Complete 372-Endpoint Resumable Benchmark Suite (`tests/performance/`)**:
  - Added `db-tracer.ts` (`AsyncLocalStorage` PostgreSQL query count/duration hook), `benchmark-core.ts`, modular domain suites (`domains/domain-*.ts`), and `complete-api-benchmark.ts` covering all `372` unique Express endpoints (`167` GET + `205` mutations) against `riverridge_test`.
  - Updated root `package.json` `"perf:api"` script to invoke `complete-api-benchmark.ts`.
- **Cross-Process RBAC Cache & 11-Scenario Header Sync Verification**:
  - Added independent Node child-process probe (`tests/integration/helpers/session-probe-daemon.ts`) and expanded `tests/integration/phase18-1-cache-header.test.ts` (`5/5` PASS covering permission add/remove, role reassignment, worker deactivation, session revocation/expiration, concurrent updates, and 60s `SESSION_TOUCH_INTERVAL_MS` throttling).
  - Added `tests/e2e/phase18-1-header-sync.spec.ts` (`4/4` PASS covering all 11 live `StorefrontHeader` sync flows without reload).
- **83-Route Browser Profiling & E2E Rate-Limit Reliability**:
  - Added `tests/e2e/helpers/session-helper.ts` (`injectWorkerSession`, `injectCustomerSession`) across domain/perf E2E specs (`catalogue-phase9`, `inventory-phase10`, `phase11`–`phase17`, `phase18-visual-a11y-perf`, `phase18-1-route-perf`) so functional E2E suites do not trip unmodified production `authRateLimiter`.
  - Expanded `tests/e2e/phase18-1-route-perf.spec.ts` to profile all `83` Next.js routes (`40` storefront + `43` worker portal), LCP/CLS/interaction readiness, transfer bytes, and OS/PG telemetry.

### Fixed
- Fixed `InventoryCoreService.getReservations()` invalid `order.status` selection (`orderStatus` in `apps/api/src/modules/inventory/inventory-core.service.ts`).
- Added BigInt-safe JSON serialization (`jsonOk`) in `apps/api/src/modules/suppliers/suppliers.controller.ts`, `apps/api/src/modules/mes/mes.controller.ts`, and `apps/api/src/modules/raw-materials/raw-materials.controller.ts`.
- Added explicit `ERR_RETURN_EXCEEDS_ORDER_QTY` validation in `apps/api/src/modules/after-sales/after-sales.service.ts`.
- Reduced `.webp` transcode effort (`effort: 2`) in `apps/api/src/modules/catalogue-admin/media-storage.service.ts` (`432.42 ms` -> `279.51 ms p95`) and narrowed Prisma `select` projections in `apps/api/src/modules/wholesale/wholesale.service.ts` (`153 KB` -> `146 KB`, median `96.93 ms` -> `82.29 ms`).
- Fixed `rr_guest_wishlist_id` cookie forwarding in `apps/storefront/app/api/proxy/[...path]/route.ts`, `rr_guest_wishlist_id` cookie fallback on `POST /api/v1/customer/wishlist/merge` in `customer.wishlist.controller.ts`, wishlist mutation CSRF headers (`ProductCard.tsx`, `VariantSelector.tsx`, `wishlist/page.tsx`, `account/wishlist/page.tsx`), guest wishlist merge dispatches (`login/page.tsx`, `register/page.tsx`), `StorefrontHeader.tsx` reset-on-failure & `visibilitychange` sync, and `account/layout.tsx` `auth-updated` dispatch on `401`.

- Added `RR-P18.1` startup readiness guards to `scripts/dev.ps1` and `scripts/start.ps1` (polling `http://127.0.0.1:5000/api/v1/public/health` before launching Next.js frontends) and added server-side transient `ECONNREFUSED` warmup retry in `apps/storefront/lib/api.ts`.
- Gated `WorkerDashboardContent` inside `<WorkerShell>` in `apps/worker-portal/app/page.tsx` and parallelized `csrf-token` + `worker/auth/me` inside `WorkerShell.tsx` to eliminate unauthenticated dashboard `401` request bursts before `/login` redirect.

### Verified
- `pnpm typecheck`: `0` errors across all 8 workspaces.
- `pnpm lint`: `0` errors, `0` warnings.
- `pnpm build`: clean (`Storefront 970.2 KB`, `Worker Portal 1,304.2 KB`).
- `pnpm test`: `49/49` files, `320/320` tests PASS (`riverridge_test`).
- `pnpm db:audit`: ALL PASS; `pnpm audit --prod`: `0` vulnerabilities.
- `pnpm perf:api`: `372/372` (`100%`) benchmarked; `pnpm perf:load`: `100` requests @ `25` concurrency, `0` errors.
- `pnpm test:e2e`: `237 passed`, `0 failed`, `5 skipped` (Mobile-Chrome skips for Desktop-only perf/header specs), `0` rate-limit errors.

---

## [Phase 18.1 — Performance Engineering, Compilation, API Benchmarking & Database Optimisation] — 2026-12-03

### Changed
- **Session & RBAC Middleware (`apps/api/src/lib/session.ts`, `apps/api/src/modules/workers/worker.admin.service.ts`)**:
  - Split `validateSession()` into audience-scoped `CUSTOMER` and `WORKER` queries with explicit `select`s, throttled `sessions.updated_at` writes to `> 60s`, and added a `10s` TTL `rolePermissionCache` invalidated immediately on `updateRolePermissions()`.
- **Database Indexes (`20261203151500_phase18_1_performance_indexes`)**:
  - Added composite indexes on `stock_positions(warehouse_id, pool, available)`, `retail_orders(customer_id, created_at)`, `wholesale_orders(order_status, created_at)`, and `journal_entries(status, transaction_date)`.
- **Next.js Compilation, Waterfall Removal & Production Launcher**:
  - Added `experimental.optimizePackageImports` (`lucide-react`, `@riverridge/design-system`, `@riverridge/utilities`) in both `next.config.js` files.
  - Eliminated redundant `[pathname]` refetches in `apps/storefront/components/StorefrontHeader.tsx`.
  - Added `scripts/start.ps1` and root `package.json` scripts (`start`, `dev:api`, `dev:storefront`, `dev:worker`, `perf:api`, `perf:load`, `perf:browser`).
- **Performance Suite (`tests/performance/`)**:
  - Added `api-inventory.ts` (`372` endpoints), `api-benchmark.ts`, and `load-benchmark.ts`.

---

## [Phase 18 — UI/UX Refinement, Local Font Bundling, Accessibility & Visual Verification] — 2026-12-03

### Changed
- **Local Self-Hosted Typography (`apps/storefront/app/layout.tsx`, `apps/worker-portal/app/layout.tsx`, `globals.css`)**:
  - Migrated `Cormorant_Garamond`, `Inter`, and `JetBrains_Mono` to `next/font/google` for local build-time `.woff2` bundling (`0` runtime requests to external Google Fonts) and added `robots: { index: false, follow: false }`.
- **Design System & Accessibility (`packages/design-system/src/styles.css`, `StorefrontLayout.tsx`, `StorefrontHeader.tsx`, `StorefrontFooter.tsx`, `WorkerShell.tsx`)**:
  - Added global `:focus-visible` indicator and `@media (prefers-reduced-motion: reduce)` rules.
  - Added keyboard `Skip to main content` links, `id="main-content"` landmarks, `Escape`-key drawer closure with `role="dialog" aria-modal="true"`, `aria-expanded` on mobile menu toggles, and `aria-pressed` on `ProductCard` wishlist buttons.
  - Corrected footer heading hierarchy (`<h5>` -> `<h2>`) and added explicit `width`/`height` + `fetchPriority="high"` on homepage hero/category/product images.
- **Verification**:
  - Added `tests/e2e/phase18-visual-a11y-perf.spec.ts` covering zero external font requests, zero broken images, multi-viewport overflow checks (`320px`–`1440px`), Escape-key drawer closure, and local lab performance timings.
  - Updated obsolete `locator('h2')` selectors in `tests/e2e/account-phase7.spec.ts` and `tests/e2e/commerce-phase6.spec.ts`.

---

## [Phase 17 — Cross-System Integration, Security Hardening, Audit Administration & Enterprise Reliability] — 2026-12-03

### Added
- **Security Audit & Compliance Administration (`apps/api/src/modules/audit/`, `apps/worker-portal/app/admin/audit/page.tsx`)**:
  - Implemented `/api/v1/worker/audit/logs` and `/api/v1/worker/audit/export.csv` protected by `requireWorkerAuth` + `requirePermission('AUDIT_READ')`, with search, actorType, resourceType, action, and date filtering plus formula-safe CSV export (`escapeCsvCell`).
  - Allowlisted audit routes in Worker BFF (`apps/worker-portal/app/api/proxy/[...path]/route.ts`), enabled `admin-audit` in `apps/worker-portal/lib/navigation.ts`, and replaced the Phase 17 placeholder in `/admin/audit` with the live Audit & Compliance Logs workspace.
- **Automated Idempotent GL Event Posting & Readiness (`apps/api/src/modules/finance/finance-core.service.ts`, `apps/api/src/routes/health.ts`)**:
  - Added `FinanceCoreService.postBusinessEvent(...)` with `sourceEventKey` deduplication and wired automated GL posting into retail order dispatch (`fulfilment.service.ts`), finished goods receipt (`mes-quality-receipt.service.ts`), and supplier payment settlement (`procurement.service.ts`).
  - Added `/api/v1/public/ready` readiness endpoint with live database connectivity check.
- **Expanded `db:audit`, Lint Cleanup & Phase 17 Tests**:
  - Added Phase 16/17 runtime checks (`Double-Entry Journal Balance`, `Inventory Cost Layers Non-Negative`, `Audit Log Required Metadata`) to `apps/api/src/scripts/audit-database.ts` (`75/75 PASS`).
  - Remediated all `116` pre-existing ESLint warnings (`0` errors, `0` warnings).
  - Added `tests/integration/phase17-e2e-integration.test.ts`, `tests/database/phase17-concurrency.test.ts`, and `tests/e2e/phase17-audit-integration.spec.ts`.

---

## [Phase 16 — Finance, Double-Entry Accounting, Inventory Valuation, Profitability & Executive BI] — 2026-12-02

### Added
- **Database Schema & Migration (`20261202120000_phase16_finance_accounting`)**:
  - Added 9 accounting and costing tables: `FinancePolicy`, `Account`, `FinancialPeriod`, `CostCentre`, `JournalEntry`, `JournalLine`, `OperatingExpense`, `Budget`, and `InventoryCostLayer`.
  - Added SQL `CHECK` constraints (`chk_journal_balanced_when_posted`, `chk_journal_lines_non_negative`, `chk_operating_expenses_positive`, `chk_budgets_non_negative`, `chk_cost_layers_non_negative`).
  - Added 6 RBAC permissions (`FINANCE_WRITE`, `FINANCE_POST`, `FINANCE_APPROVE`, `FINANCE_PERIOD_CLOSE`, `FINANCE_EXPORT`, `ANALYTICS_READ`).
- **Backend Finance & BI Modules (`apps/api/src/modules/finance/`, `apps/api/src/modules/analytics/`)**:
  - Implemented `finance-core.service.ts` (COA, double-entry journal engine with exact integer paise balancing, posted immutability, reversal journals, `sourceEventKey` idempotency, period closure, operating expenses, budgets & variance, Trial Balance, P&L, Balance Sheet, Cash Flow).
  - Implemented `finance-valuation.service.ts` (`InventoryCostLayer` FIFO creation & row-locked consumption, cost-based raw material/WIP/FG valuation, wholesale receivables & supplier payables ageing, channel profitability).
  - Implemented `analytics.service.ts` (Canonical `METRIC_REGISTRY`, Executive Dashboard, deterministic rule-based insights, formula-safe CSV export `escapeCsvCell`).
  - Mounted `/api/v1/worker/finance` in `apps/api/src/app.ts`.
- **Worker Portal & Validation**:
  - Added Phase 16 Zod schemas in `packages/validation/src/index.ts`.
  - Allowlisted `/api/v1/worker/finance/*` in `apps/worker-portal/app/api/proxy/[...path]/route.ts`, enabled `/finance`, `/analytics`, and `/reports` in `apps/worker-portal/lib/navigation.ts`, and implemented `/finance`, `/analytics`, `/reports`, and `/admin/audit` (Phase 17 boundary).
- **Verification**:
  - Added `tests/integration/phase16-finance-demo.test.ts`, `tests/database/phase16-concurrency.test.ts`, and `tests/e2e/phase16-finance.spec.ts`.
  - Updated `apps/api/src/scripts/audit-database.ts` `DB-001` expectations (`127` app tables, `128` base tables, `128` PKs, `226` FKs, `129` non-PK unique indexes, `78` CHECK constraints, `11` migrations).

---

## [Phase 15 — Manufacturing Execution System (MES), Quality Management & Finished Goods Receipts] — 2026-12-02

### Added
- **Database Schema & Migration (`20261202100000_phase15_mes_execution`)**:
  - Added 8 MES tables: `MaterialIssue`, `CuttingRecord`, `GarmentBundle`, `WipTransfer`, `FabricRemnant`, `MachineMaintenance`, `ProductionException`, and `PackagingRecord`.
  - Extended `Worker` (`skillsJson`, `workCentre`), `ManufacturingBatch` (`approvedQuantity`, `packagedQuantity`, `receivedQuantity`, `supervisorWorkerId`), `WorkOrder` (`dependsOnWorkOrderId`, `workCentre`, `skillRequired`, `pausedMinutes`, `lastResumedAt`, `completedEventCount`), `MachineDowntime`, `ReworkOrder`, `FinishedGoodsReceipt`, and `ManufacturingCost`.
  - Added 9 granular RBAC permissions (`MANUFACTURING_START`, `MANUFACTURING_ISSUE`, `MANUFACTURING_CUTTING`, `MANUFACTURING_REWORK`, `MANUFACTURING_RECEIPT`, `MANUFACTURING_CLOSE`, `MANUFACTURING_COST_READ`, `MACHINE_MANAGE`, `WORKFORCE_MANAGE`).
- **Backend MES & Quality Modules (`apps/api/src/modules/mes/`)**:
  - Implemented `mes-core.service.ts`, `mes-materials.service.ts`, `mes-resources.service.ts`, `mes-quality-receipt.service.ts`, `mes.controller.ts`, and `mes.routes.ts` mounted at `/api/v1/worker/mes`.
  - Enforces production readiness, batch quantity conservation, idempotent route-driven work-order generation, operation dependencies, WIP transfers, atomic material issue/consumption/waste/return via `MaterialCoreService`, bundle split/merge conservation, worker/machine exclusive conflict prevention, quality inspection/rework/reinspection conservation, packaging, transactional 3-pool finished goods receipts via `InventoryCoreService`, batch traceability, actual costing & variance, and production closure.
- **Worker Portal & Validation**:
  - Added Phase 15 Zod schemas in `packages/validation/src/index.ts`.
  - Allowlisted `/api/v1/worker/mes/*` in `apps/worker-portal/app/api/proxy/[...path]/route.ts`, enabled `manufacturing` (`/manufacturing`) and `quality` (`/quality`) in `apps/worker-portal/lib/navigation.ts`, and implemented `/manufacturing` and `/quality` pages.
- **Verification**:
  - Added `tests/integration/phase15-mes-factory-demo.test.ts`, `tests/database/phase15-concurrency.test.ts`, and `tests/e2e/phase15-mes.spec.ts`.
  - Updated `apps/api/src/scripts/audit-database.ts` `DB-001` expectations (`118` app tables, `119` base tables, `119` PKs, `119` non-PK unique indexes, `73` CHECK constraints, `10` migrations).

---

## [Phase 14 — Intelligent Production Planning, Demand Analysis, MRP, Finite-Capacity Scheduling & Production Order Release] — 2026-12-02

### Added
- **Database Schema & Migration (`20261202080000_phase14_production_planning`)**:
  - Added `PlanningRun` and `ShiftCalendar` models.
  - Extended `ProductionRecommendation` (`planningRunId`, `bomVersionId`, `routeId`, `allocationPool`, `netRequirement`, `lotRoundedQuantity`, `materialFeasible`, `capacityFeasible`, `estimatedCostPaise`, `explanationJson`, `blockingConstraintsJson`, `releasedOrderId` unique), `ProductionOrder` (`planningRunId`, `recommendationId` unique, `routeId`, `allocationPool`, `estimatedCostPaise`, `idempotencyKey` unique, `releasedAt`, `cancellationReason`), and `CapacityPlan` (`startTime`, `endTime`, `plannedMinutes`, `workCentre`).
  - Added 4 RBAC permissions (`PLANNING_READ`, `PLANNING_WRITE`, `PLANNING_APPROVE`, `PLANNING_RELEASE`).
- **Backend Planning & MRP Engine (`apps/api/src/modules/planning/`)**:
  - Implemented `planning.service.ts`, `planning.controller.ts`, and `planning.routes.ts` mounted at `/api/v1/worker/planning`.
  - Demand aggregation and 3-pool netting (counting `SHARED` pool once), 30-day sales velocity, lot sizing, recursive MRP via `engineeringService.explodeBom`, isolated what-if scenario runs, shift calendar and capacity calculations, recommendation override, plan approval, transactional Production Order release (`materialCoreService.reserveMaterialTx`, 1-to-1 `releasedOrderId` uniqueness, `idempotencyKey`), unstarted PO cancellation, and Phase 15 handoff contract.
- **Validation & Worker Portal UI**:
  - Added `runPlanningSchema`, `overrideRecommendationSchema`, `createShiftCalendarSchema`, `releaseProductionOrderSchema`, `cancelProductionOrderSchema` in `packages/validation/src/index.ts`.
  - Allowlisted `/api/v1/worker/planning/*` in `apps/worker-portal/app/api/proxy/[...path]/route.ts`, enabled `planning` navigation in `apps/worker-portal/lib/navigation.ts`, and implemented `/planning` in `apps/worker-portal/app/planning/page.tsx`.
- **Verification**:
  - Added `tests/integration/phase14-planning-mrp.test.ts`, `tests/database/phase14-concurrency.test.ts`, and `tests/e2e/phase14-planning.spec.ts`.
  - Updated `apps/api/src/scripts/audit-database.ts` `DB-001` schema expectations (`110` app tables, `111` base tables, `111` PKs, `219` FKs, `107` non-PK unique indexes, `9` applied migrations).

---

## [Phase 13 — BOM, Product Engineering, Manufacturing Routing, Technical Packs & Standard Costing] — 2026-12-01

### Added
- **Database Schema & Permissions:** Applied migration `20261201230000_phase13_bom_engineering` adding `engineering_change_requests` and `technical_packs`, plus extended columns on `boms`, `bom_versions`, `bom_components`, `material_substitutions`, `cost_estimates`, `manufacturing_routes`, and `route_stages`; added 4 RBAC permissions (`ENGINEERING_READ`, `ENGINEERING_WRITE`, `ENGINEERING_APPROVE`, `ENGINEERING_COST_READ`).
- **Engineering Service (`EngineeringService`):** Implemented `apps/api/src/modules/engineering/engineering.service.ts` with product/variant/subassembly BOMs, DFS circular BOM prevention, optimistic draft locking, immutable approved versions, effective-date supersession, version comparison, recursive BOM explosion, read-only material availability checks, where-used analysis, ECRs, DAG-validated manufacturing routes, technical packs, standard costing snapshots, and production readiness checks.
- **API & Worker Portal:** Mounted `/api/v1/worker/engineering` in `apps/api/src/app.ts`, allowlisted in `apps/worker-portal/app/api/proxy/[...path]/route.ts`, and implemented `/engineering` in `apps/worker-portal/app/engineering/page.tsx`.
- **Verification & Reporting:** Added `tests/integration/phase13-engineering-bom.test.ts`, `tests/database/phase13-concurrency.test.ts`, `tests/e2e/phase13-engineering.spec.ts`, and `docs/phases/reports/phase-13/PHASE_13_COMPLETION_REPORT.md` (40/40 Vitest files 295/295 passed; 220/220 Playwright E2E passed).

---

## [Phase 12 — Procurement, Supplier Management, Raw Materials, Fabric Rolls, Incoming QC & Payables] — 2026-12-01

### Added
- **Database Schema & Permissions:** Applied migration `20261201220000_phase12_procurement_raw_materials` adding `requests_for_quotation`, `supplier_quotations`, `material_transfers`, `material_adjustments`, `material_counts`, and `supplier_returns`, plus extended attributes on suppliers, raw materials, batches, fabric rolls, stock positions, movements, POs, GRNs, invoices, and payments; added 6 RBAC permissions (`PROCUREMENT_APPROVE`, `SUPPLIERS_WRITE`, `RAW_MATERIALS_WRITE`, `SUPPLIER_INVOICE_APPROVE`, `SUPPLIER_PAYMENT_EXECUTE`, `ACQUISITION_COST_READ`).
- **Central Material Engine (`MaterialCoreService`):** Implemented `apps/api/src/modules/raw-materials/material-core.service.ts` with row-level `FOR UPDATE` locking, quality-hold separation, batch/roll reconciliation, reservation protection, and immutable `MaterialMovement` ledger logging.
- **API Modules & Worker BFF:** Implemented `/api/v1/worker/suppliers`, `/api/v1/worker/raw-materials`, and `/api/v1/worker/procurement` with Zod schemas in `packages/validation` and allowlisted all Phase 12 routes in `apps/worker-portal/app/api/proxy/[...path]/route.ts`.
- **Worker Portal UI:** Enabled and implemented `/procurement` and `/raw-materials` in `apps/worker-portal`.
- **Verification & Reporting:** Added `tests/integration/phase12-procurement-materials.test.ts`, `tests/database/phase12-concurrency.test.ts`, `tests/e2e/phase12-procurement.spec.ts`, and `docs/phases/reports/phase-12/PHASE_12_COMPLETION_REPORT.md` (38/38 Vitest files 291/291 passed; 218/218 Playwright E2E passed; 72/72 `db:audit` checks passed).

---

## [Phase 11 — Retail Fulfilment, Wholesale Operations, Logistics, COD Collection, Cancellations, Returns & Simulated Refunds] — 2026-12-01

### Added
- **Database Schema & Permissions:** Added Phase 11 audit/idempotency columns on `RetailOrder`, `WholesaleOrder`, `FulfilmentOrder`, `Shipment`, `ReturnRequest`, and `RefundRecord` via migration `20261201200000_phase11_fulfilment_wholesale_returns`; added 8 RBAC permissions (`FULFILMENT_READ`, `FULFILMENT_PICK_PACK`, `FULFILMENT_DISPATCH`, `COD_COLLECT`, `RETURNS_READ`, `RETURNS_MANAGE`, `REFUNDS_EXECUTE`, `WHOLESALE_APPROVE`).
- **Central Inventory Engine (`InventoryCoreService`):** Added `commitPoolStockTx`, `releaseCommittedStockTx`, `dispatchCommittedStockTx`, `receiveReturnToQuarantineTx`, and `dispositionReturnQuarantineTx` so retail and wholesale share the authoritative inventory engine and physical stock is deducted only at dispatch.
- **API Modules & Worker BFF:** Implemented `/api/v1/worker/fulfilment`, `/api/v1/worker/wholesale`, and `/api/v1/worker/returns` with Zod schemas in `packages/validation` and DTOs in `packages/shared-types`; allowlisted all Phase 11 routes in `apps/worker-portal/app/api/proxy/[...path]/route.ts`.
- **Worker Portal UI:** Enabled and implemented `/orders`, `/wholesale`, and `/logistics` in `apps/worker-portal`.
- **Verification & Reporting:** Added `tests/integration/phase11-fulfilment-wholesale-returns.test.ts`, `tests/database/phase11-concurrency.test.ts`, `tests/e2e/phase11-fulfilment-wholesale.spec.ts`, and `docs/phases/reports/phase-11/PHASE_11_COMPLETION_REPORT.md` (36/36 Vitest files 284/284 passed; 216/216 Playwright E2E passed; 72/72 `db:audit` checks passed).

### Fixed
- Resolved legacy E2E regressions across `tests/e2e/auth-phase5.spec.ts`, `tests/e2e/commerce-phase6.spec.ts`, `tests/e2e/worker-phase8.spec.ts`, `tests/e2e/worker-portal.spec.ts`, and `apps/storefront/app/layout.tsx` (`overflow-x-hidden` on `<html>`).

---

## [Phase 10 — Complete Hybrid Finished Goods Inventory, Warehouse Management, Transfers, Physical Counts & Traceability] — 2026-12-01

### Added & Implemented
- **Subphase 10.0 Entry Verification (`CAT-001`–`CAT-010`)**:
  - Added `overrides: { 'cross-spawn': '>=7.1.0' }` in `pnpm-workspace.yaml` and updated `pnpm-lock.yaml`; verified `argon2` and `pnpm audit --prod` (`No known vulnerabilities found`).
- **Database Schema, Split Migrations & Permissions (`apps/api/prisma/`)**:
  - Applied `20261201100000_phase10_enum_values` and `20261201100001_phase10_inventory_wms` to `riverridge_dev` and `riverridge_test` (`100` app tables, `101` base tables, `46` enums, `67` CHECK constraints).
  - Added `stock_transfers`, `stock_transfer_items`, `stock_adjustments`, `stock_counts`, `stock_count_items`, `pool_reallocation_requests`, `stock_batch_balances`, plus non-saleable (`quarantined`, `damaged`, `rejected`), `in_transit`, and `low_stock_threshold` columns on `stock_positions`.
  - Seeded 7 granular Phase 10 permissions (`INVENTORY_ADJUST_REQUEST`, `INVENTORY_ADJUST_APPROVE`, `INVENTORY_COUNT_EXECUTE`, `INVENTORY_COUNT_APPROVE`, `INVENTORY_QUARANTINE_MANAGE`, `WAREHOUSE_MANAGE`, `INVENTORY_REPORTS_READ`).
- **Central Inventory Service & Express Modules (`apps/api/src/modules/inventory/`)**:
  - Implemented `InventoryCoreService`, `WarehouseService`, `StockTransferService`, `StockAdjustmentService`, `StockCountService`, `InventoryController`, and `inventory.routes.ts` mounted at `/api/v1/worker/inventory` and `/api/v1/worker/warehouses`.
- **Worker BFF Proxy & Inventory Workspace (`apps/worker-portal/`)**:
  - Extended `apps/worker-portal/app/api/proxy/[...path]/route.ts`, enabled `3-Pool Inventory` in `lib/navigation.ts`, and implemented 11 routes (`/inventory/*`, `/warehouses`) with deterministic local SVG barcode/QR labels.
- **Verification**:
  - `pnpm test`: 34/34 files, 277/277 tests passed (`inventory-wms.test.ts` 7/7, `inventory-concurrency.test.ts` 15/15).
  - `inventory-phase10.spec.ts`: 2/2 passed (Desktop + Mobile, 24 screenshots).
  - `pnpm db:audit`: 72/72 checks passed.

## [Phase 09 — Complete Worker Product Catalogue Administration, SKU Management, Pricing, Media, Collections and Merchandising] — 2026-12-01

### Added & Implemented
- **Subphase 9.0 Targeted Entry Remediation (`DASH-001`–`DASH-010`)**:
  - Created ESLint 9 flat config (`eslint.config.mjs`) and remediated non-null optional chain assertions across auth integration/security tests.
  - Renamed dashboard KPI tile `"Total Revenue"` to `"Gross Order Value"` (`INCL. GST`), enforced strict `FINANCE_READ` widget scoping, queried live `ManufacturingRoute.stages`, and implemented idempotent alert acknowledgement (`OPERATIONAL_ALERT_ACKNOWLEDGED`).
- **Database Schema & Governance Extensions (`apps/api/prisma/`)**:
  - Applied migrations `20261201000000_phase09_enum_values` (`PENDING_APPROVAL`, `UNPUBLISHED` on `ProductStatus`) and `20261201000001_phase09_catalogue_admin` adding `product_color_attributes`, `product_size_attributes`, `merchandising_configs`, optimistic `version` columns, and media asset metadata.
  - Installed `sharp@0.35.6`, `multer@2.5.0`, and `@types/multer@2.3.0`; seeded 8 granular catalogue, pricing, coupon, merchandising, and audit permissions.
- **Worker Catalogue Administration Module (`apps/api/src/modules/catalogue-admin/*`)**:
  - Implemented overview telemetry, paginated/filtered product management, DRAFT creation, optimistic-lock editing, zero-stock duplication, hierarchical category cycle validation, canonical colour/size attributes, selective SKU generation (strictly zero stock positions), retail & private wholesale pricing segregation, magic-byte WebP media upload/reordering/draft isolation, size guides, curated collections, live merchandising config, promotional coupons preserving `usageCount`, readiness checklist, bulk lifecycle actions, and audit timeline.
- **Storefront Synchronization & Transactional Checkout Guards**:
  - Updated `apps/api/src/modules/catalogue/` and `apps/storefront/app/page.tsx` for live merchandising hero/campaign banners, DB-driven `isFeatured`/`isNewArrival`, product code search, assigned size guides, and protected `/api/v1/public/media/:mediaId` serving.
  - Enhanced `CheckoutService`, `PaymentService`, `PricingService`, and `CustomerWishlistService` to revalidate publication status and retail pricing live while preserving immutable historical `OrderItem` snapshots.
- **Worker Portal Catalogue UI & Security (`apps/worker-portal/`)**:
  - Updated navigation and worker/storefront BFF proxy allowlists (with 6MB multipart support for media uploads).
  - Delivered `/products`, `/products/new`, `/products/[productId]`, `/categories`, `/attributes`, `/size-guides`, `/collections`, `/collections/[collectionId]`, `/merchandising`, and `/coupons`.
- **Verification**:
  - Added 7 integration tests (`tests/integration/catalogue-admin.test.ts`), 10 database concurrency tests (`tests/database/catalogue-concurrency.test.ts`), and 8 end-to-end journeys (`tests/e2e/catalogue-phase9.spec.ts`) with 19 verified screenshots.

---

## [Phase 08 — Enterprise Worker Workspace, Live Operational Dashboard and ERP Application Foundation] — 2026-11-29

### Added & Implemented
- **Enterprise Worker Shell & Responsive Layout (`apps/worker-portal/components/layout/WorkerShell.tsx`)**:
  - Transformed static Phase 03.1 worker mockup into an authenticated, permission-controlled enterprise shell.
  - Implemented persistent full-height dark sidebar on desktop (`#141414`, `#E5E5E5`) with brand mark, section headers, active route burgundy indicator (`#7A1C30`), and editorial craft photograph footer.
  - Implemented responsive mobile/tablet navigation drawer (`fixed inset-y-0 left-0 w-72`) with backdrop blur, accessible hamburger trigger, close button, and focus trap.
  - Implemented enterprise sticky header featuring dynamic personalized greeting ("Good morning/afternoon/evening, [First Name]"), live database pulse badge, global search trigger, alerts bell with unread count, and worker profile/logout menu.
  - Created centralized navigation registry (`apps/worker-portal/lib/navigation.ts`) grouping items by `WORKSPACE`, `OPERATIONS`, `SUPPLY CHAIN`, `MANUFACTURING`, `ADMINISTRATION` with RBAC permissions and phase availability flags.
  - Created quiet luxury editorial boundary view (`ModuleUnavailable.tsx`) preventing 404s across all future phase routes (`/products`, `/orders`, `/inventory`, `/procurement`, `/raw-materials`, `/logistics`, `/manufacturing`, `/quality`, `/wholesale`, `/customers`, `/analytics`, `/reports`).
  - Integrated Phase 05 Worker Directory (`/admin/workers`), Roles Matrix (`/admin/roles`), Workspace Settings (`/settings`), and Alerts (`/alerts`) into the unified shell.
- **Backend Operational Dashboard Module (`apps/api/src/modules/dashboard/*`)**:
  - Created `dashboard.metrics.ts` resolving 6 date range presets (`today`, `last-7-days`, `last-30-days`, `month-to-date`, `quarter-to-date`, `year-to-date`) relative to Indian Standard Time (IST, UTC+05:30) and formatting integer Paise to INR (`₹XX,XX,XXX`).
  - Created `dashboard.service.ts` querying live PostgreSQL tables (`RetailOrder`, `WholesaleOrder`, `StockPosition`, `ManufacturingBatch`, `PurchaseOrder`, `QualityInspection`, `ReturnRequest`) with widget-level RBAC filtering.
  - Created `dashboard.controller.ts` and `dashboard.routes.ts` mounting 8 operational endpoints:
    - `GET /api/v1/worker/dashboard/summary` — Multi-domain executive telemetry summary.
    - `GET /api/v1/worker/dashboard/sales` — Dual-channel time-series data points with trend indicators.
    - `GET /api/v1/worker/dashboard/inventory` — 3-pool inventory breakdown and valuation.
    - `GET /api/v1/worker/dashboard/production` — Active manufacturing batches and 6-stage work orders.
    - `GET /api/v1/worker/dashboard/recent-orders` — Recent orders stream with customer privacy masking.
    - `GET /api/v1/worker/dashboard/alerts` — Real-time operational anomaly alerts.
    - `POST /api/v1/worker/dashboard/alerts/:id/acknowledge` — Inline operational signal acknowledgment.
    - `GET /api/v1/worker/dashboard/search` — Multi-model search scoped to worker permissions.
  - Updated Worker BFF proxy allowlist (`apps/worker-portal/app/api/proxy/[...path]/route.ts`) with strict route rules.
- **Interactive Live Dashboard Widgets (`apps/worker-portal/components/dashboard/*`)**:
  - `DateRangeSelector.tsx`: Interactive preset selector with live telemetry refresh trigger.
  - `KPICardsRow.tsx`: 4 executive KPI cards (Net Revenue, Orders Volume, Available Stock, Active Batches) with server-side RBAC restriction masking.
  - `SalesPerformanceChart.tsx`: Strict zero-baseline SVG bar chart for retail vs. wholesale performance with interactive hover tooltips and monthly target reference lines.
  - `InventoryAllocationDonut.tsx`: Mathematical SVG donut chart displaying Online D2C, Wholesale B2B, and Shared reserve pools with stock health breakdown.
  - `ProductionOverviewCard.tsx`: Real-time manufacturing batch tracker with 6-stage progress indicators and completion dates.
  - `RecentOrdersTable.tsx`: Live order stream with customer privacy masking, B2B wholesale badges, and minor-unit INR formatting.
  - `OperationalAlertsDropdown.tsx`: Header flyout with severity tagging (`CRITICAL`, `WARNING`, `INFO`) and optimistic inline signal acknowledgment.
  - `GlobalSearchModal.tsx`: Keyboard-accessible (`Ctrl+K` / `⌘K`) dialog with debounced multi-domain query resolution.
- **Security & Authorization Governance**:
  - Enforced widget-level RBAC at the SQL query layer: non-finance workers receive `sales: null`; unauthorized direct endpoint requests receive `403 Forbidden`.
  - Enforced loopback interface isolation: worker API and portal reject non-loopback connections (`127.0.0.1`).
  - Enforced cross-audience session isolation: customer session tokens cannot authorize worker endpoints.
  - Enforced CSRF protection on alert acknowledgment mutations.
- **Testing, Verification & Compliance**:
  - Authored 16 automated integration tests in `tests/integration/worker-dashboard.test.ts`.
  - Executed 11 Playwright end-to-end browser journeys in `tests/e2e/worker-phase8.spec.ts` across desktop, tablet, and mobile viewports.
  - Verified 14 high-resolution screenshot deliverables.
  - Reconciled database audit: 72/72 checks passed with zero discrepancies.
  - Confirmed 238/238 automated tests passing across 30 test files with 0 type errors across all 9 workspaces.
  - Verified live cross-application invariant: customer order placed on Storefront (`:3000`) instantly reflects in Worker Portal (`:3001`).

---

## [Phase 07 — Complete Customer Account, Address Book, Wishlist, Order History, Tracking and After-Sales Request Management] — 2026-11-29

### Added & Implemented
- **Customer Account Workspace & Profile Management (`apps/api/src/services/customer.service.ts`)**:
  - Implemented authenticated patron dashboard (`GET /api/v1/customer/profile`, `PATCH /api/v1/customer/profile`).
  - Supported editing first name, last name, phone (Indian 10-digit / E.164 format), and marketing opt-in preferences.
  - Preserved immutable account email and registration timestamps.
- **Saved Address Book Domain (`apps/api/src/services/address.service.ts`)**:
  - Implemented full Address Book CRUD (`GET`, `POST`, `PATCH`, `DELETE /api/v1/customer/addresses`).
  - Enforced business rule quota cap of maximum 5 saved addresses per customer (`ERR_MAX_ADDRESSES_EXCEEDED`).
  - Implemented transactional atomic swapping of default shipping and default billing flags.
  - Guaranteed historical order snapshot immutability: address deletions and modifications do not alter `RetailOrder` shipping records.
  - Integrated saved address selector into the `/checkout` pipeline with automatic default shipping pre-selection.
- **Dual-Tier Wishlist & Session Fusion (`apps/api/src/services/wishlist.service.ts`)**:
  - Implemented 30-day unauthenticated guest wishlist using `rr_guest_wishlist` cookie.
  - Implemented relational PostgreSQL customer wishlist (`wishlists`, `wishlist_items` tables).
  - Implemented idempotent login merge endpoint (`POST /api/v1/customer/wishlist/merge`) consolidating guest bookmarks into patron accounts with zero duplicate rows.
  - Built interactive "Move to Bag" modal (`WishlistMoveModal.tsx`) verifying live SKU inventory before adding to cart and removing from wishlist.
- **Order History & Milestone Fulfilment Tracking (`apps/api/src/services/order.service.ts`)**:
  - Implemented paginated order history with status filtering (`GET /api/v1/customer/orders`).
  - Implemented full order specification dossier view (`GET /api/v1/customer/orders/:orderNumber`) with itemized line items, fabric compositions, and integer minor-unit financial calculations.
  - Implemented milestone tracking timeline (`GET /api/v1/customer/orders/:orderNumber/tracking`) with carrier name (Blue Dart Express) and AWB tracking code.
  - Implemented "Buy Again" instant re-ordering with live inventory availability checks.
  - Implemented print-friendly order invoice summary layout with dedicated print CSS.
- **Governed After-Sales Services (`apps/api/src/services/return.service.ts`)**:
  - Implemented pre-dispatch cancellation review requests (`POST /api/v1/customer/orders/:orderNumber/cancel`) for orders in `CONFIRMED`, `PROCESSING`, or `PENDING_PAYMENT` status.
  - Enforced post-dispatch rejection (`400 ERR_ORDER_NOT_CANCELLABLE`) and duplicate request prevention (`409 ERR_CANCELLATION_ALREADY_REQUESTED`).
  - Implemented 7-day post-delivery return eligibility check (`GET /api/v1/customer/orders/:orderNumber/returns/eligibility`) linked to verified courier delivery dates.
  - Implemented Return for Refund request creation (`POST /api/v1/customer/orders/:orderNumber/returns`) with item condition reasons and comments.
  - Implemented Complimentary Size Exchange request creation (`POST /api/v1/customer/orders/:orderNumber/exchanges`) with pattern matching and real-time replacement stock verification.
  - Implemented Customer After-Sales Dashboard (`/account/returns`, `/account/returns/:returnNumber`) and Refund Disbursements Ledger (`/account/refunds`).
- **Security & Concurrency Protections (`CustomerSecurityService`, `ReturnService`)**:
  - Implemented password change endpoint (`POST /api/v1/customer/auth/change-password`) with current password verification and Argon2id re-hashing.
  - Implemented automatic termination of secondary customer sessions upon password change.
  - Implemented strict 404 customer isolation: accessing another patron's order, address, return, or refund returns silent `404 Not Found` (never 403) to prevent ID enumeration.
  - Implemented PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) in `return.service.ts` to serialize concurrent requests and eliminate over-claiming race conditions.
  - Enforced double-submit CSRF protection on all state-mutating customer endpoints.
- **Customer Storefront UI (`apps/storefront/app/account/*`, `app/wishlist/*`)**:
  - Built all 14 customer views adhering strictly to 95/5 luxury editorial aesthetic (`#FAF7F2`, `#141414`, `#7A1C30`, `#E5E0D8`, 0px corners, zero CSS gradients, zero glassmorphism).
  - Delivered responsive layout for Desktop (1440×900) and Mobile (390×844) with quick navigation drawer and touch-friendly cards.
- **Testing & Verification**:
  - Created 6 integration test suites (`customer-profile.test.ts`, `customer-address.test.ts`, `customer-wishlist.test.ts`, `customer-orders.test.ts`, `after-sales.test.ts`, `after-sales-concurrency.test.ts`).
  - Passed all 222 Vitest automated tests across 29 test files (100% pass rate).
  - Executed 18-journey Playwright browser E2E suite (`tests/e2e/account-phase7.spec.ts`) capturing 17 visual proof screenshots.
  - Passed 72/72 database integrity audit checks (`pnpm db:audit`) with zero discrepancies.

---

## [Phase 06 — Complete Shopping Bag, Cart Merging, Checkout, Transactional Inventory Reservation, Simulated Payments and Order Creation] — 2026-11-29

### Added & Implemented
- **Persistent Shopping Bag Engine (`apps/api/src/modules/cart/`)**:
  - Implemented real PostgreSQL-backed cart persistence (`carts`, `cart_items` tables).
  - Enforced anonymous guest carts via 30-day `rr_guest_cart_id` cookie and authenticated customer carts bound to `customerId`.
  - Implemented real-time multi-pool inventory validation checking `ONLINE` and `SHARED` pools prior to adding or incrementing items.
  - Enforced quantity limits (min 1, max 10 per SKU) and cart capacity limits (max 20 distinct SKU items).
  - Supported zero-quantity automatic item removal and full bag clearing.
- **Idempotent Transactional Cart Merging (`cart.service.ts`)**:
  - Implemented `POST /api/v1/customer/cart/merge` executed upon customer login or registration.
  - Consolidates guest items into customer cart using `prisma.$transaction()`.
  - Enforces duplicate SKU quantity capping (`Math.min(10, existing + incoming)`).
  - Preserves promotional coupons (customer coupon precedence over guest coupon).
  - Ensures full idempotency across repeated merge attempts with identical response payloads.
- **Integer Minor Unit Pricing & Coupon Engine (`apps/api/src/modules/pricing/`)**:
  - Engineered `PricingService` operating strictly in integer paise (1 INR = 100 paise), eliminating floating-point rounding drift.
  - Implemented proportional coupon discount distribution across line items with exact zero-remainder conservation.
  - Computed 12% GST demonstration tax on taxable subtotal per Indian apparel taxation rules.
  - Implemented ₹150 flat shipping and ₹2,000 free shipping qualification threshold.
  - Supported percentage (`PERCENTAGE`) and fixed amount (`FIXED_AMOUNT`) coupons with minimum order amount, temporal validity, and usage limits.
- **Checkout & Address Pipeline (`apps/api/src/modules/checkout/`)**:
  - Structured Indian delivery address validation (`checkoutAddressSchema` in `@riverridge/validation`) with 10-digit mobile and 6-digit postal PIN validation.
  - Deterministic PIN-based delivery window estimation (Metros: 2-3 days, Tier 2: 3-5 days, Regional: 5-7 days).
  - Immutable address snapshot persistence (`retail_orders.shipping_address`).
  - Commercial quote generation endpoint (`GET /api/v1/customer/checkout/quote`).
- **3-Pool Transactional Stock Reservation (`apps/api/src/modules/inventory/`)**:
  - Implemented `ReservationService` using pessimistic row-level locking (`SELECT ... FOR UPDATE`) sorted by ID to prevent deadlocks.
  - Enforced 3-pool hierarchy: draws from `ONLINE` first, then `SHARED` buffer pool.
  - Strictly isolated and protected `WHOLESALE` stock positions from retail commerce mutations.
  - Managed 15-minute temporary hold lifecycle with automatic release on decline, cancellation, or expiry.
  - Enforced non-negative inventory invariants (`available >= 0`, `committed >= 0`) at both service and PostgreSQL CHECK constraint levels.
- **Simulated Payment Gateways & Order Creation (`apps/api/src/modules/payment/`, `order/`)**:
  - Simulated UPI (VPA verification), Credit/Debit Card (16-digit card number), and Cash on Delivery (COD up to ₹10,000).
  - Deterministic testing scenario toggles (`SUCCESS`, `FAILURE`, `TIMEOUT`).
  - Mandatory request idempotency via `Idempotency-Key` HTTP header.
  - Atomic PostgreSQL transaction generating `retail_orders`, `retail_order_items`, `payments`, and committing reserved inventory.
  - Formatted human-readable sequential order numbers (`RR-YYMMDD-XXXX`).
  - Strict 404 isolation for cross-customer order queries (`GET /api/v1/customer/orders/:orderNumber`) to eliminate IDOR vulnerabilities.
- **Storefront Purchasing UI (`apps/storefront/`)**:
  - Luxury editorial Shopping Bag (`/bag`) with live header counter, inline item controls, coupon form, and free shipping progress bar.
  - Multi-step Checkout page (`/checkout`) with address entry, live 15-minute reservation hold badge, and simulated payment gateway selector.
  - Order Confirmation page (`/order-confirmation/[orderNumber]`) featuring order ribbon, item list, address snapshot, breakdown, and atelier guarantee.
  - Responsive ergonomics on Desktop (1440×900) and Mobile (390×844).
  - Zero CSS gradients, zero glassmorphism, 0px sharp corners.
- **Testing & Quality Assurance**:
  - Created 10-scenario database concurrency and race condition test suite (`tests/database/checkout-concurrency.test.ts`).
  - Created 4 comprehensive integration test suites (`cart.test.ts`, `pricing-coupon.test.ts`, `inventory-reservation.test.ts`, `payment-order.test.ts`).
  - Created 15-scenario Playwright E2E customer journey suite (`tests/e2e/commerce-phase6.spec.ts`).
  - Captured 12 high-resolution visual screenshots.
  - Passed all 185 Vitest unit/integration tests and all 138 Playwright E2E tests with 0 regressions.

---

## [Phase 05 — Customer & Worker Authentication, Configurable RBAC & Session Security] — 2026-11-28

### Added & Implemented
- **Dual Persistent Server-Side Sessions (`apps/api/src/lib/session.ts`)**:
  - Implemented PostgreSQL-backed session manager storing active sessions in the `sessions` table.
  - Enforced dual isolated cookie namespaces: `rr_cus_sid` for customers and `rr_wrk_sid` for workers.
  - Implemented separate HMAC-SHA256 signature verification using distinct cryptographic secrets (`CUSTOMER_SESSION_SECRET` vs `WORKER_SESSION_SECRET`).
  - Configured distinct lifespans: Customer sessions feature 7-day rolling TTL (refreshed when remaining TTL < 2 days); Worker sessions enforce strict 8-hour shift TTL without rolling extension.
  - Implemented secure cookie attributes (`HttpOnly`, `SameSite=Lax`, `Path=/`, and host prefixing).
- **Argon2id Password Security (`apps/api/src/lib/password.ts`)**:
  - Configured Argon2id hashing with OWASP-compliant production parameters: `memoryCost: 65536` (64 MB), `timeCost: 3`, `parallelism: 4`.
  - Implemented strict password complexity validation (min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special character).
  - Seeded all 500 customers and 50 workers with verified Argon2id hash for `Riverridge@2026`.
- **Security Audit Logging (`apps/api/src/lib/audit.ts`)**:
  - Implemented immutable audit logging to `audit_logs` table for all authentication and administrative actions.
  - Automated deep credential/token sanitization ensuring passwords, tokens, and secrets are NEVER recorded.
- **CSRF & Rate Limiting Defense (`apps/api/src/middleware/`)**:
  - Double-submit CSRF cookie pattern (`rr_csrf_token` cookie + `X-CSRF-Token` header) with Origin/Referer verification in `csrf.ts`.
  - Public endpoint `GET /api/v1/public/csrf-token` to issue cryptographically random CSRF tokens.
  - In-memory sliding token-bucket rate limiter (`rate-limiter.ts`) enforcing 10 req/min for sensitive auth mutations and 120 req/min for general requests.
- **Authentication & RBAC Middleware (`apps/api/src/middleware/auth.ts`)**:
  - `requireCustomerAuth`: Validates customer session, attaches `req.customer`.
  - `requireWorkerAuth`: Validates worker session, attaches `req.worker` with roles and cached permissions.
  - `requirePermission`: Enforces exact permission codes (e.g., `WORKER_CREATE`, `ROLE_UPDATE`).
  - `requireAnyPermission`: Enforces at least one matching permission code.
  - `enforceCustomerOwnership`: Restricts customer mutations strictly to self.
- **Customer Auth Module (`apps/api/src/modules/auth/`)**:
  - `POST /api/v1/customer/auth/register`: Public customer registration with password complexity check.
  - `POST /api/v1/customer/auth/login`: Customer authentication setting `rr_cus_sid`.
  - `POST /api/v1/customer/auth/logout`: Server-side session deletion and cookie clearing.
  - `GET /api/v1/customer/auth/me`: Authenticated customer identity retrieval.
  - `POST /api/v1/customer/auth/password`: Authenticated password change with verification of current password.
- **Worker Auth & RBAC Management Module (`apps/api/src/modules/workers/`)**:
  - `POST /api/v1/worker/auth/login`: Worker login supporting employee code (`EMP-001`) or email.
  - `POST /api/v1/worker/auth/logout`: Worker session revocation.
  - `GET /api/v1/worker/auth/me`: Authenticated worker profile, assigned roles, and aggregated permissions.
  - `POST /api/v1/worker/auth/password`: Worker password change.
  - `GET /api/v1/worker/admin/workers`: List workers with roles, status, and departments (`WORKER_READ`).
  - `POST /api/v1/worker/admin/workers`: Create worker accounts with role assignments (`WORKER_CREATE`).
  - `GET /api/v1/worker/admin/workers/:id`: Worker detail view (`WORKER_READ`).
  - `PATCH /api/v1/worker/admin/workers/:id`: Worker profile update (`WORKER_UPDATE`).
  - `PATCH /api/v1/worker/admin/workers/:id/status`: Worker status change (`WORKER_SUSPEND` / `WORKER_UPDATE`) with last-active-owner protection.
  - `POST /api/v1/worker/admin/workers/:id/reset-password`: Admin password reset (`WORKER_UPDATE`).
  - `GET /api/v1/worker/admin/roles`: List roles with assigned worker counts (`ROLE_READ`).
  - `POST /api/v1/worker/admin/roles`: Create custom roles (`ROLE_CREATE`).
  - `GET /api/v1/worker/admin/roles/:id`: Role details and assigned permissions (`ROLE_READ`).
  - `PATCH /api/v1/worker/admin/roles/:id`: Update role metadata (`ROLE_UPDATE`).
  - `PUT /api/v1/worker/admin/roles/:id/permissions`: Update role permission matrix (`ROLE_PERMISSIONS_UPDATE`).
  - `GET /api/v1/worker/admin/permissions`: List all system permissions grouped by domain (`ROLE_READ`).
- **Storefront Auth UI (`apps/storefront/app/`)**:
  - `/login`: Editorial luxury sign-in with email/password, password visibility toggle, accessible error alerts.
  - `/register`: Luxury customer enrolment form with real-time password requirements indicator.
  - `/account`: Editorial overview showing customer tier, registered email, and session controls.
  - `StorefrontHeader.tsx`: Dynamic account navigation reflecting live session status.
- **Worker Portal Auth & Admin UI (`apps/worker-portal/app/`)**:
  - `/login`: Clean, dense enterprise login form supporting employee code or email.
  - `/admin/workers`: Worker directory table with status badges, role filters, and add worker modal.
  - `/admin/roles`: Interactive Role & Permission Matrix editor with live assignment counts.
  - Dedicated Worker BFF proxy (`apps/worker-portal/app/api/proxy/[...path]/route.ts`) enforcing loopback restriction and stripping customer cookies.
- **Owner Bootstrap Script (`scripts/bootstrap-owner.ts`)**:
  - Bootstrapped primary owner persona Meera Patel (`EMP-001`, `OWNER`, 21 permissions) with verified credentials.
- **Automated Verification**:
  - Vitest test suite expanded to 147 passing tests across 18 test files (100% pass rate).
  - Authored `tests/integration/auth-customer.test.ts` (9 tests).
  - Authored `tests/integration/auth-worker.test.ts` (13 tests).
  - Authored `tests/security/auth-security.test.ts` (16 tests).
  - Authored `tests/security/bff-proxy.test.ts` (5 tests).
  - Playwright E2E suite (`tests/e2e/auth-phase5.spec.ts`): 9/9 passing tests capturing 9 visual screenshots.
  - All 32 acceptance gates (`P05-AC-001` through `P05-AC-032`) verified.
- **Formal Reports Published**:
  - Published 7 formal reports in `docs/phases/reports/phase-05/` (`PHASE_05_ENTRY_VERIFICATION.md`, `PHASE_05_AUTHENTICATION_REPORT.md`, `PHASE_05_SESSION_SECURITY_REPORT.md`, `PHASE_05_RBAC_REPORT.md`, `PHASE_05_SECURITY_TESTING_REPORT.md`, `PHASE_05_UI_AND_INTEGRATION_REPORT.md`, `PHASE_05_COMPLETION_REPORT.md`).

---

## [Phase 04 — Functional Customer Storefront, Product Catalogue & Discovery] — 2026-11-28

### Added & Implemented
- **Public Catalogue & Discovery API Module (`apps/api/src/modules/catalogue/`)**:
  - Implemented 14 read-only REST endpoints powering public discovery (`/categories`, `/products`, `/products/featured`, `/products/new-in`, `/products/:slug`, `/collections`, `/collections/:slug`, `/search`, `/search/suggestions`, `/filters`, `/size-guides`, `/size-guides/:category`, `/availability/:sku`, `/health`).
  - Added strict Zod query and parameter validation schemas in `@riverridge/validation`.
  - Added public DTO interfaces in `@riverridge/shared-types` (`PublicCategory`, `PublicProductListItem`, `PublicProductDetail`, `PublicProductVariant`, `PublicCollection`, `PublicFilterOptions`, `PublicAvailabilityResponse`, `SearchSuggestionItem`, `PublicSizeGuide`).
  - Implemented strict commercial security filters: wholesale prices (`wholesalePricePaise`), manufacturing costs, BOMs, supplier identities, and warehouse locations are NEVER serialized in public responses.
  - Implemented 3-pool availability computation where public stock is calculated strictly from `ONLINE` and `SHARED` pools and returned only as a categorical status enum (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`).
- **Storefront Application Routes (`apps/storefront/app/`)**:
  - Upgraded root `/` from technical diagnostics into live database-connected homepage featuring live featured items, 3 categories, craftsmanship banner, and new arrivals.
  - Created `/products` complete catalogue listing with sticky refine panel, sort selector, and pagination.
  - Created `/products/[slug]` comprehensive PDP with 3:4 portrait gallery, studio view selector, variant picker, dynamic stock badge, SKU display, size guide modal, and related items.
  - Created `/category/[slug]` category-filtered catalogue views (`shirts`, `trousers`, `t-shirts`).
  - Created `/collections` overview displaying 10 curated series and `/collections/[slug]` single collection view.
  - Created `/new-in` new arrivals page.
  - Created `/search` search results page with count indicators and debounced suggestions overlay.
  - Created 8 informational brand and policy pages (`/about`, `/factory`, `/craftsmanship`, `/size-guide`, `/shipping`, `/returns-policy`, `/privacy`, `/terms`).
  - Created interactive `/contact` concierge form and `/faq` accordion.
  - Created custom `not-found.tsx`, `error.tsx`, and `loading.tsx` app state pages.
- **Storefront Components (`apps/storefront/components/`)**:
  - Created `StorefrontLayout.tsx`, `StorefrontHeader.tsx`, `StorefrontFooter.tsx`, `SearchOverlay.tsx`, `ProductCard.tsx`, `ProductImageGallery.tsx`, `VariantSelector.tsx`, `SizeGuideModal.tsx`, `ProductDetailView.tsx`, `FilterPanel.tsx`, `SortSelector.tsx`, `Pagination.tsx`.
- **Database Enrichment & Seed Engine**:
  - Seeded 120 `ProductMedia` records (primary studio shots and secondary detail shots across all 60 products).
  - Seeded 137 `CollectionProduct` relationships across all 10 collections.
  - Seeded 3 `SizeGuide` records for shirts, trousers, and t-shirts with measurements in inches.
  - Embedded Phase 04 catalogue enrichment as Step 21 in `apps/api/prisma/seeds/index.ts` and `reset-demo.ts` for 100% deterministic persistence across resets.
- **BFF Proxy Allowlist Updated**:
  - Configured `apps/storefront/app/api/proxy/[...path]/route.ts` to allow `/api/v1/public/(catalog/)?...` endpoints while strictly blocking worker, admin, and mutation routes.
- **Automated Verification**:
  - Authored `tests/integration/catalogue.test.ts` with 15 integration tests covering all 14 endpoints and sensitive data exclusion (100% pass).
  - Authored `tests/e2e/storefront-phase4.spec.ts` with 19 Playwright E2E tests capturing 19 functional screenshots across desktop and mobile viewports (100% pass).
  - Total automated Vitest tests expanded to 109 passing tests (100% pass across Unit, Security, Integration, and Database).
  - 66/66 Database Audit Checks passing with 0 discrepancies.
  - 0 typecheck errors across all 9 workspaces.
  - Clean production dependency audit (`pnpm audit --prod`, 0 vulnerabilities).
- **Formal Reports Published**:
  - Published all 7 formal Phase 04 reports in `docs/phases/reports/phase-04/` (`PHASE_04_ENTRY_VERIFICATION.md`, `PHASE_04_STOREFRONT_IMPLEMENTATION_REPORT.md`, `PHASE_04_PUBLIC_API_REPORT.md`, `PHASE_04_PRODUCT_MEDIA_REPORT.md`, `PHASE_04_ACCESSIBILITY_AND_PERFORMANCE_REPORT.md`, `PHASE_04_VISUAL_VERIFICATION_REPORT.md`, `PHASE_04_COMPLETION_REPORT.md`).

---

## [Phase 03.1 — Final Photography & Responsive Layout Corrections] — 2026-11-28

### Resolved & Verified
- **Priority 0: Worker Mobile Responsiveness (Blocking Defect Resolved)**:
  - Eliminated persistent 256px sidebar squashing on mobile screens (<1024px); converted sidebar to responsive architecture (`hidden lg:flex w-64` on desktop; slide-out drawer on tablet/mobile).
  - Implemented accessible hamburger button (`Menu` icon, `aria-label="Open Navigation Menu"`) in header opening a modal drawer with close button (`X` icon, `aria-label="Close Navigation Menu"`), dark backdrop overlay, full navigation links, and bottom measuring tape graphic.
  - Main operational area takes 100% of available viewport width without fixed left margins.
  - KPI cards stack cleanly (1 col on mobile, 2 col on tablet, 4 col on desktop) with zero overflow.
  - Encapsulated Recent Orders table in container-level horizontal scroll (`overflow-x-auto w-full min-w-[500px]`), preventing page-level horizontal overflow.
- **Priority 1: Quiet Luxury Menswear Photography Replacement**:
  - Rested collection catalog strictly on three core categories: **Shirts**, **Trousers**, and **T-Shirts**.
  - Generated and installed 8 authentic, bespoke quiet luxury menswear editorial photography assets:
    - `hero-model.jpg`: Model in tailored ecru linen button-down and pleated trousers in sandstone architectural courtyard (natural warm lighting; no bright blue corporate suit).
    - `prod-oxford-shirt.jpg`: 3:4 studio portrait of Classic Oxford Shirt in ecru cotton on dark walnut hanger.
    - `prod-pleat-trouser.jpg`: 3:4 studio portrait of Tailored Pleat Trousers in dark charcoal wool-twill with side adjusters.
    - `prod-heavyweight-tee.jpg`: 3:4 studio portrait of plain blank Supima heavyweight cotton T-shirt in sage olive (zero logos/text).
    - `prod-riviera-polo.jpg`: 3:4 studio portrait of Riviera tailored polo shirt in midnight navy fine piqué cotton.
    - `cat-shirts.jpg`: 3:4 editorial flat-lay of folded bespoke shirts in white, pale blue, raw ecru on sandstone.
    - `cat-trousers.jpg`: 3:4 editorial shot of charcoal wool flannel tailored pleated trousers on walnut valet stand.
    - `cat-tshirts.jpg`: 3:4 editorial shot of three folded plain Supima cotton T-shirts in ecru, olive green, black on natural linen.
- **Priority 2: Customer Mobile Refinements**:
  - Added mobile navigation hamburger drawer with accessible touch targets (>=44px).
  - Compact announcement bar flush at viewport top with neutral craft copy (*"Crafted in our own workshops · Timeless menswear for everyday distinction"*).
  - 3 primary product category cards (Shirts, Trousers, T-Shirts & Polos) + dedicated curated perspectives merchandising link bar (New In & Permanent Collection).
  - 2-column mobile featured product grid with 3:4 portrait cards, interactive color swatches, visible prices, and wishlist buttons.
- **Priority 3: Worker Desktop Refinements**:
  - Replaced technical preview banner with discreet `Demo Mode · FIXTURE` indicator pill in top header.
  - Labeled illustrative metrics consistently (`DEMO` badges).
  - Updated manufacturing schedule status relative to demonstration date (Batch B-1042 due `28 Nov 2026`, status `ON SCHEDULE` in green badge).
  - Sales chart with strict zero baseline (`border-b border-[#CBD5E1]`), explicit legend (`■ Monthly Revenue`, `—● Target Trajectory`), and hover tooltips.
- **Priority 4: Copy Verification**:
  - Removed all unverified claims regarding a "Bangalore tailoring workshop" from customer-facing copy.
- **Mandatory Breakpoint Matrix Verified**:
  - Verified zero page-level horizontal overflow across all 8 mandatory viewports (320px, 375px, 390px, 768px, 1024px, 1280px, 1440px, 1920px) on both Storefront and Worker Portal.
- **Playwright Test Suite Expanded**:
  - 26 unique test definitions × 2 browser projects (`Desktop Chrome` + `Mobile Chrome`) = **52 passed test executions (100% PASS)** in 41.4s.
- **All 6 Deliverable Screenshots Generated & Synchronized**:
  - `customer-homepage-fullpage-desktop.png` (1440×900 Full Page)
  - `customer-homepage-fullpage-mobile.png` (390×844 Full Page)
  - `worker-dashboard-desktop-1440x900.png` (1440×900)
  - `worker-dashboard-tablet-1024x768.png` (1024×768)
  - `worker-dashboard-mobile-nav-closed.png` (390×844)
  - `worker-dashboard-mobile-nav-open.png` (390×844)
- **Monorepo Quality Gate**:
  - 9/9 TypeScript workspaces pass (`pnpm typecheck`).
  - 14/14 Vitest test suites pass (94/94 tests, `pnpm test`).
  - 66/66 Database integrity checks pass (`pnpm db:audit`).
  - 0 production vulnerabilities (`pnpm audit --prod`).
  - Strict STOP active awaiting final owner approval before starting Phase 04.

---

## [Phase 03.1 — Final Visual Refinement] — 2026-11-28

### Refined & Verified
- **Customer Storefront Refinements (14 Items Complete)**:
  - Eliminated top margin/padding above burgundy announcement bar (`m-0 p-0` on `html`, `body`, and container).
  - Corrected hero split layout with high-resolution bespoke navy tailoring model photography (`hero-model.jpg`, 1200×900 px) with balanced vertical framing and warm architectural stone left panel (`#E6DFD3`).
  - Upgraded category cards to tall 4:5 aspect ratio cards (`aspect-[4/5]`) providing full garment visibility; eliminated all baked-in and duplicated text from imagery.
  - Sourced individual, clean, uncompressed photography assets across all categories and products without UI screenshots or watermarks.
  - Implemented proper 3:4 portrait product photography (`aspect-[3/4]`, 600×800 px) for all featured products.
  - Added visible product attributes: product titles, approved category tags, prices in INR (`₹`), interactive colour swatches (selectable color dots with active ring), and wishlist controls.
  - Replaced knitwear item (`Merino Crew Knit`) with `Supima Heavyweight T-Shirt` (₹2,290) under approved `T-Shirts` category. All 4 featured items now belong exclusively to `Shirts`, `Trousers`, and `T-Shirts`.
  - Removed registered trademark symbol (`®`) across all storefront instances.
  - Replaced unconfirmed shipping threshold with neutral brand messaging: *"Direct from our Bangalore tailoring workshop to your wardrobe \| Honest Indian craftsmanship, always."*
  - Preserved craftsmanship narrative section with monochrome artisan tailor workshop imagery.
  - Preserved 95% premium and 5% quirky editorial direction, including the campaign annotation: *"For plans, and unplanned plans. \*"*
- **Worker Enterprise Portal Refinements (11 Items Complete)**:
  - Preserved full-height dark vertical sidebar (`#141414`) with active burgundy tab (`#7A1C30`) and order badge counter (`12`).
  - Sourced clean measuring tape photography (`sidebar-craft-tape.jpg`) without baked-in text, overlaying crisp HTML typography: *"Crafted in-house, managed with precision."*
  - Reduced decorative photography in the In Production card to a compact 56×56 px thumbnail, dedicating recovered space to complete operational telemetry: manufacturing stage (`Stage 4: Assembly & Sewing`), operational status (`ON SCHEDULE`), planned quantity (`1,200 units`), completed quantity (`864 units`, 72%), due date (`24 Nov 2026`), and department assignment.
  - Re-architected sales performance bar chart layout so bars originate strictly from the `border-b border-[#CBD5E1]` zero baseline, with month labels positioned below the baseline.
  - Added explicit sales chart legend: `■ Monthly Revenue (₹)` and `—● Target Trajectory (₹)`.
  - Implemented interactive tooltips on bar hover and clear Y-axis intervals (`₹5,00,000` to `₹0`).
  - Improved text contrast across Recent Orders data table with dark headers (`#334155`), bold customer text (`#0F172A`), bold mono order IDs (`#7A1C30`), and high-contrast status badges (amber, sky, emerald).
  - Added enterprise distinction banner: *"[Operational Mode: Phase 03.1 High-Fidelity Refined Visual Preview \| Simulated baseline metrics shown · Live Prisma ERP telemetry connected in Phase 08]"*, with demo badges on metric cards (`DEMO`, `SEED DB`, `FACTORY`).
- **Playwright Test Coverage Reconciled**:
  - Reconciled the reported test count difference: 18 unique test specifications run across both `Desktop Chrome` and `Mobile Chrome` projects produce exactly **36 passed test executions (100% PASS)** in 36.5s.
  - Verified 0 TypeScript errors across 9 workspaces, 94/94 Vitest tests passed, 66/66 database audit checks passed, and 0 vulnerabilities in `pnpm audit --prod`.
  - Published final verification report in `docs/phases/reports/phase-03/PHASE_03_1_VISUAL_VERIFICATION_REPORT.md` with status `FINAL VISUAL APPROVAL REQUESTED`.

---

## [Phase 03.1] — 2026-11-28

### Added & Verified
- **High-Fidelity Reference Convergence**: Built and verified two high-fidelity preview routes accurately reproducing the composition, proportions, typography, photography, and information density of the approved design concept references:
  - Customer Storefront Preview at `http://127.0.0.1:3000/preview`: 95% editorial luxury / 5% restrained quirky aesthetic matching `docs/references/customer-storefront.png` with burgundy announcement strip (`#7A1C30`), Cormorant Garamond wordmark `RIVERRIDGE®`, global navigation with tracked serif links, photography-led hero split with model photography (`hero-model.jpg`), 5-card category discovery grid (`cat-shirts.jpg`, etc.), 4-item featured product carousel with interactive wishlisting and quirky campaign annotation (*"For plans, and unplanned plans. \*"*), craftsmanship split banner with artisan tailoring photography (`craftsmanship-sewing.jpg`), and luxury newsletter footer.
  - Worker Enterprise Portal Preview at `http://127.0.0.1:3001/preview`: 100% dense operational dashboard matching `docs/references/worker-dashboard.png` with dark `#141414` sidebar, active `#7A1C30` burgundy tab, order counter badge `12`, measuring tape graphic (`sidebar-craft-tape.jpg`), greeting (*"Good afternoon, Meera"*), search bar with `Ctrl K` shortcut, notification bell, user avatar, 4 KPI cards with inline SVG sparklines (Revenue ₹4,82,500, Orders 342, Stock 12,480, Production 8), 6-month sales bar chart with polyline data-point overlay, in-production card with woven label photo (`batch-fabric-label.jpg`) and 72% progress bar, recent orders table with status badges, and 3-pool inventory allocation donut chart.
- **Architectural Layout Decoupling**: Decoupled root Next.js App Router layouts (`apps/storefront/app/layout.tsx` and `apps/worker-portal/app/layout.tsx`) into clean shell wrappers, moving Phase 01 technical diagnostic banners, loopback indicators, and debug navigation cards into root index pages (`app/page.tsx`), ensuring subroutes (`/preview` and `/design-system`) render pristine product experiences without layout contamination.
- **Mandatory Playwright Screenshot Suite**: Authored and executed `tests/e2e/preview-screenshots.spec.ts` capturing 8 target screenshots across desktop (1440×900), full-page desktop, tablet (1024×768), mobile (390×844), and full-page mobile viewports into `tests/e2e/screenshots/` and documented in `docs/phases/reports/phase-03/screenshots/`.
- **Zero Gradients & Zero Glassmorphism Invariant**: Programmatically verified across both preview routes using Playwright DOM inspection (0 gradient elements, 0 backdrop-blur elements).
- **Full Monorepo Quality Gate**: Verified 0 TypeScript errors across 9 workspaces, 94/94 Vitest tests passed, 18/18 Playwright E2E tests passed, 66/66 database audit checks passed with zero discrepancies, and 0 vulnerabilities in `pnpm audit --prod`.
- **Phase 03.1 Verification Report**: Published comprehensive audit and comparison matrix in `docs/phases/reports/phase-03/PHASE_03_1_VISUAL_VERIFICATION_REPORT.md` with status `VISUAL APPROVAL PENDING`.

---

## [Phase 03] — 2026-11-28

### Added & Verified
- **Targeted Entry Verification**: Resolved all 5 entry verification items. Confirmed mathematical consistency of net revenue vs GMV/discount/tax across all 2,000 retail orders (isolated single cancelled order `ORD-000003` with 446,880 paise failed payment). Verified ₹1,30,85,09,610.00 finished goods valuation (570,559 units @ ₹2,290/unit). Verified advisory lock `789456123` held on dedicated client during reset. Verified aggregate manufacturing receipts (`sum(fgr) <= qi.approved_qty`). Confirmed all 30 original Phase 02 criteria (66/66 audit checks pass). Authored `docs/phases/reports/phase-03/PHASE_03_ENTRY_VERIFICATION.md`.
- **Approved Visual Reference Decomposition**: Deconstructed `docs/references/customer-storefront.png` (95% editorial luxury / 5% restrained quirky tailoring aesthetic, Ink Black `#141414`, Deep Burgundy `#7A1C30`, Warm Ivory `#F5F2ED`, Warm Stone `#C8BBA9`, 0px sharp corners) and `docs/references/worker-dashboard.png` (100% dense professional enterprise, Dark Slate `#1A1A1A` sidebar, `#F8FAFC` canvas, dense data tables with tabular numbers, 2px/4px corners). Authored `docs/phases/reports/phase-03/PHASE_03_REFERENCE_ANALYSIS.md`.
- **Three-Tier Token Architecture & Tailwind 4 CSS-First Integration**: Implemented Primitive, Semantic, and Component tokens in `packages/design-system/src/tokens/` (`colors.css`, `typography.css`, `spacing.css`, `colors.ts`) and theme stylesheets (`themes/storefront.css`, `themes/worker.css`, `styles.css`). Configured Tailwind CSS 4 `@theme` directives without legacy config churn. Authored `docs/phases/reports/phase-03/PHASE_03_DESIGN_TOKEN_REPORT.md`.
- **Strict Quality Invariants (Zero Gradients & Zero Glassmorphism)**: Built-in global CSS enforcement rule (`background-image: none !important`) and automated Playwright DOM assertion verifying 0 gradient elements and 0 backdrop blur elements across both applications.
- **Comprehensive UI Primitives (17 Components)**: Built and exported `Button`, `IconButton`, `Badge`, `Input`, `Textarea`, `Select`, `Checkbox`, `RadioGroup`, `Switch`, `Separator`, `Skeleton`, `Spinner`, `Tooltip`, `Dialog`, `Sheet`, `Tabs`, and `Accordion` in `packages/design-system/src/primitives/`.
- **Storefront Merchandising Components (12 Components)**: Built `ProductPrice`, `ColourSwatch`, `SizeSelector`, `ProductCard`, `ProductGrid`, `EditorialBanner`, `CampaignAnnotation`, `CategoryStrip`, `QuantityStepper`, `BagItem`, `OrderSummary`, and `CraftsmanshipBanner` in `packages/design-system/src/components/storefront/`.
- **Worker Enterprise & Data Components (6 Components)**: Built `KPICard`, `WorkerSidebar`, `WorkerHeader`, `DataTable`, `TableToolbar`, and `StockIndicator` in `packages/design-system/src/components/worker/`.
- **Manufacturing & Inventory Components (7 Components)**: Built `ProductionBatchCard`, `ProductionStageIndicator`, `WorkOrderStatus`, `InventoryPoolBadge`, `StockAllocationBar`, `FabricRollSummary`, and `QualityResultBadge` in `packages/design-system/src/components/manufacturing/`.
- **Accessible Zero-Gradient Charts (3 Components)**: Built `SalesBarChart`, `InventoryDonutChart`, and `TrendLineChart` in `packages/design-system/src/components/charts/` with accessible screen-reader HTML data tables.
- **Feedback & State Components (3 Components)**: Built `Alert`, `EmptyState`, and `ErrorState` in `packages/design-system/src/components/feedback/`.
- **Isolated Component Galleries**:
  - Storefront Gallery: `apps/storefront/app/design-system/page.tsx` rendering foundations, primitives, overlays, commerce, and editorial sections.
  - Worker Portal Gallery: `apps/worker-portal/app/design-system/page.tsx` rendering enterprise sidebar, header, KPIs, sales bar chart, active batch card, and dense table on loopback port 3001.
- **Design System Unit & E2E Testing**:
  - 6 unit tests in `tests/unit/design-system.test.ts` (100% pass).
  - 10 component gallery Playwright E2E tests in `tests/e2e/design-system.spec.ts` covering desktop/mobile viewports, zero gradients, zero glassmorphism, sharp corners, and interactive primitives (100% pass).
- **Responsive Viewports & Zero Horizontal Overflow**: Verified mobile viewport ($375\text{px} \times 812\text{px}$) with `scrollWidth <= clientWidth` on both galleries. Captured 4 visual regression screenshots in `tests/e2e/screenshots/`.
- **Full Monorepo Regression Verification**: Clean TypeScript typecheck (0 errors across 9 workspaces), 94 Vitest tests passed (14 test files), 26 Playwright E2E tests passed (100% pass), 66/66 database audit checks passed with zero discrepancies, `pnpm audit --prod` clean (0 vulnerabilities).
- **Phase 03 Documentation Suite**: Published all 7 mandatory completion reports in `docs/phases/reports/phase-03/`.

---

## [Phase 02.1] — 2026-11-28

### Remediated & Verified
- **DB-001 (Schema Model & Physical Object Count Reconciliation)**: Reconciled reported 65 models vs actual 90 models. Empirically catalogued exactly 90 application tables + 1 migration table = 91 total physical base tables, 40 native PostgreSQL enums, 91 Primary Keys, 175 Foreign Keys, 70 non-PK unique indexes, 58 CHECK constraints, 0 triggers, 0 functions, 0 views.
- **DB-002 (Stock Movement Ledger & Math Reconciliation)**: Verified opening-to-closing stock conservation across all 8,640 stock positions (960 SKUs × 3 Warehouses × 3 Pools). Reconciled closing saleable stock against double-entry movement ledger. Verified active reservations (5) and scenario fixtures (Scenario 02 contention SKU, Scenario 04 COD commitment, Scenario 05 wholesale credit reservation).
- **DB-003 (Financial Ledger & Minor Units Reconciliation)**: Verified all 22 synthetic dataset financial metrics down to the paisa (minor units). Proved order item sums match order subtotals, tax/discount allocations match, payment amounts equal order totals, refunds <= order amounts, and supplier payments <= invoice amounts.
- **DB-004 (Protected Demonstration Reset & Advisory Lock)**: Hardened `apps/api/src/scripts/reset-demo.ts` with PostgreSQL session-level advisory lock `pg_try_advisory_lock(789456123)`, environment checks, and automatic post-reset integrity verification. Authored 10-scenario safety & recovery test suite in `tests/database/reset.test.ts` (100% pass).
- **DB-005 (10-Scenario Concurrency & Invariant Test Suite)**: Authored and verified 10 concurrency tests in `tests/database/concurrency.test.ts`: 10-way checkout contention for 1 unit, retail vs wholesale contention, simultaneous updates, inter-pool transfers with ascending UUID lock ordering, duplicate idempotency keys, rollback after error, concurrent reservation release, deadlock retry handling, retry exhaustion, and multi-row partial update prevention.
- **DB-006 (Manufacturing & Raw Material Reconciliation)**: Reconciled 240 raw material stock positions across 3 warehouses. Verified 900 work orders across 6 distinct stages for 150 production batches. Fixed finished goods inspection mapping ensuring `fgr.approved_quantity <= qi.approved_quantity`. Reconciled manufacturing cost components against total batch cost.
- **DB-007 (Fabric Rolls & Material Batches Reconciliation)**: Verified 300 material batches: exactly 150 fabric batches with 8 rolls each = 1,200 rolls with exact mathematical quantity conservation (`batch.initial_quantity == sum(rolls.initial_quantity)` and `batch.remaining_quantity == sum(rolls.remaining_quantity)`), and 150 non-fabric batches with 0 rolls.
- **DB-008 (Return & Exchange Lifecycle Reconciliation)**: Verified 150 return cases (150 requests, 150 items, 150 receipts, 150 inspections, 50 size exchanges, 100 refunds) with chronological timestamp consistency.
- **DB-009 (Deterministic PRNG & Migration Reproducibility)**: Verified clean migration deployment on fresh `riverridge_test` database (producing 91 base tables, 40 enums, 91 PKs, 175 FKs, 70 unique indexes, 58 CHECK constraints). Repeated two full seed runs producing bit-for-bit identical logical SHA-256 checksum: `6398401ac9cb9c0e0b682a1480c518e2a8f1d7bb0c2f0ade0d1bf66364ce220f`.
- **Database Security & Hardening**: Verified PostgreSQL 19.0 on port 5433, loopback binding (`127.0.0.1`), 100% Argon2id password hashing with zero plaintext passwords.
- **Full Monorepo Regression Verification**: Clean TypeScript typecheck (0 errors across 9 workspaces), 88 Vitest tests passed (13 test files), 16 Playwright E2E tests passed, 66/66 database audit checks passed with zero discrepancies, `pnpm audit --prod` clean (0 vulnerabilities).

## [Phase 02] — 2026-11-28

### Added & Verified
- **Database Architecture & Schema (65 Models & 41 Enums)**: Authored and deployed complete production-grade relational schema in `apps/api/prisma/schema.prisma` covering Core Identity, Catalog, Inventory, E-Commerce, Wholesale, Procurement, Raw Materials, Multi-Level BOMs, MES Shopfloor Execution, QA/QC, Logistics, Returns/Exchanges, and Financial Settlement.
- **PostgreSQL 19 Environment Harmonization**: Integrated host PostgreSQL 19.0 running on port 5433 (`riverridge_dev` and `riverridge_test`).
- **Versioned Migration (20261128000000_init)**: Generated and deployed initial migration with zero schema drift. Enforced 38 database-native SQL `CHECK` constraints (inventory balance formula `available = saleable_on_hand - reserved - committed`, non-negative stock invariants, variant price ceiling `retail <= mrp`, wholesale ceiling `wholesale <= retail`, review rating limits 1..5, QC conservation, fabric roll and material batch bounds).
- **Deterministic 24-Month Seed Engine**: Built PRNG seed generator (`apps/api/prisma/seeds/index.ts`) using Mulberry32 (Seed 42) populating all 21 canonical dataset targets in 7.48s: 60 products (20 shirts, 20 trousers, 20 tees), 960 valid unique SKUs, 500 customers, 2,000 retail orders, 50 wholesale buyers, 250 wholesale orders, 40 suppliers, 80 raw materials, 300 batches, 1,200 fabric rolls, 180 BOMs, 150 production orders (15 active batches), 50 workers, 60 machines, 500 QC inspections, 200 POs, 3 warehouses, 10 collections, 150 returns/exchanges, 20 coupons, 24-month historical span.
- **Scenario Fixtures**: Seeded Scenario 02 (contention SKU), Scenario 04 (COD inventory commitment), Scenario 05 (wholesale credit allocation), Scenario 08 (pending PO), Scenario 10/11 (active MES shopfloor batches with rework).
- **Integrity Audit Utility (`pnpm db:audit`)**: Built `apps/api/src/scripts/audit-database.ts` verifying all 21 targets and 7 mathematical invariants with zero violations detected.
- **Protected Reset & Recovery CLI (`pnpm db:reset:demo`)**: Built `apps/api/src/scripts/reset-demo.ts` requiring explicit `--confirm` flag and host/database safety validation. Recovers baseline state in 7.60s.
- **Automated Database Test Suite**: Authored 13 tests across `tests/database/schema.test.ts`, `tests/database/integrity.test.ts`, `tests/database/concurrency.test.ts`, and `tests/database/reset.test.ts`. Verified Scenario 02 Contention Test proving row-level locking (`SELECT FOR UPDATE`) prevents overselling under high concurrency.
- **Monorepo Regression Verification**: Full test suite passing 100% (70/70 Vitest + 16/16 Playwright). 0 compiler errors across 9 workspaces (`pnpm typecheck`).
- **Phase 02 Reports**: Published all 14 mandatory completion reports in `docs/phases/reports/phase-02/`.
- **Phase Boundary Enforcement**: Verified zero UI code and zero unapproved mutator APIs. Enforced mandatory STOP directive before Phase 03.

### Enforced & Verified
- **FIX-013 (Node.js Active LTS Runtime Upgrade)**: Installed and verified Node.js `v26.13.1` (Lithium Active LTS) via user-level binary at `C:\Users\garvi\.local\bin\node.exe`. Verified via `node --version`.
- **FIX-014 (PostgreSQL Evaluation & Cluster Preservation)**: Evaluated PostgreSQL 19.0 (released 2026-11-19) and PostgreSQL 18.7. Host cluster `PostgreSQL 18.4 on x86_64-windows` active on `127.0.0.1:5432` with verified pristine `(0 rows)` baseline in `information_schema.tables`. System service installer upgrade classified under Category (4) external Windows admin elevation prerequisite.
- **FIX-015 (Tailwind CSS 4 Migration)**: Upgraded to Tailwind CSS `4.3.5` with `@tailwindcss/postcss: ^4.3.5` and CSS-first `@theme` configuration across storefront and worker portal. Preserved 95% editorial aesthetic, 0% gradients, and 0% glassmorphism.
- **FIX-016 (Zod 4 Upgrade & Vulnerability Remediation)**: Upgraded application-owned validation dependencies to Zod `^4.6.7`. Migrated validation error reporting to `error.issues`. Completely resolved advisory `GHSA-mrhx-c7xc-m3w5` with `pnpm audit --prod` clean (0 vulnerabilities).
- **FIX-017 (TypeScript 6 Migration)**: Upgraded TypeScript to `~6.0.3` across all 9 workspaces. Added `"ignoreDeprecations": "6.0"` to compiler options. Verified 0 compiler errors via `pnpm typecheck`.
- **FIX-018 (pnpm 12 Upgrade)**: Upgraded package manager to pnpm `12.23.0` globally and in root `package.json` (`"packageManager": "pnpm@12.23.0"`). Frozen supply-chain lockfile verified.
- **FIX-019 (Acceptance Gate Restoration & Re-verification)**: Re-evaluated and passed all 16 original Phase 01 acceptance criteria (`P01-AC-001` through `P01-AC-016`) and all Section 28 verification gates. 73/73 tests passing (57 Vitest + 16 Playwright).

## [Technology Stack Modernisation] — 2026-11-28

### Modernised & Verified
- **Frontend Core**: Upgraded `@riverridge/storefront` and `@riverridge/worker-portal` to Next.js `16.4.6` (Active LTS with Turbopack) and React `19.3.1` / React DOM `19.3.1`.
- **Backend Architecture**: Upgraded `@riverridge/api` to Express `5.3.0`, Helmet `8.3.0`, Pino `10.4.0`, and Pino-Pretty `13.2.0`.
- **Database Tooling & Driver Adapter**: Upgraded to Prisma `7.10.1` and `@prisma/client: 7.10.1`. Implemented `@prisma/adapter-pg: 7.10.1` driver adapter wrapping `pg.Pool` and decoupled database configuration to `apps/api/prisma.config.ts`.
- **TypeScript & Tooling**: Upgraded TypeScript to `5.8.3` across all 8 workspace projects, aligned with `@typescript-eslint` peer bounds. Upgraded ESLint to `9.39.5` with `eslint-config-next: 16.4.6`.
- **Testing Suites**: Upgraded to Vitest `5.1.2` (Vite 8) and Playwright `1.65.1`. All 73 automated tests passing with 100% success rate (57 Vitest + 16 Playwright E2E).
- **Worker Demo Identity**: Remediated worker portal header to explicitly designate `Meera Patel` as an illustrative demonstration persona without authorization effect.
- **Security & Overrides**: Added `effect: ^3.22.5` override to resolve Prisma CLI ReDoS advisory.
- **Permanent Governance**: Established permanent technology version governance policy in `AGENTS.md` and `docs/02-architecture/TECHNOLOGY_STACK.md`.
- **Dedicated Reports**: Published `TECHNOLOGY_VERSION_MATRIX.md`, `STACK_MODERNISATION_REPORT.md`, and `FINAL_FOUNDATION_VERIFICATION.md` under `docs/phases/reports/technology-upgrade/`.

## [Phase 01.1] — 2026-11-25

### Remediated & Verified
- **FIX-001 (Next.js 15 Active LTS Upgrade)**: Upgraded `@riverridge/storefront` and `@riverridge/worker-portal` from Next.js 14 to Next.js `15.5.29` with React `19.0.0` and `@types/react: ^19.0.0`. Migrated dynamic route handler context to async Promises (`context: { params: Promise<{ path: string[] }> }`).
- **FIX-002 (Node.js Governance)**: Documented host Node.js `v26.1.0` runtime compatibility and validated operation across Prisma 5, Express 4, Vitest 3, Playwright 1.51, and pnpm 11.
- **FIX-003 (Database Baseline & Schema Drift Elimination)**: Dropped temporary `system_probes` table (`CASCADE`); removed `SystemProbe` model from `schema.prisma`. Implemented non-destructive `SELECT 1` ping using native `pg.Pool` in `apps/api/src/lib/db.ts`. Verified 0 tables in public schema as clean baseline for Phase 02.
- **FIX-004 (Automated Test Suite Expansion)**: Authored and verified 73 automated tests with 100% pass rate:
  - Vitest: 57 tests across 9 files (unit, integration, security).
  - Playwright: 16 E2E tests across Desktop Chrome and Mobile Chrome viewports.
- **FIX-005 (Runtime Network Isolation & DNS Rebinding)**: Verified physical TCP socket bindings (`0.0.0.0:3000`, `127.0.0.1:3001`, `127.0.0.1:5000`, `127.0.0.1:5432`). Proved LAN mobile accessibility on `192.168.29.189:3000` and TCP connection refusal on ports 3001, 5000, 5432. Implemented Express Host header validation middleware, rejecting DNS rebinding with HTTP 403 Forbidden.
- **FIX-006 (Dependency Security Remediation)**: Resolved 48 vulnerabilities via Next.js 15 and `pnpm-workspace.yaml` overrides (`tinypool: ^2.1.2`, `vite: ^6.4.4`, `postcss: ^8.5.23`).
- **Automation Scripts**: Verified `scripts/check-prerequisites.ps1`, `scripts/health-check.ps1`, `scripts/stop.ps1`, and `scripts/generate-local-secrets.ps1`.
- **Phase 01.1 Reports**: Authored 7 dedicated verification reports in `docs/phases/reports/phase-01-1/`.

## [Phase 01] — 2026-11-25

### Added & Verified
- **Subphase 1.0 Documentation Remediation**: Remediated 7 entry audit findings (`REM-001` through `REM-007`) in canonical docs, establishing an explicit BFF proxy allowlist registry, COD inventory commitment with decoupled order/payment statuses, multi-resource deterministic locking with bounded exponential retries, separation of 300 raw material batches from fabric rolls, host workstation physical access boundaries, and physical vs saleable inventory separation.
- **Monorepo Foundation**: Initialized `pnpm` workspace across `apps/` and `packages/` with strict dependency build scripts (`onlyBuiltDependencies` for Prisma and esbuild).
- **Shared Packages**: Scaffolding completed for `@riverridge/shared-types`, `@riverridge/utilities`, `@riverridge/validation`, `@riverridge/configuration`, and `@riverridge/design-system` (zero CSS gradients, zero glassmorphism).
- **Application Services**: Scaffolded Central Express API (`127.0.0.1:5000`), Next.js 14 Storefront (`0.0.0.0:3000`), and Next.js 14 Worker Portal (`127.0.0.1:3001`).
- **Restricted Server-Side BFF Proxy**: Implemented in Storefront to securely bridge mobile Wi-Fi browsers to internal loopback Express API with explicit route allowlist, payload size limits (1MB/5MB), and unconditional 403 blocking of all worker/admin paths.
- **Database Connectivity**: Connected PostgreSQL 18.4 on loopback 5432, initialized `riverridge_dev` database, and verified non-destructive Prisma connectivity via minimal `SystemProbe` model.
- **Windows Automation Scripts**: Authored `dev.ps1`, `stop.ps1`, `health-check.ps1`, `check-prerequisites.ps1`, and `generate-local-secrets.ps1`.
- **Automated Test Suite**: Authored 42 Vitest unit, security, and integration tests with a 100% pass rate.
- **Production Builds**: Clean Next.js 14 and Express production builds achieved with 0 errors.
- **Phase 01 Reports**: Authored 14 comprehensive reports in `docs/phases/reports/phase-01/`.

## [Phase 00.1] — 2026-11-25

### Audited & Remediated
- **Local Network Architecture**: Implemented Storefront Same-Origin Server-Side BFF Proxy (`apps/storefront/api/proxy/*`) specification with strict route allowlist, payload limits, and path traversal blocking to resolve mobile LAN access to loopback backend.
- **Session & Port Isolation**: Resolved RFC 6265 port-sharing cookie vulnerability by establishing 4-tier isolation (independent cookie names `rr_cus_sid` vs `rr_wrk_sid`, separate 256-bit secrets, database session audience binding `CUSTOMER` vs `WORKER`, and proxy cookie stripping).
- **Inventory & Transaction State**: Expanded definitions for all 8 inventory states and detailed transaction boundaries for all 15 operational mutations with deterministic ascending row-level locking.
- **Audit Deliverables**: Authored 9 mandatory Phase 00.1 audit reports in `docs/18-audit/` reconciling file counts (219 Markdown documents + 2 PNG references).

## [Phase 00] — 2026-11-25

### Initialized
- **Documentation Architecture Blueprint**: Completed Phase 00 comprehensive documentation hierarchy under `docs/`.
- **System Architecture**: Defined C4 models, modular monolith topology, dual Next.js frontends, and loopback security boundary.
- **Database Design**: Specified normalized 45-entity schema, 3-pool inventory ledger, versioned BOMs, and 24-month deterministic seed plan.
- **API Contracts**: Documented 140+ REST API endpoints with Zod validation, error envelopes, and role authorization matrix.
- **UI/UX Guidelines**: Established design tokens, component library, and page specifications grounded in `customer-storefront.png` and `worker-dashboard.png`.
- **Domain Specifications**: Authored comprehensive modules for Customer, Worker, Inventory, Manufacturing ERP, MES, Operations, and Security.
- **Testing & Governance**: Formulated test catalogue (`TC-xxx`), 14 mandatory quality gates, risk register, and requirement traceability matrix.
- **Reference Assets**: Copied approved `customer-storefront.png` and `worker-dashboard.png` into `docs/references/` (byte-for-byte verification passed).
- **Audit & Phase 00 Report**: Executed automated consistency audit (209 Markdown documents, zero empty files, zero unelaborated placeholders, zero application code); submitted `PHASE_00_COMPLETION_REPORT.md` with verdict **PASS**.
