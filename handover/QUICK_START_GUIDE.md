# RIVERRIDGE — Quick Start Guide

**Target OS:** Microsoft Windows 11 (Native Local Deployment)  
**Estimated Startup Time:** `< 3 seconds` service boot (`~10–13 seconds` total launcher verification + QR)

---

## 1. Launching RIVERRIDGE (2 Steps)

1. Confirm PostgreSQL 19 is running locally on Port `5433` (standard Windows service).
2. Double-click **`START_RIVERRIDGE.cmd`** at the project root (`d:\Divya\`).

What happens automatically:
- Verifies `.env`, PostgreSQL connectivity, and schema migrations (`12` applied).
- Checks compiled build freshness (`apps/api/dist`, Storefront & Worker `.next/`).
- Starts Express API (`127.0.0.1:5000`), Customer Storefront (`0.0.0.0:3000`), and Worker Portal (`127.0.0.1:3001`).
- Displays your laptop's active Wi-Fi IP (`http://<LAN-IP>:3000`) and prints a scannable terminal QR code + opens `logs/launcher/storefront-access.html` path.
- Opens Storefront and Worker Portal automatically in your desktop browser.

---

## 2. Accessing on Mobile Over Wi-Fi

1. Connect your phone/tablet to the **same Wi-Fi network** as the host laptop.
2. Scan the QR code displayed in the `START_RIVERRIDGE.cmd` window (or open `logs/launcher/storefront-access.html` in any browser to view a large printable QR card).
3. If your phone cannot connect due to Windows Defender Firewall, run PowerShell **as Administrator** once:
   ```powershell
   New-NetFirewallRule -DisplayName 'RIVERRIDGE Storefront LAN' -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
   ```
4. Notice: Only **Port `3000` (Storefront)** is accessible on Wi-Fi. **Port `3001` (Worker Portal)** and **Port `5000` (Express API)** are strictly restricted to host loopback (`127.0.0.1`) and are intentionally unreachable from phones.

---

## 3. Stopping, Status & Safety Reset

- Check live status anytime: **`RIVERRIDGE_STATUS.cmd`**
- Stop cleanly after demo: **`STOP_RIVERRIDGE.cmd`**
- Save pre-demo snapshot: **`BACKUP_RIVERRIDGE.cmd`**
- Restore original seeded baseline: **`RESET_DEMO_DATA.cmd`** (type `YES_RESET_DEMO` when prompted; automatic backup runs first).
