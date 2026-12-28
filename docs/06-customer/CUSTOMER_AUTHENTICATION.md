# CUSTOMER_AUTHENTICATION — Identity, Registration & Sessions

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/06-customer/CUSTOMER_AUTHENTICATION.md`  
> **Requirement Traceability:** DEC-014, DEC-015, Section 3.1

---

## 1. Authentication Architecture

- **Password Security**: Argon2id hashing with salt per user; no plaintext storage.
- **Session Mechanism**: Database-backed sessions stored in `sessions` table, mapped to cookie `rr_cus_sid`.
- **Cookie Security**: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age=604800` (7 days).
- **Cart Merge Logic**: Upon login, items in the client's guest bag (`localStorage`) are sent to `POST /api/v1/customer/cart/merge`. Server resolves current prices, re-checks stock, merges quantities up to available limits, and clears guest storage.
