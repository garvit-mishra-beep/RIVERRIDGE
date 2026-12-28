# SECURITY_TESTING — Penetration Tests, CSRF & RBAC Verification

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/14-testing/SECURITY_TESTING.md`  
> **Requirement Traceability:** SEC-001, Section 14

---

## 1. Automated Security Test Suites

- `TC-SEC-001`: Port 3001 rejects non-loopback IP packets.
- `TC-SEC-002`: Customer session cookie rejected on all `/api/v1/worker/*` endpoints.
- `TC-SEC-003`: IDOR attack on `/api/v1/customer/orders/:id` for another user's ID returns `404`.
- `TC-SEC-004`: CSRF double-submit token mismatch returns `403 Forbidden`.
