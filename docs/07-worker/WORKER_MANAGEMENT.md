# WORKER_MANAGEMENT — Account Provisioning, Deactivation & Security

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/07-worker/WORKER_MANAGEMENT.md`  
> **Requirement Traceability:** DEC-016, Section 3.2

---

## 1. Employee Account Administration

- **Owner Authority**: Only workers with the `Owner` role can provision new staff accounts or alter role assignments.
- **No Self-Lockout**: The system enforces that the final active `Owner` account cannot be deactivated or have its role changed.
- **Deactivation Effect**: Deactivating an account immediately sets `is_active = false`, invalidates all active sessions, and logs an audit record.
