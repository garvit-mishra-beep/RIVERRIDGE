# TROUBLESHOOTING — Port Conflicts, Recovery & Common Fixes

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/15-deployment/TROUBLESHOOTING.md`  
> **Requirement Traceability:** Section 10.4

---

## 1. Common Issues & Resolutions

- **Port Already in Use (3000, 3001, 5000)**:
  Identify offending PID: `Get-Process -Id (Get-NetTCPConnection -LocalPort 5000).OwningProcess | Stop-Process`
- **Database Connection Refused**:
  Verify PostgreSQL Windows service is running: `Get-Service -Name postgresql* | Start-Service`
