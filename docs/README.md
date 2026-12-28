# RIVERRIDGE — Project Documentation Index

This directory contains the canonical architecture, specification, and implementation blueprints for the **RIVERRIDGE** D2C and manufacturing ERP platform.

---

## Table of Contents

### [01. Project Context & Requirements](file:///d:/Divya/docs/01-project/PROJECT_OVERVIEW.md)
1. [`PROJECT_OVERVIEW.md`](file:///d:/Divya/docs/01-project/PROJECT_OVERVIEW.md) — High-level summary, executive background, and manufacturing context.
2. [`PROJECT_VISION.md`](file:///d:/Divya/docs/01-project/PROJECT_VISION.md) — Core value proposition, target audiences, and long-term roadmap.
3. [`PROJECT_SCOPE.md`](file:///d:/Divya/docs/01-project/PROJECT_SCOPE.md) — In-scope capabilities and operational boundaries for the prototype.
4. [`PROTOTYPE_REQUIREMENTS.md`](file:///d:/Divya/docs/01-project/PROTOTYPE_REQUIREMENTS.md) — Requirements for the interactive, local brand-approval demo.
5. [`FUNCTIONAL_REQUIREMENTS.md`](file:///d:/Divya/docs/01-project/FUNCTIONAL_REQUIREMENTS.md) — Master catalog of all functional requirements (`FR-xxx`).
6. [`NON_FUNCTIONAL_REQUIREMENTS.md`](file:///d:/Divya/docs/01-project/NON_FUNCTIONAL_REQUIREMENTS.md) — Performance, security, accessibility, and reliability metrics (`NFR-xxx`).
7. [`USER_TYPES.md`](file:///d:/Divya/docs/01-project/USER_TYPES.md) — Primary actors: Customer (with unauthenticated Guest state) and Worker.
8. [`DECISION_LOG.md`](file:///d:/Divya/docs/01-project/DECISION_LOG.md) — Non-negotiable decisions register (`DEC-001` to `DEC-022`).
9. [`ASSUMPTIONS.md`](file:///d:/Divya/docs/01-project/ASSUMPTIONS.md) — Documented working assumptions and provisional defaults.
10. [`OUT_OF_SCOPE.md`](file:///d:/Divya/docs/01-project/OUT_OF_SCOPE.md) — Explicitly deferred capabilities and non-goals.

### [02. System Architecture](file:///d:/Divya/docs/02-architecture/SYSTEM_ARCHITECTURE.md)
1. [`SYSTEM_ARCHITECTURE.md`](file:///d:/Divya/docs/02-architecture/SYSTEM_ARCHITECTURE.md) — High-level architecture, C4 container/component models, and boundaries.
2. [`TECHNOLOGY_STACK.md`](file:///d:/Divya/docs/02-architecture/TECHNOLOGY_STACK.md) — Locked technology stack, library versions, and rationale.
3. [`FILE_STRUCTURE.md`](file:///d:/Divya/docs/02-architecture/FILE_STRUCTURE.md) — Complete repository file manifest and module directory mapping.
4. [`FRONTEND_ARCHITECTURE.md`](file:///d:/Divya/docs/02-architecture/FRONTEND_ARCHITECTURE.md) — Next.js 14 App Router layout, BFF proxies, and state management.
5. [`BACKEND_ARCHITECTURE.md`](file:///d:/Divya/docs/02-architecture/BACKEND_ARCHITECTURE.md) — Express.js modular monolith, domain services, and repository layers.
6. [`MODULE_ARCHITECTURE.md`](file:///d:/Divya/docs/02-architecture/MODULE_ARCHITECTURE.md) — Bounded contexts, public contracts, and cross-domain events.
7. [`DATA_FLOW.md`](file:///d:/Divya/docs/02-architecture/DATA_FLOW.md) — End-to-end data flow diagrams from UI through DB and events.
8. [`STATE_MANAGEMENT.md`](file:///d:/Divya/docs/02-architecture/STATE_MANAGEMENT.md) — Client (Zustand), Server (TanStack Query), and Relational DB state models.
9. [`DEPENDENCY_MAP.md`](file:///d:/Divya/docs/02-architecture/DEPENDENCY_MAP.md) — Package dependency graphs and cross-module call rules.
10. [`ERROR_HANDLING.md`](file:///d:/Divya/docs/02-architecture/ERROR_HANDLING.md) — Standardized error envelopes, error codes, and exception boundaries.
11. [`LOGGING_ARCHITECTURE.md`](file:///d:/Divya/docs/02-architecture/LOGGING_ARCHITECTURE.md) — Pino structured logging, request correlation, and PII redaction.

### [03. Database Architecture](file:///d:/Divya/docs/03-database/DATABASE_ARCHITECTURE.md)
1. [`DATABASE_ARCHITECTURE.md`](file:///d:/Divya/docs/03-database/DATABASE_ARCHITECTURE.md) — PostgreSQL 16 design, storage engines, and ACID transaction rules.
2. [`DATABASE_SCHEMA.md`](file:///d:/Divya/docs/03-database/DATABASE_SCHEMA.md) — Full relational schema with tables, columns, data types, and nullability.
3. [`ER_DIAGRAM.md`](file:///d:/Divya/docs/03-database/ER_DIAGRAM.md) — Mermaid Entity-Relationship diagrams across all bounded contexts.
4. [`DATA_DICTIONARY.md`](file:///d:/Divya/docs/03-database/DATA_DICTIONARY.md) — Comprehensive attribute definitions and units of measurement.
5. [`ENTITY_RELATIONSHIPS.md`](file:///d:/Divya/docs/03-database/ENTITY_RELATIONSHIPS.md) — Foreign keys, cardinality, and cascade/restrict policies.
6. [`DATABASE_CONSTRAINTS.md`](file:///d:/Divya/docs/03-database/DATABASE_CONSTRAINTS.md) — Check constraints, unique indexes, and business invariants.
7. [`TRANSACTION_MANAGEMENT.md`](file:///d:/Divya/docs/03-database/TRANSACTION_MANAGEMENT.md) — Isolation levels, pessimistic row locks, and deadlock retries.
8. [`INDEXING_STRATEGY.md`](file:///d:/Divya/docs/03-database/INDEXING_STRATEGY.md) — B-tree, GiST, and compound indexes for high-throughput queries.
9. [`MIGRATION_STRATEGY.md`](file:///d:/Divya/docs/03-database/MIGRATION_STRATEGY.md) — Prisma migrations, forward-only migrations, and rollback procedures.
10. [`SEED_DATA_SPECIFICATION.md`](file:///d:/Divya/docs/03-database/SEED_DATA_SPECIFICATION.md) — 24-month deterministic dataset specification and entity counts.
11. [`DATA_RESET_STRATEGY.md`](file:///d:/Divya/docs/03-database/DATA_RESET_STRATEGY.md) — Protected owner-only database reset and reseeding mechanism.

### [04. API Specifications](file:///d:/Divya/docs/04-api/API_ARCHITECTURE.md)
1. [`API_ARCHITECTURE.md`](file:///d:/Divya/docs/04-api/API_ARCHITECTURE.md) — RESTful conventions, versioning, and proxy route allowlists.
2. [`API_SPECIFICATION.md`](file:///d:/Divya/docs/04-api/API_SPECIFICATION.md) — Global request/response contracts, headers, and pagination standards.
3. [`API_ENDPOINTS.md`](file:///d:/Divya/docs/04-api/API_ENDPOINTS.md) — Detailed specifications for all 140+ endpoints across public/customer/worker routes.
4. [`REQUEST_RESPONSE_FORMAT.md`](file:///d:/Divya/docs/04-api/REQUEST_RESPONSE_FORMAT.md) — JSON envelope standards, ISO timestamps, and currency minor units.
5. [`API_VALIDATION.md`](file:///d:/Divya/docs/04-api/API_VALIDATION.md) — Zod schema validation rules and field error mappings.
6. [`API_ERROR_CODES.md`](file:///d:/Divya/docs/04-api/API_ERROR_CODES.md) — Enumerated application error codes and HTTP status mappings.
7. [`API_AUTHORIZATION_MATRIX.md`](file:///d:/Divya/docs/04-api/API_AUTHORIZATION_MATRIX.md) — RBAC route permissions, ownership checks, and token requirements.

### [05. UI/UX Design System](file:///d:/Divya/docs/05-design/DESIGN_PHILOSOPHY.md)
1. [`DESIGN_PHILOSOPHY.md`](file:///d:/Divya/docs/05-design/DESIGN_PHILOSOPHY.md) — Core principles: 95% premium / 5% quirky (storefront) and 0% quirky (worker).
2. [`DESIGN_SYSTEM.md`](file:///d:/Divya/docs/05-design/DESIGN_SYSTEM.md) — Unified design tokens, spacing grid, and UI primitives.
3. [`COLOR_PALETTE.md`](file:///d:/Divya/docs/05-design/COLOR_PALETTE.md) — Brand colors (Ivory, Ink Black, Burgundy, Warm Stone) and semantic palettes.
4. [`TYPOGRAPHY.md`](file:///d:/Divya/docs/05-design/TYPOGRAPHY.md) — Editorial serif typography scale and functional sans-serif UI type.
5. [`DESIGN_TOKENS.md`](file:///d:/Divya/docs/05-design/DESIGN_TOKENS.md) — CSS custom properties and Tailwind token mappings.
6. [`COMPONENT_LIBRARY.md`](file:///d:/Divya/docs/05-design/COMPONENT_LIBRARY.md) — Reusable UI component specs (Buttons, Cards, Modals, Forms, Tables).
7. [`CUSTOMER_UI_GUIDELINES.md`](file:///d:/Divya/docs/05-design/CUSTOMER_UI_GUIDELINES.md) — Storefront styling rules, editorial hero, and collection presentation.
8. [`WORKER_UI_GUIDELINES.md`](file:///d:/Divya/docs/05-design/WORKER_UI_GUIDELINES.md) — Operational dashboard guidelines, high-density data tables, and metrics.
9. [`CUSTOMER_PAGE_SPECIFICATIONS.md`](file:///d:/Divya/docs/05-design/CUSTOMER_PAGE_SPECIFICATIONS.md) — Complete specifications for all 30 customer page routes.
10. [`WORKER_PAGE_SPECIFICATIONS.md`](file:///d:/Divya/docs/05-design/WORKER_PAGE_SPECIFICATIONS.md) — Complete specifications for all worker portal modules and views.
11. [`RESPONSIVE_DESIGN.md`](file:///d:/Divya/docs/05-design/RESPONSIVE_DESIGN.md) — Breakpoint behaviors (390px, 768px, 1024px, 1440px).
12. [`ACCESSIBILITY.md`](file:///d:/Divya/docs/05-design/ACCESSIBILITY.md) — WCAG 2.2 AA standards, keyboard navigation, focus rings, and ARIA attributes.
13. [`ANIMATION_GUIDELINES.md`](file:///d:/Divya/docs/05-design/ANIMATION_GUIDELINES.md) — Purposeful micro-transitions and `prefers-reduced-motion`.
14. [`ASSET_GUIDELINES.md`](file:///d:/Divya/docs/05-design/ASSET_GUIDELINES.md) — Local photography storage, aspect ratios, and format requirements.
15. [`DESIGN_ANTI_PATTERNS.md`](file:///d:/Divya/docs/05-design/DESIGN_ANTI_PATTERNS.md) — Explicitly prohibited design elements (gradients, glassmorphism, AI slop).
16. [`VISUAL_REFERENCES.md`](file:///d:/Divya/docs/05-design/VISUAL_REFERENCES.md) — Analysis of approved references and mandatory visual mappings.

### [06. Customer Workflows](file:///d:/Divya/docs/06-customer/CUSTOMER_WORKFLOW.md)
1. [`CUSTOMER_WORKFLOW.md`](file:///d:/Divya/docs/06-customer/CUSTOMER_WORKFLOW.md) — End-to-end customer journey from discovery to delivery.
2. [`CUSTOMER_AUTHENTICATION.md`](file:///d:/Divya/docs/06-customer/CUSTOMER_AUTHENTICATION.md) — Signup, login, password security, and session management.
3. [`PRODUCT_DISCOVERY.md`](file:///d:/Divya/docs/06-customer/PRODUCT_DISCOVERY.md) — Navigation, search filtering, category browsing, and pagination.
4. [`PRODUCT_DETAILS.md`](file:///d:/Divya/docs/06-customer/PRODUCT_DETAILS.md) — Variant selection, pricing display, size guides, and stock status.
5. [`WISHLIST.md`](file:///d:/Divya/docs/06-customer/WISHLIST.md) — Wishlist management, SKU resolution, and move-to-bag operations.
6. [`SHOPPING_CART.md`](file:///d:/Divya/docs/06-customer/SHOPPING_CART.md) — Guest cart persistence, login merge, and price revalidation.
7. [`CHECKOUT.md`](file:///d:/Divya/docs/06-customer/CHECKOUT.md) — Address validation, delivery calculation, coupon application, and order review.
8. [`PAYMENT_SIMULATION.md`](file:///d:/Divya/docs/06-customer/PAYMENT_SIMULATION.md) — Simulated UPI, Card, and COD checkout flows.
9. [`CUSTOMER_ACCOUNT.md`](file:///d:/Divya/docs/06-customer/CUSTOMER_ACCOUNT.md) — Profile management, saved addresses, and security settings.
10. [`ORDER_TRACKING.md`](file:///d:/Divya/docs/06-customer/ORDER_TRACKING.md) — Real-time simulated fulfillment timeline and event history.
11. [`CANCELLATIONS.md`](file:///d:/Divya/docs/06-customer/CANCELLATIONS.md) — Pre-dispatch cancellation workflow and stock release.
12. [`RETURNS_AND_EXCHANGES.md`](file:///d:/Divya/docs/06-customer/RETURNS_AND_EXCHANGES.md) — Return request creation, eligibility checks, and exchange reservation.
13. [`CUSTOMER_SUPPORT.md`](file:///d:/Divya/docs/06-customer/CUSTOMER_SUPPORT.md) — Contact inquiries, FAQ resolution, and newsletter subscriptions.

### [07. Worker Portal](file:///d:/Divya/docs/07-worker/WORKER_WORKFLOW.md)
1. [`WORKER_WORKFLOW.md`](file:///d:/Divya/docs/07-worker/WORKER_WORKFLOW.md) — Daily operational workflows and module interactions.
2. [`WORKER_AUTHENTICATION.md`](file:///d:/Divya/docs/07-worker/WORKER_AUTHENTICATION.md) — Private loopback login, session revocation, and security controls.
3. [`WORKER_DASHBOARD.md`](file:///d:/Divya/docs/07-worker/WORKER_DASHBOARD.md) — Executive KPIs, sales trends, inventory breakdown, and order queues.
4. [`WORKER_MANAGEMENT.md`](file:///d:/Divya/docs/07-worker/WORKER_MANAGEMENT.md) — Worker accounts, activation/deactivation, and credential resets.
5. [`ROLE_MANAGEMENT.md`](file:///d:/Divya/docs/07-worker/ROLE_MANAGEMENT.md) — Role definitions, permission assignment, and least-privilege principles.
6. [`PERMISSION_MATRIX.md`](file:///d:/Divya/docs/07-worker/PERMISSION_MATRIX.md) — Comprehensive RBAC permissions grid across all system modules.
7. [`PRODUCT_MANAGEMENT.md`](file:///d:/Divya/docs/07-worker/PRODUCT_MANAGEMENT.md) — Product creation, variant configuration, media upload, and publishing.
8. [`CATEGORY_MANAGEMENT.md`](file:///d:/Divya/docs/07-worker/CATEGORY_MANAGEMENT.md) — Category taxonomy, subcategories, and navigation hierarchies.
9. [`COLLECTION_MANAGEMENT.md`](file:///d:/Divya/docs/07-worker/COLLECTION_MANAGEMENT.md) — Curated seasonal collections and product membership.
10. [`PRICING_AND_DISCOUNTS.md`](file:///d:/Divya/docs/07-worker/PRICING_AND_DISCOUNTS.md) — MRP, selling price, coupon configuration, and bulk tiers.
11. [`CUSTOMER_MANAGEMENT.md`](file:///d:/Divya/docs/07-worker/CUSTOMER_MANAGEMENT.md) — Customer profile lookup, order history, and account assistance.
12. [`WORKER_SETTINGS.md`](file:///d:/Divya/docs/07-worker/WORKER_SETTINGS.md) — System preferences, low-stock thresholds, and demo reset controls.

### [08. Finished Goods & Hybrid Inventory](file:///d:/Divya/docs/08-inventory/INVENTORY_ARCHITECTURE.md)
1. [`INVENTORY_ARCHITECTURE.md`](file:///d:/Divya/docs/08-inventory/INVENTORY_ARCHITECTURE.md) — Central inventory architecture, warehouses, and storage locations.
2. [`HYBRID_INVENTORY_MODEL.md`](file:///d:/Divya/docs/08-inventory/HYBRID_INVENTORY_MODEL.md) — Three-pool allocation (Wholesale, Online, Shared) and math formulas.
3. [`SKU_MANAGEMENT.md`](file:///d:/Divya/docs/08-inventory/SKU_MANAGEMENT.md) — SKU numbering schemes, barcode generation, and variant mapping.
4. [`WAREHOUSE_MANAGEMENT.md`](file:///d:/Divya/docs/08-inventory/WAREHOUSE_MANAGEMENT.md) — Multi-warehouse tracking, zones, racks, and bins.
5. [`STOCK_ALLOCATION.md`](file:///d:/Divya/docs/08-inventory/STOCK_ALLOCATION.md) — Inter-pool transfers, channel reservation rules, and authorization.
6. [`STOCK_RESERVATION.md`](file:///d:/Divya/docs/08-inventory/STOCK_RESERVATION.md) — Atomic checkout reservations, 15-minute TTL, and cleanup jobs.
7. [`STOCK_TRANSFERS.md`](file:///d:/Divya/docs/08-inventory/STOCK_TRANSFERS.md) — Inter-warehouse transfer workflows, in-transit status, and receipt.
8. [`STOCK_MOVEMENT_LEDGER.md`](file:///d:/Divya/docs/08-inventory/STOCK_MOVEMENT_LEDGER.md) — Immutable double-entry inventory ledger and audit records.
9. [`INVENTORY_RECONCILIATION.md`](file:///d:/Divya/docs/08-inventory/INVENTORY_RECONCILIATION.md) — Physical audit counts, discrepancy reporting, and adjustments.
10. [`INVENTORY_VALUATION.md`](file:///d:/Divya/docs/08-inventory/INVENTORY_VALUATION.md) — Weighted average and actual batch costing for finished stock.
11. [`OVERSELLING_PREVENTION.md`](file:///d:/Divya/docs/08-inventory/OVERSELLING_PREVENTION.md) — High-concurrency pessimistic locking and anti-oversell guarantees.

### [09. Manufacturing ERP & MES](file:///d:/Divya/docs/09-manufacturing/MANUFACTURING_ARCHITECTURE.md)
1. [`MANUFACTURING_ARCHITECTURE.md`](file:///d:/Divya/docs/09-manufacturing/MANUFACTURING_ARCHITECTURE.md) — End-to-end ERP/MES domain architecture and data boundaries.
2. [`MANUFACTURING_WORKFLOW.md`](file:///d:/Divya/docs/09-manufacturing/MANUFACTURING_WORKFLOW.md) — Master workflow from raw material to finished goods receipt.
3. [`SUPPLIER_MANAGEMENT.md`](file:///d:/Divya/docs/09-manufacturing/SUPPLIER_MANAGEMENT.md) — Supplier directory, lead times, quality ratings, and terms.
4. [`PROCUREMENT.md`](file:///d:/Divya/docs/09-manufacturing/PROCUREMENT.md) — Deterministic shortage recommendations and procurement approvals.
5. [`PURCHASE_ORDERS.md`](file:///d:/Divya/docs/09-manufacturing/PURCHASE_ORDERS.md) — PO lifecycle, approval gates, partial receiving, and invoice matching.
6. [`RAW_MATERIAL_INVENTORY.md`](file:///d:/Divya/docs/09-manufacturing/RAW_MATERIAL_INVENTORY.md) — Raw material masters, units, warehouse locations, and thresholds.
7. [`FABRIC_ROLL_TRACKING.md`](file:///d:/Divya/docs/09-manufacturing/FABRIC_ROLL_TRACKING.md) — Fabric roll tracking, dye lots, roll lengths, and inspection status.
8. [`BILL_OF_MATERIALS.md`](file:///d:/Divya/docs/09-manufacturing/BILL_OF_MATERIALS.md) — Master and variant-specific BOM structures, components, and yields.
9. [`BOM_VERSIONING.md`](file:///d:/Divya/docs/09-manufacturing/BOM_VERSIONING.md) — BOM revision lifecycle, approvals, substitutions, and pinning.
10. [`PRODUCTION_PLANNING.md`](file:///d:/Divya/docs/09-manufacturing/PRODUCTION_PLANNING.md) — Hybrid production order generation, demand signals, and approvals.
11. [`DEMAND_FORECASTING.md`](file:///d:/Divya/docs/09-manufacturing/DEMAND_FORECASTING.md) — Rule-based demand forecasting and reorder threshold logic.
12. [`CAPACITY_PLANNING.md`](file:///d:/Divya/docs/09-manufacturing/CAPACITY_PLANNING.md) — Factory floor throughput, machine availability, and shift scheduling.
13. [`MANUFACTURING_EXECUTION.md`](file:///d:/Divya/docs/09-manufacturing/MANUFACTURING_EXECUTION.md) — MES execution engine, stage transitions, and work order tracking.
14. [`PRODUCTION_BATCHES.md`](file:///d:/Divya/docs/09-manufacturing/PRODUCTION_BATCHES.md) — Batch management, unique batch IDs, and production timelines.
15. [`WORK_IN_PROGRESS.md`](file:///d:/Divya/docs/09-manufacturing/WORK_IN_PROGRESS.md) — Stage-by-stage WIP quantity conservation and line balance.
16. [`WORKFORCE_ALLOCATION.md`](file:///d:/Divya/docs/09-manufacturing/WORKFORCE_ALLOCATION.md) — Operator skills, station assignments, and labour tracking.
17. [`MACHINE_MANAGEMENT.md`](file:///d:/Divya/docs/09-manufacturing/MACHINE_MANAGEMENT.md) — Machine catalog, maintenance logs, breakdowns, and downtime.
18. [`QUALITY_CONTROL.md`](file:///d:/Divya/docs/09-manufacturing/QUALITY_CONTROL.md) — 4-stage QC (Incoming, In-Process, Finished Garment, Returns).
19. [`DEFECT_AND_REWORK.md`](file:///d:/Divya/docs/09-manufacturing/DEFECT_AND_REWORK.md) — Defect categorization, rework loop protocols, and scrap dispositions.
20. [`WASTE_MANAGEMENT.md`](file:///d:/Divya/docs/09-manufacturing/WASTE_MANAGEMENT.md) — Fabric offcuts, usable remnant tracking, and scrap disposal.
21. [`MANUFACTURING_COSTING.md`](file:///d:/Divya/docs/09-manufacturing/MANUFACTURING_COSTING.md) — Actual vs estimated batch costing (materials, labour, overhead).

### [10. Operations & Logistics](file:///d:/Divya/docs/10-operations/ORDER_MANAGEMENT.md)
1. [`ORDER_MANAGEMENT.md`](file:///d:/Divya/docs/10-operations/ORDER_MANAGEMENT.md) — Retail order processing, state transitions, and cancellation handling.
2. [`WHOLESALE_MANAGEMENT.md`](file:///d:/Divya/docs/10-operations/WHOLESALE_MANAGEMENT.md) — Wholesale buyer accounts, bulk pricing tiers, and bulk order flow.
3. [`ORDER_FULFILMENT.md`](file:///d:/Divya/docs/10-operations/ORDER_FULFILMENT.md) — Pick lists, packing verification, and dispatch operations.
4. [`PACKAGING_AND_DISPATCH.md`](file:///d:/Divya/docs/10-operations/PACKAGING_AND_DISPATCH.md) — Packaging specifications, label generation, and carrier handover.
5. [`SHIPPING_SIMULATION.md`](file:///d:/Divya/docs/10-operations/SHIPPING_SIMULATION.md) — Simulated courier milestones, tracking numbers, and delivery confirmation.
6. [`RETURN_MANAGEMENT.md`](file:///d:/Divya/docs/10-operations/RETURN_MANAGEMENT.md) — Return package receiving, quarantine handling, and inspection.
7. [`REFUND_MANAGEMENT.md`](file:///d:/Divya/docs/10-operations/REFUND_MANAGEMENT.md) — Refund eligibility calculation, simulation, and accounting ledger.
8. [`FINANCIAL_MANAGEMENT.md`](file:///d:/Divya/docs/10-operations/FINANCIAL_MANAGEMENT.md) — Simplified revenue, COGS, gross margin, and liability tracking.
9. [`BUSINESS_ANALYTICS.md`](file:///d:/Divya/docs/10-operations/BUSINESS_ANALYTICS.md) — Sales analytics, inventory velocity, and production KPIs.
10. [`REPORTING.md`](file:///d:/Divya/docs/10-operations/REPORTING.md) — Scheduled reports, dashboard aggregations, and CSV exports.
11. [`NOTIFICATION_SYSTEM.md`](file:///d:/Divya/docs/10-operations/NOTIFICATION_SYSTEM.md) — Internal operational alerts and simulated customer notifications.

### [11. Security Architecture](file:///d:/Divya/docs/11-security/SECURITY_ARCHITECTURE.md)
1. [`SECURITY_ARCHITECTURE.md`](file:///d:/Divya/docs/11-security/SECURITY_ARCHITECTURE.md) — Comprehensive security framework, principles, and controls.
2. [`THREAT_MODEL.md`](file:///d:/Divya/docs/11-security/THREAT_MODEL.md) — STRIDE threat modeling, attack surfaces, and mitigations.
3. [`AUTHENTICATION.md`](file:///d:/Divya/docs/11-security/AUTHENTICATION.md) — Server-side sessions, Argon2id hashing, and brute-force controls.
4. [`SESSION_MANAGEMENT.md`](file:///d:/Divya/docs/11-security/SESSION_MANAGEMENT.md) — Dual cookie namespaces (`rr_cus_sid`, `rr_wrk_sid`) and rotation.
5. [`AUTHORIZATION.md`](file:///d:/Divya/docs/11-security/AUTHORIZATION.md) — Route guards, ownership verification, and least privilege.
6. [`RBAC.md`](file:///d:/Divya/docs/11-security/RBAC.md) — Role-based access control engine and permission resolution.
7. [`PRIVATE_WORKER_ACCESS.md`](file:///d:/Divya/docs/11-security/PRIVATE_WORKER_ACCESS.md) — Strict loopback binding (`127.0.0.1`) and LAN barrier rules.
8. [`PASSWORD_SECURITY.md`](file:///d:/Divya/docs/11-security/PASSWORD_SECURITY.md) — Password policies, salting, hashing parameters, and reset flows.
9. [`CSRF_PROTECTION.md`](file:///d:/Divya/docs/11-security/CSRF_PROTECTION.md) — SameSite cookie enforcement, CSRF tokens, and origin checks.
10. [`INPUT_VALIDATION.md`](file:///d:/Divya/docs/11-security/INPUT_VALIDATION.md) — Zod schema validation, data sanitization, and SQLi/XSS defense.
11. [`RATE_LIMITING.md`](file:///d:/Divya/docs/11-security/RATE_LIMITING.md) — In-memory token bucket rate limiting on sensitive endpoints.
12. [`AUDIT_LOGGING.md`](file:///d:/Divya/docs/11-security/AUDIT_LOGGING.md) — Immutable audit logs for sensitive operations and security events.
13. [`DATA_PRIVACY.md`](file:///d:/Divya/docs/11-security/DATA_PRIVACY.md) — Local privacy policies, customer data handling, and PII protection.

### [12. Business Rules & Invariants](file:///d:/Divya/docs/12-business-rules/BUSINESS_RULES.md)
1. [`BUSINESS_RULES.md`](file:///d:/Divya/docs/12-business-rules/BUSINESS_RULES.md) — Master catalog of business rules across all domains.
2. [`BUSINESS_INVARIANTS.md`](file:///d:/Divya/docs/12-business-rules/BUSINESS_INVARIANTS.md) — Non-negotiable mathematical, inventory, and state invariants.
3. [`STATE_TRANSITIONS.md`](file:///d:/Divya/docs/12-business-rules/STATE_TRANSITIONS.md) — Formal state machines (Orders, Batches, POs, Returns).
4. [`EXCEPTION_HANDLING.md`](file:///d:/Divya/docs/12-business-rules/EXCEPTION_HANDLING.md) — Domain exceptions, payment failures, and stockout recovery.
5. [`EDGE_CASES.md`](file:///d:/Divya/docs/12-business-rules/EDGE_CASES.md) — Concurrent races, last-unit stock, and partial deliveries.
6. [`APPROVAL_WORKFLOWS.md`](file:///d:/Divya/docs/12-business-rules/APPROVAL_WORKFLOWS.md) — Multi-tier approval thresholds for POs, plans, and adjustments.
7. [`PROTOTYPE_POLICIES.md`](file:///d:/Divya/docs/12-business-rules/PROTOTYPE_POLICIES.md) — Provisional demo defaults and configurability rules.

### [13. Development Roadmap](file:///d:/Divya/docs/13-development/DEVELOPMENT_ROADMAP.md)
1. [`DEVELOPMENT_ROADMAP.md`](file:///d:/Divya/docs/13-development/DEVELOPMENT_ROADMAP.md) — Sequential 20-phase delivery plan and milestone milestones.
2. [`PHASE_DEPENDENCIES.md`](file:///d:/Divya/docs/13-development/PHASE_DEPENDENCIES.md) — Inter-phase dependency graph and early vertical slice rationale.
3. [`CODING_STANDARDS.md`](file:///d:/Divya/docs/13-development/CODING_STANDARDS.md) — TypeScript, React, and Express coding conventions.
4. [`NAMING_CONVENTIONS.md`](file:///d:/Divya/docs/13-development/NAMING_CONVENTIONS.md) — File, route, database, and variable naming standards.
5. [`GIT_WORKFLOW.md`](file:///d:/Divya/docs/13-development/GIT_WORKFLOW.md) — Branching strategy, PR guidelines, and conventional commits.
6. [`PACKAGE_MANAGEMENT.md`](file:///d:/Divya/docs/13-development/PACKAGE_MANAGEMENT.md) — pnpm workspace structure and shared library dependencies.
7. [`ENVIRONMENT_VARIABLES.md`](file:///d:/Divya/docs/13-development/ENVIRONMENT_VARIABLES.md) — Configuration schemas and `.env.example` specifications.
8. [`IMPLEMENTATION_PROTOCOL.md`](file:///d:/Divya/docs/13-development/IMPLEMENTATION_PROTOCOL.md) — Mandatory step-by-step engineering cycle for all phases.
9. [`REQUIREMENT_TRACEABILITY.md`](file:///d:/Divya/docs/13-development/REQUIREMENT_TRACEABILITY.md) — Master Requirements Traceability Matrix (RTM).

### [14. Testing & Quality Strategy](file:///d:/Divya/docs/14-testing/TESTING_STRATEGY.md)
1. [`TESTING_STRATEGY.md`](file:///d:/Divya/docs/14-testing/TESTING_STRATEGY.md) — Quality strategy, test pyramid, and automated framework setup.
2. [`UNIT_TESTING.md`](file:///d:/Divya/docs/14-testing/UNIT_TESTING.md) — Vitest domain unit test specifications and coverage goals.
3. [`INTEGRATION_TESTING.md`](file:///d:/Divya/docs/14-testing/INTEGRATION_TESTING.md) — Real database transaction tests and concurrent race testing.
4. [`END_TO_END_TESTING.md`](file:///d:/Divya/docs/14-testing/END_TO_END_TESTING.md) — Playwright cross-app E2E user journeys and viewport checks.
5. [`SECURITY_TESTING.md`](file:///d:/Divya/docs/14-testing/SECURITY_TESTING.md) — Network boundary penetration tests, CSRF, XSS, and RBAC checks.
6. [`PERFORMANCE_TESTING.md`](file:///d:/Divya/docs/14-testing/PERFORMANCE_TESTING.md) — Response time benchmarks and local database query profiling.
7. [`UI_UX_TESTING.md`](file:///d:/Divya/docs/14-testing/UI_UX_TESTING.md) — Visual regression against approved PNG references and contrast checks.
8. [`DATA_INTEGRITY_TESTING.md`](file:///d:/Divya/docs/14-testing/DATA_INTEGRITY_TESTING.md) — Inventory and financial ledger reconciliation assertions.
9. [`TEST_SCENARIOS.md`](file:///d:/Divya/docs/14-testing/TEST_SCENARIOS.md) — Master test scenario catalogue (`TC-xxx`).
10. [`REGRESSION_TESTING.md`](file:///d:/Divya/docs/14-testing/REGRESSION_TESTING.md) — Automated regression suites and phase gate checks.
11. [`ACCEPTANCE_CRITERIA.md`](file:///d:/Divya/docs/14-testing/ACCEPTANCE_CRITERIA.md) — The 14 mandatory quality gates for platform acceptance.

### [15. Deployment & Local Operations](file:///d:/Divya/docs/15-deployment/LOCAL_DEPLOYMENT.md)
1. [`LOCAL_DEPLOYMENT.md`](file:///d:/Divya/docs/15-deployment/LOCAL_DEPLOYMENT.md) — Native Windows local deployment topology and prerequisites.
2. [`POSTGRESQL_SETUP.md`](file:///d:/Divya/docs/15-deployment/POSTGRESQL_SETUP.md) — Local PostgreSQL installation, configuration, and credentials.
3. [`ENVIRONMENT_SETUP.md`](file:///d:/Divya/docs/15-deployment/ENVIRONMENT_SETUP.md) — Node.js, pnpm, and environment variable initialization.
4. [`APPLICATION_STARTUP.md`](file:///d:/Divya/docs/15-deployment/APPLICATION_STARTUP.md) — Single-command startup scripts and process orchestration.
5. [`LOCAL_NETWORK_ACCESS.md`](file:///d:/Divya/docs/15-deployment/LOCAL_NETWORK_ACCESS.md) — Configuring trusted LAN access for mobile storefront testing.
6. [`BACKUP_AND_RESTORE.md`](file:///d:/Divya/docs/15-deployment/BACKUP_AND_RESTORE.md) — Local database backup, snapshotting, and restoration procedures.
7. [`TROUBLESHOOTING.md`](file:///d:/Divya/docs/15-deployment/TROUBLESHOOTING.md) — Port conflict resolution, database recovery, and common fixes.

### [16. Demonstration Strategy](file:///d:/Divya/docs/16-demonstration/DEMO_DATASET.md)
1. [`DEMO_DATASET.md`](file:///d:/Divya/docs/16-demonstration/DEMO_DATASET.md) — 24-month business dataset, entity counts, and distribution curves.
2. [`DEMO_ACCOUNT_STRATEGY.md`](file:///d:/Divya/docs/16-demonstration/DEMO_ACCOUNT_STRATEGY.md) — Preconfigured customer and worker demonstration personas.
3. [`DEMO_SCENARIOS.md`](file:///d:/Divya/docs/16-demonstration/DEMO_SCENARIOS.md) — Scripted demonstration flows for the brand owner presentation.
4. [`DEMO_RESET.md`](file:///d:/Divya/docs/16-demonstration/DEMO_RESET.md) — Zero-downtime database reset mechanism back to baseline.
5. [`BRAND_OWNER_PRESENTATION.md`](file:///d:/Divya/docs/16-demonstration/BRAND_OWNER_PRESENTATION.md) — Comprehensive presenter script and talking points.
6. [`DEMO_READINESS_CHECKLIST.md`](file:///d:/Divya/docs/16-demonstration/DEMO_READINESS_CHECKLIST.md) — Pre-presentation verification checklist.

### [17. Governance & Risk Management](file:///d:/Divya/docs/17-governance/RISK_REGISTER.md)
1. [`RISK_REGISTER.md`](file:///d:/Divya/docs/17-governance/RISK_REGISTER.md) — Technical and business risk log, severity, and mitigation plans.
2. [`KNOWN_LIMITATIONS.md`](file:///d:/Divya/docs/17-governance/KNOWN_LIMITATIONS.md) — Documented constraints and simulation boundaries of the prototype.
3. [`TECHNICAL_DEBT.md`](file:///d:/Divya/docs/17-governance/TECHNICAL_DEBT.md) — Tracked technical debt and post-prototype refactoring items.
4. [`DEFERRED_REQUIREMENTS.md`](file:///d:/Divya/docs/17-governance/DEFERRED_REQUIREMENTS.md) — Features deferred to post-demonstration production phases.
5. [`FUTURE_EXPANSION.md`](file:///d:/Divya/docs/17-governance/FUTURE_EXPANSION.md) — Architecture readiness for womenswear, cloud deployment, and IoT.

### [18. Quality & Security Audit (Phase 00.1)](file:///d:/Divya/docs/18-audit/PHASE_00_DEEP_AUDIT_REPORT.md)
1. [`PHASE_00_DEEP_AUDIT_REPORT.md`](file:///d:/Divya/docs/18-audit/PHASE_00_DEEP_AUDIT_REPORT.md) — Comprehensive semantic, architectural, and security audit report.
2. [`PHASE_00_REMEDIATION_REPORT.md`](file:///d:/Divya/docs/18-audit/PHASE_00_REMEDIATION_REPORT.md) — Itemized remediation actions and verified corrections.
3. [`DOCUMENTATION_MANIFEST.md`](file:///d:/Divya/docs/18-audit/DOCUMENTATION_MANIFEST.md) — Complete 219-file repository documentation manifest and count reconciliation.
4. [`REQUIREMENTS_COVERAGE_REPORT.md`](file:///d:/Divya/docs/18-audit/REQUIREMENTS_COVERAGE_REPORT.md) — 10-point requirements traceability matrix verification.
5. [`ARCHITECTURE_CONSISTENCY_REPORT.md`](file:///d:/Divya/docs/18-audit/ARCHITECTURE_CONSISTENCY_REPORT.md) — System boundaries, loopback topology, and BFF proxy audit.
6. [`DATABASE_COVERAGE_REPORT.md`](file:///d:/Divya/docs/18-audit/DATABASE_COVERAGE_REPORT.md) — 45-entity relational schema coverage, constraints, and precision audit.
7. [`API_COVERAGE_REPORT.md`](file:///d:/Divya/docs/18-audit/API_COVERAGE_REPORT.md) — RESTful routes, Zod validation schemas, and RBAC matrix audit.
8. [`SECURITY_AUDIT_REPORT.md`](file:///d:/Divya/docs/18-audit/SECURITY_AUDIT_REPORT.md) — Penetration tests, cookie boundaries, session audiences, and network defenses.
9. [`PHASE_DEPENDENCY_AUDIT.md`](file:///d:/Divya/docs/18-audit/PHASE_DEPENDENCY_AUDIT.md) — 20-phase dependency graph and early vertical slice audit.

### [Phase Implementation Blueprints (00–19)](file:///d:/Divya/docs/phases/PHASE_00.md)
- [`PHASE_00.md`](file:///d:/Divya/docs/phases/PHASE_00.md) through [`PHASE_19.md`](file:///d:/Divya/docs/phases/PHASE_19.md) — Exhaustive execution specifications for all 20 development phases.
- [`reports/PHASE_REPORT_TEMPLATE.md`](file:///d:/Divya/docs/phases/reports/PHASE_REPORT_TEMPLATE.md) — Mandatory verification report template.
- [`reports/PHASE_00_COMPLETION_REPORT.md`](file:///d:/Divya/docs/phases/reports/PHASE_00_COMPLETION_REPORT.md) — Phase 00 completion audit and verification results.
