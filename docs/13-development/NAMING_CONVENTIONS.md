# NAMING_CONVENTIONS — Standardized Identifiers Across Files & Code

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/13-development/NAMING_CONVENTIONS.md`  
> **Requirement Traceability:** Section 10.3

---

## 1. Identifier Conventions

- **Files**: `kebab-case.ts`, `kebab-case.tsx`.
- **React Components**: `PascalCase` (e.g. `ProductCard.tsx`, `RecentOrdersTable.tsx`).
- **Database Tables**: `snake_case` plural (e.g. `stock_allocations`, `fabric_rolls`).
- **Database Columns**: `snake_case` (e.g. `unit_price_minor`, `remaining_length_meters`).
- **Domain Services**: `PascalCaseService` (e.g. `CheckoutService`, `InventoryService`).
