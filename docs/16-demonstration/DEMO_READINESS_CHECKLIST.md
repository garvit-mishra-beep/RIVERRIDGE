# DEMO_READINESS_CHECKLIST — Pre-Rehearsal Verification

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/16-demonstration/DEMO_READINESS_CHECKLIST.md`  
> **Requirement Traceability:** Section 19

---

## 1. 10-Point Pre-Presentation Checklist

- [ ] PostgreSQL 16 service active and verified on port 5432.
- [ ] Central Express API active on port 5000 (`127.0.0.1`).
- [ ] Worker Portal active on port 3001 (`127.0.0.1`).
- [ ] Storefront active on port 3000 (`0.0.0.0`).
- [ ] Laptop LAN IP identified; smartphone connected to same Wi-Fi.
- [ ] Mobile browser loads storefront at `http://<LAN-IP>:3000`.
- [ ] Worker portal confirmed inaccessible from smartphone.
- [ ] Database reset executed; 24-month seed baseline verified.
- [ ] Demo credentials verified for Meera Patel (`OWNER`) and Arjun Mehta (`CUSTOMER`).
- [ ] Offline local asset images loading cleanly without remote CDN calls.
