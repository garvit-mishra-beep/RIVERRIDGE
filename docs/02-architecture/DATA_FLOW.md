# DATA_FLOW — End-to-End System Data Flows & Lifecycles

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/DATA_FLOW.md`  
> **Requirement Traceability:** DEC-017, Section 7.7

---

## 1. End-to-End Customer Purchase to Dispatch Flow

```mermaid
sequenceDiagram
  autonumber
  actor Customer as Customer (Storefront)
  participant BFF as Storefront BFF Proxy
  participant API as Express API (Checkout)
  participant Inv as Inventory Service
  participant DB as PostgreSQL 16
  actor Worker as Warehouse Worker

  Customer->>BFF: POST /api/checkout/submit (Items, Address, Payment Method)
  BFF->>API: POST /api/v1/customer/checkout (Validated Session)
  activate API
  API->>DB: BEGIN TRANSACTION
  API->>Inv: Acquire Stock Reservation (Pessimistic Row Lock)
  Inv->>DB: SELECT * FROM stock_allocations WHERE sku_id = $1 FOR UPDATE
  Inv->>DB: INSERT INTO stock_reservations (qty, expires_at = NOW() + 15m)
  API->>DB: INSERT INTO orders (status = 'CONFIRMED', payment_status = 'PAID')
  API->>Inv: Commit Stock (Convert Reservation to Commitment)
  Inv->>DB: UPDATE stock_allocations SET committed = committed + qty
  API->>DB: COMMIT TRANSACTION
  API-->>BFF: 201 Created (Order #RR-1042)
  deactivate API
  BFF-->>Customer: Display Order Confirmation Screen

  Worker->>API: GET /api/v1/worker/orders?status=CONFIRMED
  API-->>Worker: Order #RR-1042 in queue
  Worker->>API: POST /api/v1/worker/orders/RR-1042/pack
  Worker->>API: POST /api/v1/worker/orders/RR-1042/dispatch (Carrier: "BlueDart Express", Tracking: "BD-90412")
  activate API
  API->>DB: BEGIN TRANSACTION
  API->>DB: UPDATE orders SET status = 'DISPATCHED'
  API->>Inv: Deduct Physical On-Hand Stock
  Inv->>DB: UPDATE stock_allocations SET on_hand = on_hand - qty, committed = committed - qty
  Inv->>DB: INSERT INTO stock_movements (type = 'DISPATCH', qty = -qty)
  API->>DB: COMMIT TRANSACTION
  API-->>Worker: 200 OK
  deactivate API
  Customer->>BFF: GET /api/orders/RR-1042/tracking
  BFF-->>Customer: Shows "Dispatched" with BlueDart tracking timeline
```

---

## 2. Manufacturing Demand to Restock Flow

```mermaid
sequenceDiagram
  autonumber
  participant Stock as Stock Monitor
  participant Plan as Production Planning
  participant Proc as Procurement Service
  participant Raw as Raw Materials (Rolls)
  participant MES as Shop Floor MES
  participant QC as Quality Control
  participant Inv as Finished Inventory

  Stock->>Plan: Trigger: SKU-SH-OXF-WHT-M falls below threshold (10 units remaining)
  Plan->>Plan: Generate Production Recommendation (Batch B-1042: 500 units)
  Plan->>Proc: Check Material Availability against BOM-0012-V1
  Proc-->>Plan: Shortage Detected: 945m White Cotton Fabric
  Proc->>Proc: Create PO #PO-0842 to Supplier "Vardhman Textiles"
  Proc->>Raw: Receive 10 Fabric Rolls into Quarantine
  Raw->>QC: Inspect Incoming Rolls (9 Pass, 1 Reject)
  QC-->>Raw: 9 Rolls (900m) Released to Available Stock
  Plan->>MES: Release Batch B-1042 to Production
  MES->>Raw: Issue Rolls to Cutting Stage (Record Consumption)
  MES->>MES: Progress through Cutting -> Stitching -> Finishing
  MES->>QC: Submit 500 Garments for Final Inspection
  QC->>QC: Inspect Garments: 480 Pass (Grade A), 15 Rework, 5 Reject
  QC->>Inv: Release 480 Grade A Units to Finished Stock
  Inv->>Inv: Allocate: 240 Online, 140 Wholesale, 100 Shared
```
