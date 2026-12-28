# INPUT_VALIDATION — Zod Schema Sanitization & SQLi/XSS Defense

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/11-security/INPUT_VALIDATION.md`  
> **Requirement Traceability:** Section 14

---

## 1. Sanitization Protocol

- Zod schemas parse and strip all unknown fields (`zod.strip()`).
- All database queries run through parameterized Prisma queries; raw concatenated SQL strings are strictly prohibited.
