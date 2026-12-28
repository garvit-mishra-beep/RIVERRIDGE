# RETURNS_AND_EXCHANGES — 7-Day Window, Quarantine & Restock

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/06-customer/RETURNS_AND_EXCHANGES.md`  
> **Requirement Traceability:** Section 4.3, Section 6.2

---

## 1. Return & Exchange Lifecycle

- **Window**: 7 days from `DELIVERED` timestamp.
- **Exchange Reservation**: Selecting an exchange size immediately acquires a temporary reservation on the replacement SKU to prevent stockouts while the return is in transit.
- **Quarantine Receipt**: Returned garments enter Warehouse Quarantine. They are **never** restored directly to saleable stock until physical inspection by a quality inspector.
