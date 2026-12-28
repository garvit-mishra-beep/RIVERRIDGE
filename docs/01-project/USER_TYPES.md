# USER_TYPES — Actors, Principals & Access Boundaries

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/01-project/USER_TYPES.md`  
> **Requirement Traceability:** DEC-001, DEC-002, DEC-016

---

## 1. Primary User Types (DEC-001)

The platform formally recognizes **exactly two primary user types**:

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        RIVERRIDGE USER TYPES                           │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
           ┌────────────────────────┴────────────────────────┐
           ▼                                                 ▼
┌──────────────────────┐                          ┌──────────────────────┐
│       CUSTOMER       │                          │        WORKER        │
│  (Storefront Access) │                          │  (Portal Access)     │
└──────────┬───────────┘                          └──────────┬───────────┘
           │                                                 │
     ┌─────┴─────┐                                     ┌─────┴─────┐
     ▼           ▼                                     ▼           ▼
┌─────────┐ ┌─────────┐                           ┌─────────┐ ┌─────────┐
│  Guest  │ │ Account │                           │  Owner  │ │Operator │
│ (Unauth)│ │ (Auth)  │                           │ (Full)  │ │(Scoped) │
└─────────┘ └─────────┘                           └─────────┘ └─────────┘
```

1. **Customer**:
   - Consumers interacting with the public storefront.
   - Operates in either an **Unauthenticated Guest State** (browsing, cart creation) or an **Authenticated Customer State** (account profile, checkout, order tracking, returns).
   - *Strict Boundary*: Customers possess zero access to worker routes, internal APIs, or internal business data.
2. **Worker**:
   - Internal employees and executives interacting with the private worker operational portal.
   - Identified by internal account credentials created exclusively by the Owner or authorized administrators.
   - *Strict Boundary*: Workers cannot register publicly. Worker access is governed by fine-grained Role-Based Access Control (RBAC).

> **ARCHITECTURAL INVARIANT**:  
> A "Guest" is an unauthenticated state of a Customer, NOT a distinct third user type. Wholesale buyers are represented as business entities in the database managed by authorized workers, not a self-registering portal user type in this prototype.

---

## 2. Worker Roles & Responsibilities

Internal roles are configurable permission sets assigned to worker accounts:

| Internal Role | Operational Scope | Default Access Permissions |
|---|---|---|
| **Owner (Executive)** | Master operational and financial oversight. | Unrestricted access across all modules; exclusive authority to reset demo database and manage global permissions. |
| **General Manager** | Cross-department operational execution. | Full view/edit rights across Orders, Inventory, Manufacturing, Procurement, and Logistics; restricted from demo reset. |
| **Inventory Manager** | Finished goods and warehouse logistics. | Full control over inventory pools, inter-warehouse transfers, physical counts, and stock reconciliation. |
| **Production Manager**| Factory floor MES and planning. | Full authority over production orders, batch releases, machine scheduling, workforce allocation, and routings. |
| **Procurement Officer**| Material sourcing and PO management. | Authority to draft and manage purchase orders, track supplier lead times, and receive incoming raw materials. |
| **Quality Inspector** | Multi-stage quality control. | Authority to execute incoming, in-process, finished garment, and return QC inspections and record defect dispositions. |
| **Fulfillment Worker**| Warehouse pick, pack, and dispatch. | Access to order packing queues, barcode verification, shipping label generation, and carrier dispatch handover. |
| **Customer Support** | Post-purchase assistance. | View customer orders, tracking milestones, and assist with filing return/exchange requests. |
