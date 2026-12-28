# DEMO_RESET — Zero-Downtime Database Reset Protocol

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/16-demonstration/DEMO_RESET.md`  
> **Requirement Traceability:** DEC-019, Section 11

---

## 1. Reset Execution Instructions

In the worker portal under Settings, the authenticated Owner clicks **"Reset Demo Database"**. The backend acquires a global maintenance lock, truncates transactional tables, reseeds the 24-month baseline, and invalidates caches in < 15 seconds.
