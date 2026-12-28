# TRANSACTION_MANAGEMENT — 15 Transaction Boundaries, Locking Order & Idempotency

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/03-database/TRANSACTION_MANAGEMENT.md`  
> **Requirement Traceability:** DEC-014, DEC-017, Section 12, Section 7

---

## 1. Complete Specification of the 15 Transaction Boundaries

Every state mutation executing across the database is encapsulated within an explicit ACID transaction:

### 1. Checkout Stock Reservation (`tx_checkout_reserve`)
- **Isolation Level**: `READ COMMITTED`.
- **Lock Ordering**: Sorts requested variant IDs alphabetically ascending (`ORDER BY variant_id ASC`) to prevent cross-transaction deadlocks.
- **Operations**:
  1. `SELECT * FROM stock_allocations WHERE variant_id IN (...) FOR UPDATE;`
  2. Asserts $\text{available}_p \ge \text{requested\_qty}$.
  3. Increments `online_reserved` (or `shared_reserved`).
  4. Inserts row into `stock_reservations` with `expires_at = NOW() + INTERVAL '15 minutes'`.
  5. Inserts `checkout_intents` record with `status = 'PENDING'`.

### 2. Successful Prepaid Payment (`tx_payment_success`)
- **Idempotency**: Checked against `Idempotency-Key` header.
- **Operations**:
  1. Locks order and active reservation rows.
  2. Decrements `online_reserved` and increments `online_committed`.
  3. Transitions `stock_reservations.status = 'COMMITTED'`.
  4. Transitions `orders.status = 'CONFIRMED'`, `payment_status = 'PAID'`.
  5. Inserts `payments` record (`amount_minor`, `method`, `gateway_ref`).
  6. Inserts immutable `financial_entries` record (`type = 'SALES_REVENUE'`).

### 3. Failed Prepaid Payment (`tx_payment_failure`)
- **Operations**:
  1. Transitions `payment_attempts.status = 'FAILED'`.
  2. Keeps reservation active until 15-minute TTL expires, allowing customer payment retry.

### 4. Reservation Expiration (`tx_reservation_expire`)
- **Trigger**: Background runner every 60 seconds.
- **Operations**:
  1. Locks expired `stock_reservations` where `status = 'ACTIVE' AND expires_at < NOW()`.
  2. Decrements `reserved` counter in `stock_allocations`.
  3. Transitions reservation status to `'EXPIRED'`.
  4. Transitions associated checkout intent to `'ABANDONED'`.

### 5. Cash on Delivery (COD) Confirmation (`tx_cod_confirm`)
- **Operations**:
  1. Converts reservation directly to `online_committed`.
  2. Sets `orders.status = 'CONFIRMED'`, `payment_status = 'PAYMENT_DUE'`.
  3. Does **NOT** record collected cash in financial ledger until physical delivery.

### 6. Full Pre-Dispatch Cancellation (`tx_order_cancel_full`)
- **Guard**: Asserts `order.status IN ('CONFIRMED', 'PROCESSING')`.
- **Operations**:
  1. Decrements `committed` counter in `stock_allocations`.
  2. Transitions `orders.status = 'CANCELLED'`.
  3. Inserts compensating `stock_movements` record (`type = 'CANCELLATION_RESTORE'`).
  4. If prepaid, creates pending `refunds` entry and posts reversing financial credit note.

### 7. Partial Order Cancellation (`tx_order_cancel_partial`)
- **Operations**:
  1. Decrements `committed` for cancelled line item only.
  2. Recalculates order subtotal, discounts, and taxes.
  3. Updates `order_items.status = 'CANCELLED'`.
  4. Reconciles partial refund and adjusts committed stock.

### 8. Physical Order Dispatch (`tx_order_dispatch`)
- **Milestone**: The **SINGLE MOMENT** physical on-hand inventory is deducted.
- **Operations**:
  1. Decrements `on_hand` and decrements `committed` simultaneously.
  2. Transitions `orders.status = 'DISPATCHED'`.
  3. Inserts `shipments` record with courier tracking number.
  4. Inserts `stock_movements` record (`type = 'DISPATCH_ISSUE'`, quantity negative).
  5. Posts `financial_entries` record recognizing Cost of Goods Sold (COGS).

### 9. Wholesale Bulk Order Allocation (`tx_wholesale_allocate`)
- **Operations**:
  1. Draws uncommitted stock from `wholesale_on_hand` first, then `shared_on_hand`.
  2. Increments `wholesale_committed`.
  3. Inserts `wholesale_orders` and lines.

### 10. Inter-Pool Stock Reallocation (`tx_pool_reallocate`)
- **Guard**: Asserts source pool has sufficient uncommitted available stock.
- **Operations**:
  1. Decrements `source_pool_on_hand`.
  2. Increments `dest_pool_on_hand`.
  3. Inserts `stock_movements` record with authorized worker ID and reason.

### 11. Inter-Warehouse Transfer (`tx_warehouse_transfer`)
- **Operations**:
  1. Decrements `on_hand` at origin warehouse; increments `in_transit_quantity`.
  2. Upon destination receiving, decrements `in_transit_quantity` and increments destination `on_hand`.

### 12. Physical Inventory Count Adjustment (`tx_inventory_adjust`)
- **Operations**:
  1. Compares physical count against system `on_hand`.
  2. Writes discrepancy to `inventory_audits`.
  3. Updates `on_hand` and writes compensating double-entry adjustment in `stock_movements`.

### 13. Return Package Receipt into Quarantine (`tx_return_quarantine`)
- **Operations**:
  1. Increments `quarantine_on_hand` in Warehouse Quarantine (`WH-QUARANTINE`).
  2. Transitions `return_requests.status = 'QUARANTINE_RECEIVED'`.
  3. **Zero change** to regular saleable online or wholesale pools.

### 14. Return Quality Inspection & Disposition (`tx_return_qc`)
- **Operations**:
  1. If Grade A: Decrements quarantine on-hand, increments saleable `online_on_hand`, inserts `stock_movements` (`type = 'RETURN_RESTOCK'`), authorizes refund.
  2. If Damaged: Decrements quarantine on-hand, inserts `stock_movements` (`type = 'DAMAGE_SCRAP'`), rejects restock.

### 15. Manufacturing Completion & Idempotent Stock Receipt (`tx_mfg_receipt`)
- **Guard**: Asserts QC inspection has passed Grade A. Idempotency key verified.
- **Operations**:
  1. Decrements active batch WIP.
  2. Increments `on_hand` at target warehouse.
  3. Allocates stock across Wholesale, Online, and Shared pools according to production order plan.
  4. Inserts `stock_movements` (`type = 'MANUFACTURING_RECEIPT'`).
  5. Posts `financial_entries` recording finished goods inventory asset value.

---

## 2. Multi-Resource Deterministic Lock Hierarchy & Deadlock Recovery

While sorting variant UUIDs prevents cyclic dependencies when locking homogeneous `stock_allocations` rows, enterprise transactions frequently lock multiple distinct entities (Orders, Reservations, Warehouses, Pools, and Ledgers). Without a global lock hierarchy across entity types, cross-resource deadlocks can still occur.

### 2.1 Global Resource Lock Hierarchy
All application transactions must acquire locks strictly following this global top-down resource hierarchy:
1. **Order Record (`orders`)**: Locked first by `order_id` (`SELECT ... FOR UPDATE`) during status mutations, cancellations, or dispatch.
2. **Warehouse / Facility (`warehouses`)**: When locking multiple warehouses, lock in ascending order: `ORDER BY warehouse_id ASC`.
3. **Stock Allocations (`stock_allocations`)**: Multi-item allocations must be locked in deterministic compound ascending order:
   ```sql
   SELECT id, variant_id, warehouse_id, online_on_hand, online_reserved, online_committed
   FROM stock_allocations
   WHERE variant_id = ANY(${sortedVariantIds}::text[]) AND warehouse_id = ${warehouseId}
   ORDER BY warehouse_id ASC, variant_id ASC
   FOR UPDATE;
   ```
4. **Manufacturing Batches & WIP (`work_orders`, `production_batches`)**: Lock in ascending order: `ORDER BY batch_id ASC`.
5. **Ledger Insertions (`stock_movements`, `financial_entries`)**: Append-only inserts occur at the very end of the transaction after all state rows have been mutated.

### 2.2 Transaction Isolation Levels
- **OLTP Write Transactions (`tx_checkout_submit`, `tx_order_dispatch`, etc.)**: Execute under PostgreSQL `READ COMMITTED` with deterministic row-level `FOR UPDATE` locking as specified above.
- **Analytical & Reconciliation Snapshots (`tx_reconcile_inventory`, `tx_eod_financials`)**: Execute under `REPEATABLE READ` to ensure a consistent point-in-time snapshot without blocking concurrent writes.

### 2.3 Bounded Retries & Deadlock Rollback Handling
Even with disciplined lock hierarchies, edge cases (such as lock escalation, concurrent unique index insertion races, or unmanaged query plans) can trigger PostgreSQL error codes:
- `40P01`: `deadlock_detected`
- `40001`: `serialization_failure`

The application transaction wrapper (`withTransactionRetry`) implements mandatory bounded retries:
1. **Bounded Attempt Limit**: Maximum of **3 attempts** (1 initial attempt + 2 retries).
2. **Exponential Backoff with Full Jitter**:
   $$\Delta t = \text{random}\left(0, \min(200\text{ms}, 25\text{ms} \times 2^{\text{attempt}})\right)$$
   Jitter prevents "thundering herd" re-collision between contending workers or shoppers.
3. **Rollback & Error Response**:
   If all 3 attempts fail due to deadlock or serialization contention:
   - The transaction is rolled back completely (`ROLLBACK`).
   - The failure is logged with level `WARN` in Pino with context (`failedQuery`, `attemptCount`, `durationMs`).
   - The API layer converts the exception to an HTTP `409 Conflict` (or `503 Service Unavailable` for system locks) with an error envelope containing code `ERR_CONCURRENCY_CONFLICT` and header `Retry-After: 1`.
