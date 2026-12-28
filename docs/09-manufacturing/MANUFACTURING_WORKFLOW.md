# MANUFACTURING_WORKFLOW — Master Workflow from Fiber to Finished Garment

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/09-manufacturing/MANUFACTURING_WORKFLOW.md`  
> **Requirement Traceability:** DEC-004, DEC-009, Section 7

---

## 1. Master Manufacturing Sequence

```mermaid
flowchart TD
  Demand[Demand Signal: Sales Velocity / Low Stock] --> Plan[Production Order Recommendation]
  Plan --> Approval[Manager Review & Approval]
  Approval --> BOMResolve[Resolve Versioned BOM Requirements]
  BOMResolve --> StockCheck{Raw Materials Available?}
  StockCheck -- No --> PO[Generate Shortage PO to Supplier]
  PO --> Receive[Receive Rolls into Quarantine]
  Receive --> RollQC[Incoming Fabric Inspection]
  RollQC --> ReleaseRaw[Release Approved Rolls to Stock]
  ReleaseRaw --> StockCheck
  StockCheck -- Yes --> ReserveMat[Reserve Fabric Rolls & Trims]
  ReserveMat --> ReleaseWO[Release MES Work Orders]
  ReleaseWO --> Cut[Stage 1: Precision Fabric Cutting]
  Cut --> Prep[Stage 2: Component Preparation: Collars/Cuffs]
  Prep --> Stitch[Stage 3: Assembly Stitching Line]
  Stitch --> Finish[Stage 4: Finishing: Buttonholes, Ironing]
  Finish --> GarmentQC[Stage 5: Final Garment QC Inspection]
  GarmentQC --> Pass{Grade A Pass?}
  Pass -- Yes --> Pack[Stage 6: Labeling & Boxing]
  Pass -- No: Minor --> Rework[Rework Loop: Repair Stitching]
  Rework --> GarmentQC
  Pass -- No: Major --> Scrap[Scrap / Downcycle Write-off]
  Pack --> FGReceipt[Idempotent Finished Goods Receipt]
  FGReceipt --> Allocate[Allocate to Wholesale/Online/Shared Pools]
```
