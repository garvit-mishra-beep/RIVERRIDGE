# ER_DIAGRAM — Entity-Relationship Diagrams by Bounded Context

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/03-database/ER_DIAGRAM.md`  
> **Requirement Traceability:** DEC-014, Section 12  
> **Schema Version:** 65 Models, 41 Enums in Prisma 7 / PostgreSQL 19

---

## 1. Commerce, Catalog & Hybrid Inventory Subdomain ERD

```mermaid
erDiagram
  CUSTOMERS ||--o{ RETAIL_ORDERS : places
  CUSTOMERS ||--o{ CUSTOMER_ADDRESSES : maintains
  CUSTOMERS ||--o{ CARTS : creates
  CUSTOMERS ||--o{ WISHLISTS : saves
  CUSTOMERS ||--o{ PRODUCT_REVIEWS : writes

  CATEGORIES ||--o{ PRODUCTS : categorizes
  COLLECTIONS ||--o{ COLLECTION_PRODUCTS : contains
  PRODUCTS ||--o{ COLLECTION_PRODUCTS : included_in
  PRODUCTS ||--|{ PRODUCT_VARIANTS : defines
  PRODUCTS ||--o{ PRODUCT_MEDIA : features
  PRODUCTS ||--o{ SIZE_GUIDES : specifies
  PRODUCTS ||--o{ BOMS : engineered_as

  PRODUCT_VARIANTS ||--o{ ORDER_ITEMS : ordered_as
  PRODUCT_VARIANTS ||--|{ STOCK_POSITIONS : tracked_in
  PRODUCT_VARIANTS ||--o{ WHOLESALE_ORDER_ITEMS : ordered_wholesale
  PRODUCT_VARIANTS ||--o{ PRODUCTION_ORDERS : manufactured_as

  WAREHOUSES ||--|{ STORAGE_ZONES : contains
  WAREHOUSES ||--|{ STOCK_POSITIONS : holds
  STOCK_POSITIONS ||--o{ STOCK_RESERVATIONS : reserves
  STOCK_POSITIONS ||--o{ STOCK_MOVEMENTS : logs
  STOCK_POSITIONS ||--o{ STOCK_RECONCILIATIONS : audits

  RETAIL_ORDERS ||--|{ ORDER_ITEMS : contains
  RETAIL_ORDERS ||--o{ PAYMENT_SIMULATIONS : records
  RETAIL_ORDERS ||--o{ FULFILMENT_ORDERS : fulfilled_via
  RETAIL_ORDERS ||--o{ RETURN_REQUESTS : initiates

  FULFILMENT_ORDERS ||--|{ SHIPMENTS : packages
  SHIPMENTS ||--|{ SHIPMENT_ITEMS : contains
  SHIPMENTS ||--o{ TRACKING_EVENTS : tracks

  RETURN_REQUESTS ||--|{ RETURN_ITEMS : specifies
  RETURN_ITEMS ||--o{ RETURN_INSPECTIONS : graded_by
  RETURN_ITEMS ||--o{ EXCHANGE_REQUESTS : replaces_with
  RETAIL_ORDERS ||--o{ REFUND_RECORDS : refunds
```

---

## 2. Manufacturing, Procurement & MES Subdomain ERD

```mermaid
erDiagram
  SUPPLIERS ||--o{ PURCHASE_ORDERS : receives
  SUPPLIERS ||--o{ SUPPLIER_MATERIALS : quotes
  SUPPLIERS ||--o{ MATERIAL_BATCHES : ships
  SUPPLIERS ||--o{ SUPPLIER_INVOICES : bills
  SUPPLIER_INVOICES ||--o{ SUPPLIER_PAYMENTS : paid_by

  RAW_MATERIALS ||--o{ SUPPLIER_MATERIALS : supplied_as
  RAW_MATERIALS ||--|{ MATERIAL_BATCHES : received_as
  RAW_MATERIALS ||--|{ BOM_COMPONENTS : consumed_in
  RAW_MATERIALS ||--|{ MATERIAL_STOCK_POSITIONS : held_as

  MATERIAL_BATCHES ||--|{ FABRIC_ROLLS : tracked_as
  MATERIAL_BATCHES ||--o{ DYE_LOTS : matches
  MATERIAL_BATCHES ||--o{ QUALITY_INSPECTIONS : inspected_by

  BOMS ||--|{ BOM_VERSIONS : versions
  BOM_VERSIONS ||--|{ BOM_COMPONENTS : specifies
  BOM_VERSIONS ||--o{ BOM_VARIANT_OVERRIDES : overrides

  PRODUCTION_ORDERS ||--|{ MANUFACTURING_BATCHES : releases
  PRODUCTION_ORDERS ||--o{ MATERIAL_REQUIREMENTS : calculates
  MANUFACTURING_ROUTES ||--|{ ROUTE_STAGES : sequences
  MANUFACTURING_ROUTES ||--o{ MANUFACTURING_BATCHES : executes

  MANUFACTURING_BATCHES ||--|{ WORK_ORDERS : divides_into
  WORK_ORDERS ||--o{ WORKFORCE_ASSIGNMENTS : assigns
  WORK_ORDERS ||--o{ MATERIAL_CONSUMPTIONS : records
  WORK_ORDERS ||--o{ MANUFACTURING_COSTS : accumulates
  MACHINES ||--o{ WORK_ORDERS : operates_on
  MACHINES ||--o{ MACHINE_DOWNTIME : logs

  MANUFACTURING_BATCHES ||--o{ QUALITY_INSPECTIONS : inspected_by
  QUALITY_INSPECTIONS ||--o{ DEFECT_RECORDS : identifies
  QUALITY_INSPECTIONS ||--o{ REWORK_ORDERS : triggers
  QUALITY_INSPECTIONS ||--o{ FINISHED_GOODS_RECEIPTS : approves_into
  FINISHED_GOODS_RECEIPTS ||--o{ FINISHED_GOODS_BATCHES : stores_as
```

---

## 3. Wholesale B2B Commerce Subdomain ERD

```mermaid
erDiagram
  WHOLESALE_BUYERS ||--o{ WHOLESALE_ORDERS : places
  WHOLESALE_BUYERS ||--o{ WHOLESALE_PRICING : contracts
  WHOLESALE_ORDERS ||--|{ WHOLESALE_ORDER_ITEMS : specifies
  PRODUCT_VARIANTS ||--o{ WHOLESALE_PRICING : priced_as
  PRODUCT_VARIANTS ||--o{ WHOLESALE_ORDER_ITEMS : ordered_as
```

---

## 4. Identity, RBAC & Security Subdomain ERD

```mermaid
erDiagram
  WORKERS ||--|{ WORKER_ROLES : assigned_to
  ROLES ||--|{ WORKER_ROLES : has_members
  ROLES ||--|{ ROLE_PERMISSIONS : grants
  PERMISSIONS ||--|{ ROLE_PERMISSIONS : granted_in
  WORKERS ||--o{ SESSIONS : authenticates
  WORKERS ||--o{ AUDIT_LOGS : performs_action
  CUSTOMERS ||--o{ SESSIONS : authenticates
  CUSTOMERS ||--o{ AUDIT_LOGS : performs_action
```
