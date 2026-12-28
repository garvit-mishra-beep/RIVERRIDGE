# MANUFACTURING_ARCHITECTURE — ERP/MES Domain Architecture

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/09-manufacturing/MANUFACTURING_ARCHITECTURE.md`  
> **Requirement Traceability:** DEC-004, DEC-009, Section 7

---

## 1. Manufacturing Systems Hierarchy

The factory execution environment bridges raw materials, engineering specifications, line scheduling, and quality assurance:

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               FACTORY OPERATIONS (ERP / MES)                           │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
        ┌───────────────────────────────────┼───────────────────────────────────┐
        ▼                                   ▼                                   ▼
┌──────────────────────┐        ┌──────────────────────┐        ┌──────────────────────┐
│ 1. PRODUCT           │        │ 2. MATERIAL SUPPLY   │        │ 3. SHOP FLOOR MES    │
│    ENGINEERING       │        │    & PROCUREMENT     │        │    EXECUTION         │
│ - Tech Specs         │        │ - Supplier Catalogs  │        │ - Work Orders        │
│ - Versioned BOMs     │        │ - Purchase Orders    │        │ - Routings (Cut/Sew) │
│ - Wastage Modeling   │        │ - Fabric Rolls & Lots│        │ - Worker Assignments │
│ - Component Overrides│        │ - Incoming QC        │        │ - Machine Downtime   │
└──────────────────────┘        └──────────────────────┘        └──────────────────────┘
```
