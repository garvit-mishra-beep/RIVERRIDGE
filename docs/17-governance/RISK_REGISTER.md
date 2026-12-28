# RISK_REGISTER — Technical & Operational Risk Log

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/17-governance/RISK_REGISTER.md`  
> **Requirement Traceability:** Section 14

---

## 1. Risk Log & Mitigations

| Risk ID | Risk Description | Severity | Probability | Mitigation Strategy |
|---|---|:---:|:---:|---|
| `RSK-001` | Concurrent checkout race causes negative stock. | High | Medium | Pessimistic row locking (`FOR UPDATE`) + DB CHECK constraint. |
| `RSK-002` | Worker portal exposed to untrusted LAN during mobile demo. | Critical | Low | Strict loopback binding (`127.0.0.1`) enforced at ingress and middleware. |
| `RSK-003` | Demo database corrupted during live presentation. | High | Low | Owner-only demo reset utility restores baseline in < 15 seconds. |
| `RSK-004` | Accidental execution against production database. | Critical | Very Low | Hardcoded environment guard restricts reset to `riverridge_demo`. |
| `RSK-005` | Next.js 14 Windows CVEs & end-of-support risks. | High | Very Low | Upgraded to Next.js 15.5.29 Active LTS in Phase 01.1 (FIX-001). |
| `RSK-006` | Premature schema drift prior to formal migrations. | High | Very Low | Replaced SystemProbe with native pg.Pool `SELECT 1` ping; 0 tables in DB (FIX-003). |
