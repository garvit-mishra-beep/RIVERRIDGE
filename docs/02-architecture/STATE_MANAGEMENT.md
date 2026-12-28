# STATE_MANAGEMENT — Client, Server & Relational State Architecture

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/02-architecture/STATE_MANAGEMENT.md`  
> **Requirement Traceability:** DEC-014, DEC-015, DEC-017

---

## 1. Tri-Tier State Hierarchy

The platform implements a strict separation of concerns across three state layers:

```text
┌────────────────────────────────────────────────────────────────────────┐
│                        TRI-TIER STATE HIERARCHY                        │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
           ┌────────────────────────┼────────────────────────┐
           ▼                        ▼                        ▼
┌──────────────────────┐ ┌──────────────────────┐ ┌──────────────────────┐
│  1. CLIENT UI STATE  │ │ 2. SERVER DATA STATE │ │ 3. RELATIONAL STATE  │
│   (Zustand Stores)   │ │  (TanStack Query)    │ │   (PostgreSQL 16)    │
│  - Drawer open/close │ │  - Cached API queries│ │  - Canonical truth   │
│  - Active tab index  │ │  - Stale-while-reval │ │  - ACID transactions │
│  - Guest bag items   │ │  - Polling (5-10s)   │ │  - Immutable ledgers │
│  - Form dirty states │ │  - Optimistic updates│ │  - Foreign key checks│
└──────────────────────┘ └──────────────────────┘ └──────────────────────┘
```

---

## 2. Client UI State (Zustand)

Client state is ephemeral and restricted strictly to UI presentation details:
- `useCartDrawerStore`: Manages open/closed visibility of the shopping bag sidebar.
- `useFilterStore`: Tracks selected multi-faceted filter checkboxes on catalog pages before URL synchronization.
- `useGuestCartStore`: Holds unauthenticated cart items in `localStorage`. Automatically synchronizes and empties upon successful customer login.

> **CRITICAL RULE**:  
> Zustand stores must **NEVER** calculate authoritative item prices, apply discounts, or hold authoritative inventory counts. All prices and availability are derived strictly from the backend API.

---

## 3. Server Query State (TanStack Query v5)

TanStack Query manages all data fetching, caching, and mutation lifecycles:
- **Query Keys**: Structured hierarchically (e.g., `['orders', 'retail', { status: 'CONFIRMED' }]`).
- **Cache Invalidation**: Mutations automatically invalidate affected queries (e.g., packing an order invalidates both `['orders']` and `['inventory', 'allocations']`).
- **Near-Real-Time Synchronization**: Active worker queues and customer tracking pages execute background polling every 5–10 seconds to maintain cross-device sync without requiring complex WebSockets.
