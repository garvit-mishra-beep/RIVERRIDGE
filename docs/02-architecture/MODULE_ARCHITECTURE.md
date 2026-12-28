# MODULE_ARCHITECTURE — Bounded Contexts & Inter-Module Contracts

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/MODULE_ARCHITECTURE.md`  
> **Requirement Traceability:** DEC-014, Section 10.2

---

## 1. Domain Bounded Contexts

The RIVERRIDGE platform is decomposed into **seven cohesive Bounded Contexts**:

```mermaid
graph TD
  subgraph CustomerContext[1. Customer & Commerce Context]
    AuthMod[Auth & Sessions]
    CartMod[Cart & Bag]
    CheckoutMod[Checkout Engine]
    OrderMod[Retail Orders]
  end

  subgraph InventoryContext[2. Inventory & Logistics Context]
    StockMod[Hybrid 3-Pool Stock]
    WholesaleMod[Wholesale Orders]
    LogisticsMod[Pick, Pack & Dispatch]
  end

  subgraph ManufacturingContext[3. Manufacturing & MES Context]
    PlanMod[Production Planning]
    MESMod[Shop Floor Execution]
    QCMod[4-Stage Quality Control]
    CostMod[Manufacturing Costing]
  end

  subgraph EngineeringContext[4. Product Engineering Context]
    CatalogMod[Product Catalog]
    BOMMod[Bill of Materials]
    SpecMod[Technical Specifications]
  end

  subgraph ProcurementContext[5. Procurement & Supply Context]
    SupplierMod[Supplier Management]
    POMod[Purchase Orders]
    RawMod[Fabric Rolls & Trims]
  end

  subgraph FinanceContext[6. Finance & Analytics Context]
    LedgerMod[Financial Ledgers]
    ReportMod[Operational Analytics]
  end

  subgraph AdminContext[7. Governance & Administration Context]
    WorkerMod[Worker RBAC]
    AuditMod[Audit Logging]
    ResetMod[Demo DB Reset]
  end

  CheckoutMod -->|Reserve Stock| StockMod
  OrderMod -->|Commit Stock| StockMod
  StockMod -->|Trigger Shortage| PlanMod
  PlanMod -->|Resolve Materials| BOMMod
  PlanMod -->|Generate Shortage| POMod
  POMod -->|Receive Materials| RawMod
  RawMod -->|Issue to Line| MESMod
  MESMod -->|Garment QC| QCMod
  QCMod -->|Release Finished Units| StockMod
  StockMod -->|Fulfill Orders| LogisticsMod
  OrderMod -->|Record Revenue| LedgerMod
  MESMod -->|Record Batch Cost| LedgerMod
```

---

## 2. Cross-Domain Transaction Rules

1. **Direct In-Process Service Calls**: Modules invoke public service methods of other modules via TypeScript interfaces. Circular dependencies between modules are strictly forbidden.
2. **Transaction Propagation**: Cross-module operations that require transactional atomicity (e.g., Checkout reserving inventory, or QC releasing finished goods into stock) share a Prisma transaction context (`tx: Prisma.TransactionClient`).
3. **Domain Event Bus**: Non-blocking side-effects (such as generating internal operational alerts or writing audit logs) are published to an asynchronous in-memory event emitter.
