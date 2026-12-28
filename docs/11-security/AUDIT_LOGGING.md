# AUDIT_LOGGING — Immutable Security & Operational Audit Trails

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/11-security/AUDIT_LOGGING.md`  
> **Requirement Traceability:** Section 8.3

---

## 1. Audit Log Schema

Every sensitive administrative action writes an append-only row to `audit_logs`:
- `actor_id`, `actor_type`, `action`, `resource_type`, `resource_id`, `before_state`, `after_state`, `ip_address`, `timestamp`.
