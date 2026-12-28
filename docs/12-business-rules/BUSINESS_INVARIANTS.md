# BUSINESS_INVARIANTS — Mathematical, Inventory & State Invariants

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/12-business-rules/BUSINESS_INVARIANTS.md`  
> **Requirement Traceability:** DEC-003, DEC-017, Section 12

---

## 1. Non-Negotiable System Invariants

1. **Inventory Availability Invariant (Per-Pool Saleable ATP)**:
   $$\text{available}_p = \text{saleable\_on\_hand}_p - \text{reserved}_p - \text{committed}_p \ge 0$$
   - Enforced across each saleable pool: E-Commerce (`online`), Wholesale (`wholesale`), and Shared Buffer (`shared`).
   - `available_p` must never drop below 0.
   - Both prepaid and Cash-on-Delivery (COD) confirmed orders increment `committed_p` and release `reserved_p`.
   - `saleable_on_hand_p` is decremented strictly upon physical dispatch (`DISPATCHED`).

2. **Total Warehouse Physical Inventory Conservation Invariant**:
   $$\text{Total Physical On-Hand} = \sum_{p \in \{\text{online}, \text{wholesale}, \text{shared}\}} \text{saleable\_on\_hand}_p + \text{quarantined\_on\_hand} + \text{damaged\_on\_hand}$$
   - Non-saleable stock (quarantine and damaged/scrap) is tracked physically in the warehouse but strictly excluded from saleable pools ($p$).

3. **Double-Entry Reconciliation Invariant**:
   $$\text{Current Physical On-Hand} = \text{Opening Balance} + \sum \text{Ledger Receipts} - \sum \text{Ledger Issues}$$
   - Immutable stock movements record every receipt, transfer, dispatch, scrap, and return.

4. **Independent Order and Payment State Decoupling Invariant**:
   - Order fulfillment state (`CONFIRMED`, `PROCESSING`, `PACKED`, `DISPATCHED`, `DELIVERED`, `CANCELLED`) and payment state (`PAYMENT_DUE`, `PAID`, `REFUNDED`, `FAILED`) are decoupled orthogonal state machines.
   - COD orders commit inventory upon `CONFIRMED` while payment remains `PAYMENT_DUE` until delivery collection.

5. **Refund Monetary Invariant**:
   $$\sum \text{Refunds} \le \text{Collected Order Total}$$

6. **WIP Garment Conservation Invariant**:
   $$\text{Stage Input} = \text{Passed Output} + \text{Active WIP} + \text{Sent to Rework} + \text{Scrapped}$$
