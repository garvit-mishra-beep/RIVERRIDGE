# APPLICATION_STARTUP — Single-Command Local Startup Script

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/15-deployment/APPLICATION_STARTUP.md`  
> **Requirement Traceability:** Section 10.4

---

## 1. Startup Script (`scripts/dev.ps1`)

Planned PowerShell startup script executing:
```powershell
Write-Host "Starting RIVERRIDGE Local Demonstration Platform..."
pnpm run dev
```
Starts API (5000), Worker Portal (3001), and Storefront (3000) concurrently.
