# TECHNICAL_DEBT — Tracked Technical Debt & Future Refactors

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/17-governance/TECHNICAL_DEBT.md`  
> **Requirement Traceability:** Section 19

---

## 1. Tracked Technical Debt Items

- In-memory event bus to be replaced with Redis/BullMQ in cloud production.
- In-memory rate limiting to be backed by distributed cache in multi-instance production.
- Client-side polling (5-10s) to be upgraded to WebSockets / SSE for instant live updates.
