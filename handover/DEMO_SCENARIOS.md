# RIVERRIDGE — Demonstration Credentials & Scenarios

**Audience Separation:** Customer Storefront accounts (`Port 3000`) and Worker ERP accounts (`Port 3001`) occupy strictly separated authentication tables, Argon2id hashes, cookie namespaces (`rr_cus_sid` vs `rr_wrk_sid`), and CSRF audiences.

---

## 1. Local Demonstration Persona Credentials

| Audience | Portal URL | Identifier / Email | Password | Role / Scope |
|---|---|---|---|---|
| **Customer** | `http://localhost:3000` (or Wi-Fi LAN `:3000`) | `arjun.sharma@example.com` | `<DEMO_CUSTOMER_PASSWORD in local .env>` | Shopper: Checkout, Orders, Tracking, Returns |
| **Brand Owner** | `http://127.0.0.1:3001` *(Loopback Only)* | `EMP-001` (`meera.patel@riverridge.internal`) | `<DEMO_OWNER_PASSWORD in local .env>` | `OWNER` — Full 73-permission governance |
| **Production Manager** | `http://127.0.0.1:3001` *(Loopback Only)* | `EMP-002` (`rajesh.varma@riverridge.internal`) | `<DEMO_MANAGER_PASSWORD in local .env>` | `PRODUCTION_MANAGER` — Engineering, Planning, MES (23 perms) |
| **Inventory Manager** | `http://127.0.0.1:3001` *(Loopback Only)* | `EMP-003` (`anita.desai@riverridge.internal`) | `<DEMO_INVENTORY_PASSWORD in local .env>` | `INVENTORY_MANAGER` — Warehouses, 3-Pool Transfers, Audits |
| **QC Inspector** | `http://127.0.0.1:3001` *(Loopback Only)* | `EMP-004` (`vikram.singh@riverridge.internal`) | `<DEMO_QC_PASSWORD in local .env>` | `QC_INSPECTOR` — Inspections & Quality Approval |

*(Note: 46 additional synthetic workers and 499 synthetic customers remain locked for dataset realism.)*

---

## 2. Core Walkthrough Scenarios

1. **Scenario A — Smartphone Checkout -> Laptop Fulfilment -> Customer Tracking:**
   - Open `http://<LAN-IP>:3000` on phone (via `START_RIVERRIDGE.cmd` QR), sign in as `arjun.sharma@example.com`, add shirt to bag, apply coupon `AUTUMN20` or `CHELSEA15`, checkout with simulated UPI payment.
   - Switch to laptop Worker Portal (`EMP-001`), open `/orders`, confirm live order arrival, run Pick/Pack + Dispatch (`carrierName` + tracking number), then refresh Order Tracking on smartphone to show instant status transition to `SHIPPED`.
2. **Scenario B — Hybrid 3-Pool Inventory & Anti-Overselling (`EMP-003`):**
   - Open `/inventory/pools` showing `ONLINE`, `WHOLESALE`, and `RESERVED_BUFFER` across `WH-BLR-01`, `WH-MUM-02`, and `WH-DEL-03`. Note committed vs available allocations (`available >= 0` invariant).
3. **Scenario C — BOM Engineering, MRP & Factory MES (`EMP-002` + `EMP-004`):**
   - Inspect versioned BOM costs (`/engineering`), MRP netting (`/planning`), active shopfloor batch `BATCH-0001` (`/manufacturing`), QC approval gate (`/quality`), and notice `EMP-002` accessing Finance is cleanly denied (RBAC boundary).
4. **Scenario D — Finance Valuation, P&L & Executive BI (`EMP-001`):**
   - Open `/finance` and `/analytics` to inspect FIFO inventory layers (`₹130.87 Cr` baseline valuation), P&L statements, channel profitability, and immutable security trail (`/admin/audit`).
5. **Scenario E — Clean Reset & Recovery (`RESET_DEMO_DATA.cmd`):**
   - Restore clean initial seeded state in `< 15 seconds` with automatic pre-reset snapshot.
