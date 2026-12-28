# MACHINE_MANAGEMENT — Machine Master, Maintenance & Downtime

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/09-manufacturing/MACHINE_MANAGEMENT.md`  
> **Requirement Traceability:** Section 7.5

---

## 1. Factory Machine Tracking

- **60 Factory Machines**: Juki single-needle lockstitch machines, Kansai multi-needle machines, Eastman cutting tables, Veit steam pressing tables.
- **Downtime Events**: Unscheduled breakdowns are logged with root cause (e.g. "Motor Overheating", "Needle Deflection"), automatically pausing work order timers.
