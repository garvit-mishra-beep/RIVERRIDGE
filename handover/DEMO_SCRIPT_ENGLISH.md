# RIVERRIDGE — Live Presenter Script (English: 5 / 15 / 30 Minutes)

**Prep Before Starting:** Run `START_RIVERRIDGE.cmd`. Confirm desktop shows Storefront (`http://localhost:3000`), Worker Portal (`http://127.0.0.1:3001`), and mobile QR card (`logs/launcher/storefront-access.html`).

---

## Track A — 5-Minute Executive Highlight

- **[0:00–1:00] Positioning & Architecture:**
  *"RIVERRIDGE unifies a luxury menswear D2C storefront and our complete in-house factory ERP on a single local PostgreSQL database—eliminating overselling between online retail, wholesale buyers, and our production floor."*
- **[1:00–2:30] Mobile Wi-Fi Checkout:**
  Scan the `START_RIVERRIDGE.cmd` QR on phone -> open a Shirt PDP -> show real-time `IN_STOCK` badge -> sign in as `arjun.sharma@example.com` -> apply `AUTUMN20` -> complete simulated UPI checkout.
- **[2:30–4:00] Laptop ERP Fulfilment & Live Sync:**
  Open `http://127.0.0.1:3001` as `EMP-001` (`meera.patel@riverridge.internal`) -> open Orders Queue -> Pick/Pack & Dispatch -> refresh mobile Order Tracking to show instant `SHIPPED` update.
- **[4:00–5:00] Analytics & Financial Control:**
  Open `/finance` & `/analytics` -> show FIFO Finished Goods valuation (`₹130.87 Cr` baseline), double-entry journals, and immutable Audit Log.

---

## Track B — 15-Minute Brand Owner Core Walkthrough

1. **Launch & Security Isolation (0:00–2:30):** Double-click `START_RIVERRIDGE.cmd`, point out Wi-Fi QR for Storefront (`:3000`) while proving `http://<LAN-IP>:3001` fails on mobile (Worker ERP restricted to `127.0.0.1`).
2. **Customer Storefront Discovery & Checkout (2:30–6:00):** Browse `The Sovereign Collection`, predictive search, Size Guide, Wishlist, Coupon `CHELSEA15`, Checkout Quote, Reserve, and UPI payment simulation.
3. **3-Pool Inventory & Retail Fulfilment (6:00–9:30):** Log in as `EMP-001` -> show Pick/Pack leaving physical stock untouched until Dispatch -> check Inventory Pools (`ONLINE`, `WHOLESALE`, `RESERVED_BUFFER`) across Bengaluru, Mumbai, Delhi NCR.
4. **Manufacturing Traceability & RBAC Boundaries (9:30–13:00):** Sign in as `EMP-002` (Production Manager) -> review BOM Engineering & `BATCH-0001` MES stages -> demonstrate Finance returns `403 Forbidden` (least-privilege RBAC) -> show QC approval gate (`EMP-004`).
5. **Executive P&L, Audit & Reset Safety (13:00–15:00):** Log back in as `EMP-001` -> review Executive BI & Audit Trail -> explain `BACKUP_RIVERRIDGE.cmd` and guarded `RESET_DEMO_DATA.cmd`.

---

## Track C — 30-Minute Deep-Dive Demonstration

- Includes Track B plus:
  - **Catalogue Lifecycle (5m):** Creating/publishing a draft variant, generating SKU size grid, setting separated retail vs wholesale tiers (`/products`).
  - **Wholesale B2B Workflow (4m):** Inspecting `WSO-00001`, credit limits, and WHOLESALE pool commitment without touching retail `ONLINE` stock.
  - **Procurement & Fabric Dye-Lot Traceability (5m):** Inspecting 40 suppliers, 200 POs, GRN QC, and 1,200 tracked fabric rolls (`/procurement`, `/raw-materials`).
  - **After-Sales & Compensation Reversals (4m):** Filing a customer return (`ORD-000001`), Worker Quarantine/Inspection, and non-destructive ledger reversal.
  - **Live Recovery Rehearsal (2m):** Running `RIVERRIDGE_STATUS.cmd`, `BACKUP_RIVERRIDGE.cmd`, and `STOP_RIVERRIDGE.cmd`.
