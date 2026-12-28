# ORDER_MANAGEMENT — Retail Orders Queue, States & Workflows

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/10-operations/ORDER_MANAGEMENT.md`  
> **Requirement Traceability:** DEC-017, Section 6.2

---

## 1. Retail Order State Transitions

```text
[PENDING_PAYMENT] (Ephemeral Checkout Intent)
       │
       ▼ (Payment Simulated Success)
  [CONFIRMED] ──(Pre-Dispatch Cancellation)──► [CANCELLED] (Stock Released)
       │
       ▼ (Warehouse Worker Picks Items)
  [PROCESSING]
       │
       ▼ (Items Verified & Boxed)
    [PACKED]
       │
       ▼ (Handed to Carrier with Tracking Code)
  [DISPATCHED] ──(Physical Delivery Failed)──► [RETURN_TO_ORIGIN]
       │
       ▼ (Simulated Customer Delivery)
   [DELIVERED] ──(7-Day Return Request)──► [RETURN_REQUESTED]
```

- **Invariants**: Physical stock deduction occurs at `DISPATCHED`. Transitioning to `CANCELLED` restores committed stock.
