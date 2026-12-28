# PERMISSION_MATRIX — Fine-Grained Module & Action Access Grid

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/07-worker/PERMISSION_MATRIX.md`  
> **Requirement Traceability:** DEC-016, Section 3.2

---

## 1. Complete Permissions Mapping

All actions require an explicit permission token. Default is strictly **DENY**.

| Module | Action Token | Description | Roles Permitted |
|---|---|---|---|
| Dashboard | `DASHBOARD_VIEW` | View overview KPIs and sales charts. | All Roles |
| Orders | `ORDERS_VIEW` | View retail order list and details. | Owner, GM, InvMgr, Fulfill, Support |
| Orders | `ORDERS_PACK` | Advance order status to PACKED. | Owner, GM, Fulfill |
| Orders | `ORDERS_DISPATCH`| Record tracking and mark DISPATCHED. | Owner, GM, Fulfill |
| Inventory | `INVENTORY_VIEW` | View 3-pool stock balances. | Owner, GM, InvMgr, ProdMgr, Fulfill |
| Inventory | `INVENTORY_TRANSFER`| Reallocate stock between pools/warehouses.| Owner, GM, InvMgr |
| Inventory | `INVENTORY_ADJUST` | Record physical discrepancy adjustments. | Owner, GM, InvMgr |
| Manufacturing| `MES_VIEW` | View production plans, batches, machines.| Owner, GM, ProdMgr, QC |
| Manufacturing| `MES_EXECUTE` | Advance work orders across stages. | Owner, GM, ProdMgr |
| Quality | `QC_EXECUTE` | Record pass/rework/reject dispositions. | Owner, GM, QC |
| Procurement | `PO_APPROVE` | Approve purchase orders for materials. | Owner, GM |
| Finance | `FINANCE_VIEW` | View revenue, COGS, and gross margins. | Owner, GM |
| Admin | `WORKERS_MANAGE`| Provision and deactivate worker accounts.| Owner |
| Admin | `DEMO_RESET` | Execute protected database reset. | Owner |
