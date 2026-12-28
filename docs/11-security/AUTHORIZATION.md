# AUTHORIZATION — Route Guards & Ownership Verification

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/11-security/AUTHORIZATION.md`  
> **Requirement Traceability:** DEC-016, Section 3.2

---

## 1. Ownership Guards

Customer endpoints enforce that `resource.customer_id === req.session.customerId`. Attempting to access an order belonging to another customer returns an immediate `404 NOT_FOUND` (to prevent resource existence enumeration).
