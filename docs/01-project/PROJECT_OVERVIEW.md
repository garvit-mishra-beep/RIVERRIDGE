# PROJECT_OVERVIEW — RIVERRIDGE Platform Architecture

> **Classification:** CONFIRMED-BUSINESS-CONTEXT & CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/01-project/PROJECT_OVERVIEW.md`  
> **Requirement Traceability:** DEC-001, DEC-002, DEC-004, DEC-014, DEC-015

---

## 1. Business Context & Origins

The business operates a dedicated, in-house garment manufacturing facility specializing in men's apparel—specifically formal and casual shirts, tailored and casual trousers, and knitted/textured T-shirts. Historically, the business has operated exclusively through traditional wholesale distribution channels, selling bulk production runs to regional distributors, institutional buyers, and multi-brand retail outlets.

The business currently possesses **no direct-to-consumer (D2C) e-commerce presence**. The executive leadership has identified a strategic opportunity to capture retail margins, establish direct customer relationships, and control brand narrative by launching an owned digital flagship store.

However, existing off-the-shelf e-commerce solutions (such as basic Shopify or WooCommerce storefronts) create a dangerous operational silo: they track only finished goods inventory and remain completely disconnected from the factory floor, raw material inventories, fabric sourcing, and production schedules. To solve this, **RIVERRIDGE** unites a consumer-grade e-commerce storefront with an integrated, modern Manufacturing Execution System (MES) and Enterprise Resource Planning (ERP) platform.

---

## 2. Core Problem Statements

1. **Inventory Blindness & Stockouts**:
   Wholesale bulk orders and online retail orders compete for the same physical production runs without coordinated allocation rules, resulting in either catastrophic overselling or conservative over-buffering.
2. **Manufacturing Disconnect**:
   Sales demand signals do not translate into automated production schedules or raw material procurement plans. Material shortages are discovered only when fabric reaches the cutting table.
3. **Traceability Deficits**:
   The factory lacks real-time batch and roll-level tracking. If a fabric roll suffers from color bleeding or tensile defects, there is no mechanism to trace which finished garments and retail customer orders were impacted.
4. **Disjointed Wholesale & Retail Operations**:
   Wholesale buyers require custom pricing tiers, bulk quantity allocations, and offline payment recording, while retail customers require instantaneous checkout, card/UPI payments, and automated dispatch tracking.

---

## 3. Product Vision & Solution Scope

RIVERRIDGE delivers an integrated platform operating on a single unified relational database:

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 RIVERRIDGE PLATFORM                                    │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
                    ┌───────────────────────┴───────────────────────┐
                    ▼                                               ▼
     ┌─────────────────────────────┐                 ┌─────────────────────────────┐
     │      D2C STOREFRONT         │                 │       WORKER PORTAL         │
     │      (apps/storefront)      │                 │    (apps/worker-portal)     │
     │  - Contemporary Luxury UX   │                 │  - Operational Control      │
     │  - 95% Premium, 5% Quirky   │                 │  - 0% Quirky Enterprise UX  │
     │  - 60 Curated Products      │                 │  - Strict Loopback Binding  │
     │  - 900+ Producible SKUs     │                 │  - Full ERP & MES Modules   │
     │  - Persistent Shopping Bag  │                 │  - Hybrid Stock Allocations │
     │  - Simulated Payments       │                 │  - Multi-tier Approvals     │
     │  - Self-service After-sales │                 │  - Deterministic Analytics  │
     └──────────────┬──────────────┘                 └──────────────┬──────────────┘
                    │                                               │
                    └───────────────────────┬───────────────────────┘
                                            ▼
                    ┌───────────────────────────────────────────────┐
                    │            CENTRAL API & DATABASE             │
                    │        (apps/api & PostgreSQL 16)             │
                    │  - Modular Monolith Architecture              │
                    │  - Double-Entry Inventory & Financial Ledgers │
                    │  - End-to-End Raw Material & Batch Tracking   │
                    │  - Role-Based Access Control (RBAC)           │
                    └───────────────────────────────────────────────┘
```

---

## 4. Key Differentiators of the Prototype

- **Real Persistent Architecture**: Unlike decorative clickable mockups or throwaway prototypes, RIVERRIDGE runs a full PostgreSQL 16 relational database with Prisma ORM, strict database constraints, and ACID transactions.
- **Strict Boundary Isolation**: Storefront and Worker portals are completely isolated. Customers on a local Wi-Fi network cannot discover, inspect, or authorize worker endpoints.
- **Deterministic 24-Month Dataset**: The platform is pre-seeded with 24 months of coherent, interconnected business history—2,000 retail orders, 250 wholesale orders, 150 production orders, and 500 QC inspections—enabling immediate, realistic demonstration without manual setup.
- **Zero Cloud/Docker Friction**: The prototype executes natively on Windows using local Node.js and PostgreSQL processes, ensuring complete offline presentation reliability.
