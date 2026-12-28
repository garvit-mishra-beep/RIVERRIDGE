# PAYMENT_SIMULATION — High-Fidelity Local Payment Scenarios

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/06-customer/PAYMENT_SIMULATION.md`  
> **Requirement Traceability:** DEC-017, Section 4.3

---

## 1. Payment Simulation Engine

The platform implements a local simulation adapter (`apps/api/src/integrations/payment-simulator.ts`):
- **Prepaid Card**: Simulates card validation. Presenter can select:
  - Scenario `SUCCESS`: Immediate 200 OK, transitions order to `CONFIRMED`, commits stock.
  - Scenario `FAILURE`: Simulates bank decline, releases reservation, allows customer retry.
  - Scenario `TIMEOUT`: Simulates gateway timeout, keeps reservation active for 15-minute retry window.
- **UPI Simulation**: Generates a local demo QR code and simulated VPA handle (`customer@okhdfcbank`). Clicking "Authorize Payment" simulates webhook callback.
- **Cash on Delivery (COD)**: Flags order as `CONFIRMED` but `PAYMENT_DUE`. Stock is committed. Cash collection is recorded later by warehouse staff upon simulated delivery.
