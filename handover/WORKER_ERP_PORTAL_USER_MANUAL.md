# RIVERRIDGE — Worker ERP & Admin Portal User Manual

**Access URL:** `http://127.0.0.1:3001` *(Strictly host loopback only; never accessible from mobile/LAN devices)*

---

## 1. Authorized Worker Sign-In Profiles (`/login`)

Every employee profile uses an independent Argon2id credential and server-enforced RBAC role:

| Persona | Employee Code | Role | Primary ERP Workspaces |
|---|---|---|---|
| **Meera Patel** | `EMP-001` | `OWNER` | Full system: Executive Overview, Finance, Analytics, Admin RBAC/Audit, Catalogue, Inventory, Fulfilment, Manufacturing |
| **Rajesh Varma** | `EMP-002` | `PRODUCTION_MANAGER` | Engineering BOM/Routings, MRP Planning, MES Factory Batches, Machines, Workforce (Finance/Admin restricted) |
| **Anita Desai** | `EMP-003` | `INVENTORY_MANAGER` | Multi-warehouse Inventory Overview, 3-Pool Transfers, Stock Adjustments, Cycle Counts, Quarantine |
| **Vikram Singh** | `EMP-004` | `QC_INSPECTOR` | MES Quality Inspections, Defect Recording, Rework Approvals, Finished Goods Release |

*(Refer to `handover/DEMO_SCENARIOS.md` or `apps/api/src/lib/credentials.ts` for designated local persona passwords.)*

---

## 2. Core ERP Workspaces

1. **Executive Overview (`/`) & Analytics (`/analytics`):** Live revenue, retail/wholesale order pipeline, active manufacturing batches, stock alerts, and global command search (`Ctrl+K`).
2. **Catalogue Administration (`/products`, `/categories`, `/collections`, `/attributes`, `/merchandising`, `/coupons`):** Draft -> Approval -> Publish lifecycle, multi-variant SKU matrix generation, retail/wholesale pricing tiers, and promotional coupons.
3. **3-Pool Hybrid Inventory (`/inventory/*`, `/warehouses`):** Manage Bengaluru (`WH-BLR-01`), Mumbai (`WH-MUM-02`), and Delhi NCR (`WH-DEL-03`) across segregated pools (`ONLINE`, `WHOLESALE`, `RESERVED_BUFFER`), pool transfers, physical cycle counts, and immutable stock ledgers.
4. **Retail Fulfilment & Wholesale (`/orders`, `/wholesale`, `/logistics`):** Pick/pack (`PACKED`), dispatch (`SHIPPED` + courier tracking), COD collection, wholesale B2B buyer credit & confirmed bulk dispatches (`WSO-00001`), and return inspection approvals.
5. **Procurement & Raw Materials (`/procurement`, `/raw-materials`):** Manage 40 suppliers, 80 materials, 1,200 dye-lot fabric rolls, PO creation, goods receipt QC, and supplier payables.
6. **Engineering & MRP Planning (`/engineering`, `/planning`):** Versioned BOM hierarchies, size-variant consumption overrides, ECR workflows, 6-stage routings, and capacity-aware MRP runs.
7. **Manufacturing Execution & Quality (`/manufacturing`, `/quality`):** Dispatch raw material bundles across Cutting -> Stitching -> Finishing -> QC -> Packaging -> FG Receipt, log machine downtime, approve rework, and reconcile batch costs.
8. **Finance, Ledger & Administration (`/finance`, `/reports`, `/admin/workers`, `/admin/roles`, `/admin/audit`):** Double-entry chart of accounts, FIFO inventory valuation layers, P&L statements, trial balance CSV exports, RBAC role permission matrices, and immutable audit logs.
