# STATE_TRANSITIONS — State Machines Across Orders, Batches & POs

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/12-business-rules/STATE_TRANSITIONS.md`  
> **Requirement Traceability:** Section 4.3, Section 7.5

---

## 1. Entity State Machine Matrix

| Entity | Initial State | Valid Intermediate States | Terminal States | State Invariant & Guard |
|---|---|---|---|---|
| **Order (Prepaid)** | `PENDING_PAYMENT` | `CONFIRMED`, `PROCESSING`, `PACKED`, `DISPATCHED` | `DELIVERED`, `CANCELLED`, `RETURNED` | Stock reserved in `PENDING_PAYMENT`, committed upon `CONFIRMED` (`PAID`). On-hand deducted at `DISPATCHED`. |
| **Order (COD)** | `CONFIRMED` | `PROCESSING`, `PACKED`, `DISPATCHED` | `DELIVERED`, `CANCELLED`, `RETURNED` | Stock committed immediately upon `CONFIRMED` with payment `PAYMENT_DUE`. On-hand deducted at `DISPATCHED`. |
| **Payment** | `PENDING` | `PAYMENT_DUE` (COD), `AUTHORIZED` | `PAID`, `REFUNDED`, `FAILED` | Payment status is decoupled from order fulfillment status. |
| **Batch** | `PLANNED` | `IN_PRODUCTION`, `QC_PENDING` | `COMPLETED`, `CANCELLED` | WIP conservation verified at each transition. |
| **PO** | `DRAFT` | `AWAITING_APPROVAL`, `APPROVED`, `PARTIALLY_RECEIVED` | `RECEIVED`, `CLOSED`, `CANCELLED` | Receipts record specific fabric batches and rolls. |
| **Reservation**| `ACTIVE` | - | `COMMITTED`, `EXPIRED`, `RELEASED` | 15-minute TTL. Transitions to `COMMITTED` for both Prepaid and COD confirmed orders. |
| **Return** | `REQUESTED` | `APPROVED`, `IN_TRANSIT`, `QUARANTINE_RECEIVED` | `SETTLED`, `REJECTED` | Returned stock enters Quarantine, never saleable pools directly. |
