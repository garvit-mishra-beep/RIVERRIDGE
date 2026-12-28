# SEED_DATA_SPECIFICATION — 24-Month Deterministic Demo Dataset

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/03-database/SEED_DATA_SPECIFICATION.md`  
> **Requirement Traceability:** DEC-013, DEC-019, Section 11

---

## 1. Mandatory Seed Entity Counts

The platform must seed an extensive, cross-referenced 24-month business history with the exact following counts:

| Domain | Entity Type | Required Seed Count | Specification Notes |
|---|---|---|---|
| **Catalog** | Unique Product Parents | **60** | 20 Shirts, 20 Trousers, 20 T-Shirts. |
| **Catalog** | Valid Producible SKUs | **900+** | Realistic size/color combinations (average 15 per product). |
| **Identity** | Customers | **500** | Realistic Indian demographics, addresses, and purchase histories. |
| **Commercial** | Retail Orders | **2,000** | Distributed across 24 months with seasonal spikes. |
| **Wholesale** | Wholesale Buyers | **50** | Regional distributors and institutional buyers. |
| **Wholesale** | Wholesale Orders | **250** | Bulk order transactions with tier pricing. |
| **Procurement**| Approved Suppliers | **40** | Fabric mills, trim manufacturers, packaging vendors. |
| **Procurement**| Purchase Orders | **200** | Inbound raw material orders with partial deliveries. |
| **Materials** | Raw Material Types | **80** | Fabrics (Cotton, Linen, Silk), threads, buttons, zippers. |
| **Materials** | Raw Material Batches | **300** | Inbound supplier lots/batches with mill test certificates and bulk QC. |
| **Materials** | Fabric Rolls | **1,200** | Individual physical rolls associated with batches (avg. 4 rolls per batch, with length, width, shade, barcode). |
| **Engineering**| Bill of Materials (BOM) | **180** | Master BOMs and variant overrides covering all 900+ SKUs. |
| **Planning** | Production Orders | **150** | Demand-driven manufacturing orders. |
| **Execution** | Active MES Batches | **15** | Live in-progress batches displayed on worker dashboard. |
| **Workforce** | Factory Workers | **50** | Tailors, cutters, inspectors, warehouse staff. |
| **Machinery** | Factory Machines | **60** | Juki sewing machines, Eastman cutting tables, iron presses. |
| **Quality** | QC Inspections | **500** | Multi-stage inspection records across incoming, in-process, finished. |
| **Facilities** | Warehouses | **3** | Central Warehouse, North Hub, Return Quarantine. |
| **Marketing** | Seasonal Collections | **10** | Curated style edits (e.g., The Formal Edit, Summer Studio). |
| **After-Sales**| Returns & Exchanges | **150** | Customer return requests with inspection dispositions. |
| **Marketing** | Promotional Coupons | **20** | Active, percentage-based, and expired promotional codes. |
| **History** | Business History | **24 Months** | Chronologically consistent transactions from 2024 to 2026. |

---

## 2. Topological Seeding Sequence

To guarantee foreign key referential integrity without cyclic constraint violations, seeds must execute in the following exact order:
1. System roles, permissions, and worker accounts.
2. Warehouses and internal storage bin locations.
3. Product categories, subcategories, and 60 parent products.
4. Variants, attributes, and 900+ valid SKU records.
5. Curated collections, collection product associations, and size guides.
6. Suppliers, raw material masters, 300 raw material batches, and associated fabric rolls.
7. Bill of Materials (BOMs) and component line items.
8. Factory machines and maintenance logs.
9. 500 customer accounts, delivery address books, and payment preferences.
10. Purchase orders, partial deliveries, and incoming QC inspections.
11. Production orders, 150 historical batches, and 15 active MES work orders.
12. Finished goods opening stock allocations across 3 pools and initial movement ledgers.
13. 2,000 retail orders, payments, shipments, and customer tracking events.
14. 250 wholesale bulk orders and channel fulfillment logs.
15. 150 customer return requests, quarantine receipts, and simulated refunds.
16. Structured audit log entries, operational notifications, and KPI snapshots.
