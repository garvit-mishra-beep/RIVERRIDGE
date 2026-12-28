# WORKER_PAGE_SPECIFICATIONS — Operational Views & Actions

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/05-design/WORKER_PAGE_SPECIFICATIONS.md`  
> **Requirement Traceability:** Section 5

---

## 1. Operational Workspace Screens

1. **Executive Overview Dashboard (`/`)**:
   - 4 Top Metric Cards: Total Revenue, Total Orders, Available Stock, Active Production.
   - Sales Performance bar chart with 6-month historical view.
   - Active Production highlight card with progress bar, due date, and batch size.
   - Recent Orders table with status badges and action menu.
   - Inventory Allocation donut chart showing Wholesale (40%), Online (35%), and Shared (25%) distribution.
2. **Retail Order Management (`/operations/orders`)**:
   - Multi-status filter tabs (`All`, `Processing`, `Packed`, `Dispatched`, `Delivered`).
   - Order detail drawer with pick list, barcode scan simulator, and carrier dispatch form.
3. **Hybrid Inventory Management (`/operations/inventory`)**:
   - 3-pool allocation table by SKU and warehouse.
   - Stock transfer modal enabling instantaneous uncommitted stock reallocation between pools.
   - Physical count audit dialog for discrepancy adjustments.
4. **MES Production Batches (`/operations/manufacturing/batches`)**:
   - Kanban board of active batches across stages (Cutting → Stitching → Finishing → QC → Packaging).
   - Advance stage action with input/output quantity verification and worker assignment.
5. **Quality Control Inspections (`/operations/quality/inspections`)**:
   - Inspection log queue with disposition actions (Grade A Pass, Rework, Reject).
