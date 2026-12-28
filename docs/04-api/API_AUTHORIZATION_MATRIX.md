# API_AUTHORIZATION_MATRIX — RBAC Permissions Grid

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/04-api/API_AUTHORIZATION_MATRIX.md`  
> **Requirement Traceability:** DEC-016, Section 3.2

---

## 1. Master Permissions Grid Across Worker Roles

| Domain Endpoint Family | Required Permission | Owner | General Manager | Inventory Manager | Production Manager | Quality Inspector | Fulfillment Worker | Customer Support |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `GET /api/v1/worker/dashboard/*` | `DASHBOARD_VIEW` | ALLOW | ALLOW | ALLOW | ALLOW | ALLOW | ALLOW | ALLOW |
| `GET /api/v1/worker/orders/*` | `ORDERS_VIEW` | ALLOW | ALLOW | ALLOW | DENY | DENY | ALLOW | ALLOW |
| `POST /api/v1/worker/orders/:id/pack` | `ORDERS_PACK` | ALLOW | ALLOW | DENY | DENY | DENY | ALLOW | DENY |
| `POST /api/v1/worker/orders/:id/dispatch` | `ORDERS_DISPATCH`| ALLOW | ALLOW | DENY | DENY | DENY | ALLOW | DENY |
| `GET /api/v1/worker/inventory/*` | `INVENTORY_VIEW` | ALLOW | ALLOW | ALLOW | ALLOW | DENY | ALLOW | DENY |
| `POST /api/v1/worker/inventory/transfers` | `INVENTORY_TRANSFER`| ALLOW | ALLOW | ALLOW | DENY | DENY | DENY | DENY |
| `POST /api/v1/worker/inventory/adjust` | `INVENTORY_ADJUST`| ALLOW | ALLOW | ALLOW | DENY | DENY | DENY | DENY |
| `GET /api/v1/worker/manufacturing/*` | `MES_VIEW` | ALLOW | ALLOW | DENY | ALLOW | ALLOW | DENY | DENY |
| `POST /api/v1/worker/manufacturing/advance` | `MES_EXECUTE` | ALLOW | ALLOW | DENY | ALLOW | DENY | DENY | DENY |
| `POST /api/v1/worker/quality/inspections` | `QC_EXECUTE` | ALLOW | ALLOW | DENY | DENY | ALLOW | DENY | DENY |
| `POST /api/v1/worker/procurement/pos` | `PO_APPROVE` | ALLOW | ALLOW | DENY | DENY | DENY | DENY | DENY |
| `GET /api/v1/worker/finance/*` | `FINANCE_VIEW` | ALLOW | ALLOW | DENY | DENY | DENY | DENY | DENY |
| `POST /api/v1/worker/admin/workers` | `WORKERS_MANAGE` | ALLOW | DENY | DENY | DENY | DENY | DENY | DENY |
| `POST /api/v1/worker/admin/demo-reset` | `DEMO_RESET` | ALLOW | DENY | DENY | DENY | DENY | DENY | DENY |
