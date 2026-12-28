# INVENTORY_ARCHITECTURE — Central Inventory Architecture & Warehouses

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/08-inventory/INVENTORY_ARCHITECTURE.md`  
> **Requirement Traceability:** DEC-003, Section 6.1

---

## 1. Central Inventory Domain Model

The finished goods inventory engine manages physical stock across warehouses while logically partitioning saleable quantities into channel pools:

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               CENTRAL FINISHED INVENTORY                               │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
        ┌───────────────────────────────────┼───────────────────────────────────┐
        ▼                                   ▼                                   ▼
┌──────────────────────┐        ┌──────────────────────┐        ┌──────────────────────┐
│ Warehouse 1: Central │        │ Warehouse 2: North   │        │ Warehouse 3: Return  │
│ (Main Factory Depot) │        │ (Regional Hub)       │        │ (Quarantine Depot)   │
└──────────┬───────────┘        └──────────┬───────────┘        └──────────┬───────────┘
           │                               │                               │
           └───────────────────────┬───────┴───────────────────────────────┘
                                   │
                                   ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        LOGICAL ALLOCATION POOLS (PER SKU)                              │
│                                                                                        │
│  ┌──────────────────────────┐  ┌──────────────────────────┐  ┌──────────────────────┐  │
│  │ 1. WHOLESALE-ONLY POOL   │  │ 2. ONLINE-ONLY POOL      │  │ 3. SHARED POOL       │  │
│  │ Dedicated to B2B bulk    │  │ Dedicated to D2C website │  │ Dynamically claimable│  │
│  │ distributor orders.      │  │ customer checkout.       │  │ by either channel.   │  │
│  └──────────────────────────┘  └──────────────────────────┘  └──────────────────────┘  │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```
