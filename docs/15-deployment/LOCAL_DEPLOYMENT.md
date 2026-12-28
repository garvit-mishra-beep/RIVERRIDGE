# LOCAL_DEPLOYMENT — Native Windows Local Topology & Operations

> **Classification:** RELEASE VERIFIED (Phase 19)  
> **Canonical Document:** `docs/15-deployment/LOCAL_DEPLOYMENT.md`  
> **Requirement Traceability:** DEC-020, Section 10.4

---

## 1. Native Windows Local Topology

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                             WINDOWS 11 WORKSTATION (HOST)                              │
│                                                                                        │
│  [ Process 1: PostgreSQL 19 Service (Port 5433, 127.0.0.1 target) ]                    │
│                                                                                        │
│  [ Process 2: Central Express API (Port 5000, 127.0.0.1 Loopback Only) ]               │
│                                                                                        │
│  [ Process 3: Worker Portal Next.js (Port 3001, 127.0.0.1 Loopback Only) ]             │
│                                                                                        │
│  [ Process 4: Storefront Next.js (Port 3000, 0.0.0.0) ] ◄─── Allowed from Wi-Fi LAN    │
│                                                                                        │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

## 2. One-Click Operational Launchers & Recovery Scripts

- `START_RIVERRIDGE.cmd` (`scripts/start.ps1`): Validates `.env`, PostgreSQL, migrations, and compiled build freshness; starts API -> Storefront -> Worker Portal; writes `logs/launcher/processes.json`; prints LAN URL, firewall note, terminal QR, and `logs/launcher/storefront-access.html`.
- `STOP_RIVERRIDGE.cmd` (`scripts/stop.ps1`): Stops launcher-tracked processes cleanly without harming PostgreSQL or unrelated user apps.
- `RIVERRIDGE_STATUS.cmd` (`scripts/status.ps1`): Inspects service health, socket bind addresses (`127.0.0.1` vs `0.0.0.0`), active Wi-Fi LAN IP, build staleness, and latest backup.
- `BUILD_RIVERRIDGE.cmd` (`scripts/build.ps1`): Compiles production artifacts cleanly (`NODE_ENV=production` enforced).
- `BACKUP_RIVERRIDGE.cmd` (`scripts/backup.ps1`): Produces compressed PostgreSQL `pg_dump -Fc` + `storage/` ZIP + `SHA256SUMS.txt`.
- `RESET_DEMO_DATA.cmd` (`scripts/reset-demo.ps1`): Enforces `YES_RESET_DEMO` confirmation, creates a pre-reset backup, and resets the demonstration database.
- `pnpm setup` (`scripts/setup.ps1`): Clean-machine prerequisite, `.env`, secret generation, migration, and non-destructive setup check.
