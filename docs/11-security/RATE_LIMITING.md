# RATE_LIMITING — In-Memory Token Bucket Abuse Prevention

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/11-security/RATE_LIMITING.md`  
> **Requirement Traceability:** Section 14

---

## 1. Rate Limit Tiers

- Public Catalog: 120 requests / minute / IP.
- Customer Login & Register: 10 requests / minute / IP.
- Checkout Submit: 5 requests / minute / IP.
