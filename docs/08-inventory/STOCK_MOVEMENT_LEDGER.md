# STOCK_MOVEMENT_LEDGER — Immutable Double-Entry Stock Ledger

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/08-inventory/STOCK_MOVEMENT_LEDGER.md`  
> **Requirement Traceability:** Section 6.1

---

## 1. Ledger Movement Types

Every physical change in inventory writes an immutable row to `stock_movements`:
- `MANUFACTURING_RECEIPT` (+): Finished goods released from QC into stock.
- `DISPATCH_ISSUE` (-): Garment packed and dispatched for retail/wholesale order.
- `RETURN_RESTOCK` (+): Inspected Grade A return restored to saleable inventory.
- `DAMAGE_WRITE_OFF` (-): Damaged garment removed from stock to scrap.
- `PHYSICAL_AUDIT_ADJUST` (+/-): Compensating entry after physical count verification.
