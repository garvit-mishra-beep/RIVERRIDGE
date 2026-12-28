# ORDER_TRACKING — Live Simulated Fulfillment Milestones

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/06-customer/ORDER_TRACKING.md`  
> **Requirement Traceability:** Section 4.1, Section 6.2

---

## 1. Milestone Tracking Architecture

When an order progresses in the worker portal, customer tracking updates immediately:
1. `ORDER_CONFIRMED` — Order received and inventory allocated.
2. `BEING_PACKED` — Garment verified, pressed, and packaged into presentation box.
3. `DISPATCHED` — Handed to simulated courier (e.g. "BlueDart Express", Tracking `#BD-890214`).
4. `OUT_FOR_DELIVERY` — Local delivery agent assigned.
5. `DELIVERED` — Package delivered to customer doorstep.
