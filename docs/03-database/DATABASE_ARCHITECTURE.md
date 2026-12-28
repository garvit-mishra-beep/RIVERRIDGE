# DATABASE_ARCHITECTURE — Relational Architecture & Storage Engine

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/03-database/DATABASE_ARCHITECTURE.md`  
> **Requirement Traceability:** DEC-014, DEC-015, Section 12  
> **Active Environment:** PostgreSQL 19.0 on Port 5433 | Prisma 7.10.1 (`@prisma/adapter-pg`)

---

## 1. Relational Database Principles

The **RIVERRIDGE** data tier is powered by **PostgreSQL 19.0** running on port **5433**, operating as the single canonical source of truth for all commercial, inventory, manufacturing, financial, and operational records. The schema adheres to strict Third Normal Form (3NF) principles for transactional master data while maintaining immutable, append-only ledgers for stock movements and financial audit events.

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 POSTGRESQL 19.0 ENGINE (PORT 5433)                     │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
        ┌───────────────────────────────────┼───────────────────────────────────┐
        ▼                                   ▼                                   ▼
┌──────────────────────┐        ┌──────────────────────┐        ┌──────────────────────┐
│  1. TRANSACTIONAL    │        │  2. DOUBLE-ENTRY     │        │  3. DETERMINISTIC    │
│     MASTER DATA      │        │     LEDGERS          │        │     DEMO BASELINE    │
│ - Products & SKUs    │        │ - Stock Movements    │        │ - 24-Month History   │
│ - Customer Accounts  │        │ - Material Issues    │        │ - 21 Target Entities │
│ - Supplier Catalogs  │        │ - Financial Entries  │        │ - Protected CLI Reset│
│ - Production Orders  │        │ - Audit Event Trails │        │ - Disposable Test DB │
└──────────────────────┘        └──────────────────────┘        └──────────────────────┘
```

---

## 2. Key Data Architecture Invariants

1. **ACID Transactional Guarantees**:
   Every state mutation spanning multiple domains (e.g., checkout reserving stock, or QC approving garments into finished goods) executes inside a PostgreSQL ACID transaction managed by Prisma (`prisma.$transaction`).
2. **Pessimistic Row-Level Locking (`SELECT ... FOR UPDATE`)**:
   High-concurrency inventory operations acquire explicit row locks on `stock_positions` records before evaluating available quantities, preventing double-allocation and negative inventory.
3. **Immutable History**:
   Completed orders, stock movements, quality inspection logs, and financial transactions are never updated or deleted. Corrections must be recorded via compensating reversal records.
4. **Money Precision**:
   All monetary amounts are stored as integer minor units (paise: `BIGINT` or `INTEGER`, where ₹1.00 = 100 paise). Authoritative arithmetic never uses JavaScript floating-point numbers.
5. **UTC Timestamping**:
   All timestamps are stored in UTC (`TIMESTAMP WITH TIME ZONE`). User interfaces format timestamps dynamically to Indian Standard Time (`Asia/Calcutta`, UTC+5:30).
6. **Physical Stock Separation**:
   Raw material batches (300) are strictly separated from individual fabric rolls (1,200).
7. **Hybrid Inventory Allocation**:
   Finished goods inventory is partitioned across three distinct pools per warehouse: `ONLINE`, `WHOLESALE`, and `SHARED`.
8. **Decoupled Order and Payment Statuses**:
   Order status (`PENDING`, `CONFIRMED`, `SHIPPED`, `DELIVERED`, `CANCELLED`) operates independently of payment status (`PENDING`, `COD_PENDING`, `PAID`, `FAILED`, `REFUNDED`). Confirmed COD orders commit inventory prior to physical cash collection.

---

## 4. Canonical Schema Inventory & Object Counts (DB-001 Reconciliation)

In Phase 02.1, an exhaustive database catalog audit reconciled the initial 65-model approximation against the complete, production-ready schema. The production PostgreSQL schema contains exactly **90 application tables** plus **1 migration tracking table** (**91 total physical base tables**), **40 native PostgreSQL enums**, **91 Primary Keys**, **175 Foreign Keys**, **70 non-PK unique indexes**, **58 SQL CHECK constraints**, **0 triggers**, **0 functions**, and **0 views**.

### Summary of Physical Database Objects

| Database Object Type | Documented Target | Actual Physical Count | Audit Verdict | Architectural Note |
| :--- | :---: | :---: | :---: | :--- |
| **Prisma Application Models** | 90 | 90 | **MATCH** | Canonical Prisma models in `schema.prisma` |
| **Total Physical Base Tables** | 91 | 91 | **MATCH** | 90 application tables + `_prisma_migrations` |
| **Native PostgreSQL Enums** | 40 | 40 | **MATCH** | Created via `CREATE TYPE "EnumName" AS ENUM (...)` |
| **Primary Keys (PK)** | 91 | 91 | **MATCH** | UUID primary key on every single table |
| **Foreign Keys (FK)** | 175 | 175 | **MATCH** | Strict referential integrity; zero dangling references |
| **Physical Unique Indexes** | 70 | 70 | **MATCH** | Enforces natural keys, codes, idempotency, unique SKUs |
| **SQL CHECK Constraints** | 58 | 58 | **MATCH** | Enforces non-negative stock, rating bounds, price ceilings |
| **Database Triggers** | 0 | 0 | **MATCH** | Zero hidden side effects; all mutations managed by Express API |
| **Stored Functions / Procedures** | 0 | 0 | **MATCH** | Zero stored procs; all business logic inside server-side services |
| **Database Views** | 0 | 0 | **MATCH** | Normalized schema; queries constructed cleanly via Prisma/SQL |

### Canonical 90 Application Models by Domain

