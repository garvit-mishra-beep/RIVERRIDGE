# WORKER_WORKFLOW — Internal Operational Lifecycle & Daily Tasks

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/07-worker/WORKER_WORKFLOW.md`  
> **Requirement Traceability:** DEC-012, Section 5

---

## 1. Daily Worker Workflow Sequence

```mermaid
flowchart TD
  Login[Loopback Login: 127.0.0.1:3001] --> Dashboard[Executive Overview Dashboard]
  Dashboard --> CheckKPIs[Review Revenue, Stock & Batch Alerts]
  CheckKPIs --> DispatchQueue[Order Fulfillment Queue]
  DispatchQueue --> PickPack[Pick, Pack & Dispatch Retail Orders]
  CheckKPIs --> ProdQueue[Manufacturing Queue]
  ProdQueue --> CheckShortage[Review Shortages & Approve POs]
  CheckShortage --> AdvanceMES[Advance MES Work Orders: Cut/Stitch/Finish]
  AdvanceMES --> RunQC[Execute Final Garment QC]
  RunQC --> Restock[Receive Grade A Units into Finished Stock]
  Restock --> Reallocate[Adjust Hybrid Pool Allocations]
```
