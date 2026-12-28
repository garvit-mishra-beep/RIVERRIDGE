# ROLE_MANAGEMENT — Role Definitions & Principle of Least Privilege

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/07-worker/ROLE_MANAGEMENT.md`  
> **Requirement Traceability:** DEC-016, Section 3.2

---

## 1. Standard Role Definitions

1. `OWNER`: Unrestricted system access, demo reset authority, worker account provisioning.
2. `GENERAL_MANAGER`: Full view/edit rights across commerce, inventory, manufacturing, and analytics.
3. `INVENTORY_MANAGER`: Stock allocations, warehouse transfers, discrepancy audits.
4. `PRODUCTION_MANAGER`: Production orders, batch scheduling, machine maintenance, MES routing.
5. `QUALITY_INSPECTOR`: Quality inspections across incoming, in-process, finished, and returns.
6. `FULFILLMENT_WORKER`: Picking, packing, shipping label generation, dispatch.
7. `CUSTOMER_SUPPORT`: View order details, tracking milestones, customer inquiry handling.
