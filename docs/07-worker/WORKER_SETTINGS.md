# WORKER_SETTINGS — System Preferences, Thresholds & Demo Reset

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/07-worker/WORKER_SETTINGS.md`  
> **Requirement Traceability:** DEC-019, Section 11

---

## 1. System Settings & Demo Controls

- **Low-Stock Alert Threshold**: Default 10 units per SKU. When available stock drops below this value, an automated notification is dispatched to production planning.
- **Reservation TTL**: Configurable checkout lock window (default: 15 minutes).
- **Owner Demo Reset Panel**: Protected UI action allowing the Owner to execute a full database wipe and reseed back to the 24-month baseline within 10 seconds.
