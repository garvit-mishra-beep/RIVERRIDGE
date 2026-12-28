# RIVERRIDGE — Brand Owner Live Demonstration Guide

**Recommended Session Format:** Presenter laptop connected to meeting-room TV/display + Smartphone on local Wi-Fi.

---

## 1. Before You Step Into the Meeting Room (2 Minutes)

1. Double-click **`RIVERRIDGE_STATUS.cmd`** — confirm PostgreSQL (`5433`) is `RUNNING` and latest backup exists (or run **`BACKUP_RIVERRIDGE.cmd`**).
2. Double-click **`START_RIVERRIDGE.cmd`**:
   - Wait ~10–13 seconds until `RIVERRIDGE READY` displays your active Wi-Fi URL (`http://<LAN-IP>:3000`) and scannable terminal QR code.
   - Desktop Chrome/Edge tabs open automatically for Storefront (`http://localhost:3000`) and Worker Portal (`http://127.0.0.1:3001`).
   - Optionally open `logs/launcher/storefront-access.html` in a tab for a clean full-screen QR card for stakeholders to scan.
3. Verify smartphone on Wi-Fi loads the Storefront homepage cleanly. (If corporate/Windows Firewall blocks port `3000`, run the single PowerShell firewall rule shown in `START_RIVERRIDGE.cmd` once as Administrator.)

---

## 2. Recommended Live Demo Flow

- **Phase 1 (Mobile Storefront + QR Wow Moment):** Hand smartphone or mirror screen over Wi-Fi; browse collections (`The Sovereign Collection`, `Savile Row Formals`), check real-time size stock badge, apply coupon `AUTUMN20`, place simulated UPI order as `arjun.sharma@example.com`.
- **Phase 2 (Security Contrast Test):** Attempt opening `http://<LAN-IP>:3001` on phone -> proves Worker ERP is unreachable over Wi-Fi; show `/api/proxy/api/v1/worker/...` returning `403` on Storefront.
- **Phase 3 (Worker Fulfilment on Laptop):** Log in at `http://127.0.0.1:3001` as `EMP-001` (Meera Patel), show live retail order ingestion, execute Pick/Pack + Dispatch, and refresh smartphone order tracking timeline to reveal live `SHIPPED` tracking.
- **Phase 4 (Manufacturing & Financial Control):** Switch or show `EMP-002` (Rajesh Varma) in Engineering BOMs -> Planning -> MES `BATCH-0001` -> contrast RBAC refusal on Finance -> return to `EMP-001` to highlight FIFO Inventory Valuation, Profitability BI, and immutable Audit Logs.

---

## 3. Post-Meeting Clean Reset

Double-click **`STOP_RIVERRIDGE.cmd`** when done, or **`RESET_DEMO_DATA.cmd`** (type `YES_RESET_DEMO`) before the next presentation so all inventory, coupons, and demo orders return to Day-1 balance.
