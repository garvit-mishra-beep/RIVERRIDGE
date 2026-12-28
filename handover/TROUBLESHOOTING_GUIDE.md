# RIVERRIDGE — Troubleshooting Guide

---

## 1. Mobile Phone Cannot Open Wi-Fi Storefront (`http://<LAN-IP>:3000`)

1. Confirm phone & laptop share the same Wi-Fi SSID (avoid guest isolation / client isolation APs).
2. Run `RIVERRIDGE_STATUS.cmd` to confirm the active `Wi-Fi / LAN URL` matches your current network IP and Storefront binds `0.0.0.0:3000`.
3. Add a Windows Firewall inbound rule once in an **Administrator PowerShell**:
   ```powershell
   New-NetFirewallRule -DisplayName 'RIVERRIDGE Storefront LAN' -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
   ```
4. Ensure `COOKIE_SECURE="false"` is set in `.env` so mobile browsers over local HTTP do not reject login/CSRF cookies.

## 2. Port Already In Use (`3000`, `3001`, or `5000`)

- Run **`STOP_RIVERRIDGE.cmd`**.
- If another unrelated terminal session or hung Node process holds those ports, inspect the PID reported by `START_RIVERRIDGE.cmd` or run:
  ```powershell
  powershell.exe -NoProfile -File .\scripts\stop.ps1 -ForcePorts
  ```

## 3. PostgreSQL Connection Refused on Port `5433`

- Verify the PostgreSQL 19 Windows Service is started (`services.msc` -> `postgresql-x64-19` -> Start).
- Confirm `.env` `DATABASE_URL` matches your local PostgreSQL 19 password and port `5433`.

## 4. Next.js Build Prerender Error (`useContext` / `NODE_ENV=development`)

- Always compile via **`BUILD_RIVERRIDGE.cmd`** or `pnpm build` rather than manually invoking `next build` while `.env` sets `NODE_ENV=development` in shell memory (`scripts/build.ps1` enforces `NODE_ENV=production`).

## 5. Worker Persona Gets 403 After Upgrade

- Run non-destructive role permission sync cleanly:
  ```powershell
  pnpm --filter @riverridge/api exec tsx src/scripts/sync-role-permissions.ts
  ```
