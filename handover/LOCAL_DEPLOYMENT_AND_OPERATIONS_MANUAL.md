# RIVERRIDGE — Local Deployment & Operations Manual

**Scope:** Native Windows 11 Workstation Setup, Lifecycle Controls & Log Diagnostics

---

## 1. Prerequisites

- Microsoft Windows 11 (PowerShell `CurrentUser` ExecutionPolicy `RemoteSigned` or unrestricted; no execution-policy bypass flags required)
- Node.js `>= 26.1.0` (verified `v26.13.1`)
- pnpm `>= 12.23.0` (verified `12.23.0`)
- PostgreSQL `19` (`127.0.0.1:5433`, databases `riverridge_dev` and `riverridge_test`) with `psql.exe`, `pg_dump.exe`, `pg_restore.exe`

---

## 2. Clean Setup & Build Lifecycle

- **Initial / Re-verified Setup:** Run `pnpm setup` (`scripts/setup.ps1`). Safely preserves existing `.env` (or creates from `.env.example` + generates 64-char CSPRNG local secrets via `scripts/generate-local-secrets.ps1`), runs `pnpm install --frozen-lockfile`, `prisma generate`, `prisma migrate deploy`, non-destructively checks seed state (never wiping existing records unless `-ForceReseed`), syncs role permissions, and runs production build.
- **Recompiling After Code Edits:** Double-click `BUILD_RIVERRIDGE.cmd` (or `start.ps1` auto-detects stale builds against `logs/launcher/build-stamp.json` and rebuilds cleanly). Note `scripts/build.ps1` enforces `NODE_ENV=production` during `next build` to prevent dev/prod React runtime mixing.

---

## 3. Runtime Control & Logs

| Control Action | Launcher / Command | Output & Telemetry Location |
|---|---|---|
| Start Platform | `START_RIVERRIDGE.cmd` / `pnpm start` | `logs/launcher/processes.json`, `startup-metrics.json`, `storefront-qr.svg`, `storefront-access.html` |
| Health & Status | `RIVERRIDGE_STATUS.cmd` / `pnpm status` | Console status + TCP listener verification (`127.0.0.1` vs `0.0.0.0`) |
| Stop Platform | `STOP_RIVERRIDGE.cmd` / `pnpm stop` | Stops tracked PIDs only; preserves PG 19 and unrelated tools |
| Dev Mode (Hot Reload) | `pnpm dev` | Express API -> Storefront -> Worker dev watchers |
| Application Logs | `logs/api/`, `logs/storefront/`, `logs/worker/`, `logs/launcher/` | Structured JSON API logs (redacted) & Next.js server stdout/stderr |