1. **Identity & Core Access (9 Models):**
   `User`, `Worker`, `Customer`, `Role`, `Permission`, `WorkerRole`, `RolePermission`, `UserSession`, `AuditLog`
2. **Catalog & Merchandise (8 Models):**
   `Category`, `Collection`, `Product`, `ProductCollection`, `ProductImage`, `ProductVariant`, `SizeGuide`, `CustomerReview`
3. **Inventory & Multi-Warehouse (5 Models):**
   `Warehouse`, `StorageZone`, `StockPosition`, `StockMovement`, `StockReservation`
4. **Direct-to-Consumer (Retail) E-Commerce (7 Models):**
   `CustomerCart`, `CartItem`, `CustomerWishlist`, `CustomerAddress`, `RetailOrder`, `OrderItem`, `Coupon`
5. **B2B Wholesale Operations (6 Models):**
   `WholesaleBuyer`, `WholesaleCreditLedger`, `WholesaleOrder`, `WholesaleOrderItem`, `PriceTier`, `PriceTierItem`
6. **Procurement & Supply Chain (8 Models):**
   `Supplier`, `RawMaterial`, `MaterialBatch`, `FabricRoll`, `MaterialStockPosition`, `MaterialMovement`, `PurchaseOrder`, `PurchaseOrderItem`
7. **Product Engineering & Multi-Level BOM (3 Models):**
   `BillOfMaterials`, `BomComponent`, `ManufacturingRoute`
8. **Shopfloor Execution (MES) & Machinery (6 Models):**
   `Machine`, `ProductionOrder`, `ManufacturingBatch`, `WorkOrder`, `WorkOrderOperation`, `WorkOrderTimeLog`
9. **Quality Assurance & Traceability (3 Models):**
   `QualityInspection`, `FinishedGoodsReceipt`, `MaterialInspection`
10. **Packaging, Shipping & Logistics (5 Models):**
    `Shipment`, `ShipmentItem`, `DispatchRecord`, `DispatchItem`, `ShippingManifest`
11. **Returns, Exchanges & Inspections (7 Models):**
    `ReturnRequest`, `ReturnItem`, `ReturnReceipt`, `ReturnInspection`, `ExchangeRequest`, `ExchangeFulfillment`, `RefundRecord`
12. **Financial Operations & Settlements (13 Models):**
    `SupplierInvoice`, `SupplierInvoiceItem`, `SupplierPayment`, `RetailInvoice`, `RetailInvoiceItem`, `PaymentSimulation`, `WholesaleInvoice`, `WholesaleInvoiceItem`, `WholesalePayment`, `GeneralLedgerAccount`, `FinancialTransaction`, `FinancialLedgerEntry`, `PaymentRefund`

---

## 5. Inventory Ledger & Mathematical Invariants (DB-002)

Finished goods inventory is partitioned across 3 warehouses (`WH-BLR-01`, `WH-DEL-01`, `WH-MUM-01`) and 3 pools (`ONLINE`, `WHOLESALE`, `SHARED`), yielding exactly:
$$\text{Total Stock Positions} = 960 \text{ SKUs} \times 3 \text{ Warehouses} \times 3 \text{ Pools} = 8,640 \text{ positions}$$

Across all 8,640 positions, the database strictly enforces:
1. **Available Stock Invariant**:
   $$\text{available} = \text{saleable\_on\_hand} - \text{reserved} - \text{committed}$$
2. **Non-Negative Inventory**:
   $$\text{available} \ge 0, \quad \text{saleable\_on\_hand} \ge 0, \quad \text{reserved} \ge 0, \quad \text{committed} \ge 0$$
3. **Double-Entry Stock Movement Conservation**:
   For every physical stock position, closing `saleable_on_hand` matches opening stock plus total inward movements minus total outward movements:
   $$\text{saleable\_on\_hand} = \sum \text{inflows} - \sum \text{outflows}$$

---

## 6. Financial Minor-Unit Precision & Reconciliation (DB-003)

All currency calculations are performed in integer paise ($1\text{ INR} = 100\text{ paise}$).
The baseline synthetic dataset reflects complete reconciliation across all 22 core metrics:
- **Retail GMV:** ₹1,10,77,980 (1,107,798,000 paise) across 2,000 retail orders
- **Retail Net Revenue:** ₹1,21,54,900 (1,215,489,968 paise) including GST
- **Wholesale Gross Value:** ₹12,78,14,943 (12,781,494,300 paise) across 250 wholesale orders
- **Wholesale Net Value:** ₹13,67,61,989 (13,676,198,892 paise)
- **Raw Material Procurement Spend:** ₹3,99,37,352 (3,993,735,194 paise)
- **Supplier Invoices Generated:** ₹3,96,27,847 (3,962,784,737 paise)
- **Supplier Payments Executed:** ₹3,41,20,890 (3,412,088,971 paise)
- **Supplier Outstanding Payables:** ₹55,06,958 (550,695,766 paise)
- **Finished Goods Inventory Valuation:** ₹1,30,85,09,610 (130,850,961,000 paise)

---

## 7. Protected Demonstration Reset & Concurrency Safety (DB-004 & DB-005)

- **Session Advisory Lock (`pg_try_advisory_lock(789456123)`):** Prevents concurrent reset collisions.
- **Safety Guards:** Mandatory `--confirm` flag, `NODE_ENV !== 'production'`, and host loopback verification.
- **Row-Level Lock Ordering:** Multi-row stock transfers sort records by ascending UUID prior to acquiring `SELECT ... FOR UPDATE`, eliminating deadlocks.
- **Deterministic Checksum (DB-009):** Canonical logical SHA-256 checksum across 10 core entities is bit-for-bit identical across multiple re-seeds:
  `6398401ac9cb9c0e0b682a1480c518e2a8f1d7bb0c2f0ade0d1bf66364ce220f`.

