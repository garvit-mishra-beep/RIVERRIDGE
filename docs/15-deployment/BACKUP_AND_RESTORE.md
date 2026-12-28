# BACKUP_AND_RESTORE — Local Snapshotting & Recovery Procedures

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/15-deployment/BACKUP_AND_RESTORE.md`  
> **Requirement Traceability:** Section 10.4

---

## 1. Database Snapshot Utilities

- **Backup**:
  ```powershell
  pg_dump -U riverridge_user -d riverridge_demo -F c -f "storage/backups/demo_snapshot.dump"
  ```
- **Restore**:
  ```powershell
  pg_restore -U riverridge_user -d riverridge_demo -c "storage/backups/demo_snapshot.dump"
  ```
