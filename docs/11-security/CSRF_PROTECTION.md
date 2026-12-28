# CSRF_PROTECTION — Double-Submit Cookies & Origin Headers

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/11-security/CSRF_PROTECTION.md`  
> **Requirement Traceability:** Section 14

---

## 1. CSRF Defenses

- All state-changing mutations (`POST`, `PUT`, `PATCH`, `DELETE`) require an `X-CSRF-Token` header matching the encrypted CSRF cookie.
- Requests check `Origin` and `Referer` headers against the allowed hostnames.
