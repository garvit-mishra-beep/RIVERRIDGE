# CHECKOUT — Multi-Step Flow, Delivery Validation & Stock Locks

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/06-customer/CHECKOUT.md`  
> **Requirement Traceability:** DEC-017, Section 4.3

---

## 1. Checkout Workflow & Invariants

1. **Step 1: Address Selection**: Customer selects or inputs an Indian shipping address with a verified 6-digit PIN code.
2. **Step 2: Shipping Method**: Standard Ground (3-5 days, ₹150 or Free above ₹6,000 demonstration threshold).
3. **Step 3: Coupon Application**: Server validates coupon validity, minimum order value, and applies discount cap.
4. **Step 4: Atomic Stock Reservation**:
   - Acquires pessimistic row lock on `stock_allocations`.
   - Decrements available stock and increments `online_reserved` (or `shared_reserved`).
   - Inserts record into `stock_reservations` with a 15-minute TTL.
   - If stock is insufficient, transaction rolls back and returns `409 INSUFFICIENT_STOCK`.
