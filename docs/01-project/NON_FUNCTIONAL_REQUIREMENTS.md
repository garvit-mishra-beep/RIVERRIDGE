# NON_FUNCTIONAL_REQUIREMENTS — Technical Performance & Quality Criteria

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/01-project/NON_FUNCTIONAL_REQUIREMENTS.md`  
> **Requirement Traceability:** DEC-014, DEC-015, DEC-020, DEC-021

---

## 1. Quality Dimensions & Measurable Targets

### 1.1 Performance & Responsiveness (`NFR-PERF-xxx`)

| ID | Dimension | Target Metric | Verification Method |
|---|---|---|---|
| `NFR-PERF-001` | Public API Response Time | 95th percentile < 250 ms for cached/routine catalogue queries. | Automated load benchmarks. |
| `NFR-PERF-002` | Transactional Checkout Time | 95th percentile < 500 ms for atomic stock reservation and commit. | High-concurrency test suite. |
| `NFR-PERF-003` | Worker Dashboard Aggregations | Initial KPI aggregation query < 600 ms over 24-month seeded dataset. | PostgreSQL `EXPLAIN ANALYZE`. |
| `NFR-PERF-004` | Page Transition Latency | Client-side route transitions < 150 ms in Next.js 14 App Router. | Lighthouse performance audit. |
| `NFR-PERF-005` | Database Reset Duration | Full database wipe and deterministic re-seeding completed in < 15 seconds. | Reset utility timer. |

### 1.2 Security & Isolation (`NFR-SEC-xxx`)

| ID | Dimension | Target Metric | Verification Method |
|---|---|---|---|
| `NFR-SEC-001` | Network Interface Isolation | 100% of Worker Portal (Port 3001) and API (Port 5000) requests reject external LAN IPs. | Nmap / curl scan from LAN device. |
| `NFR-SEC-002` | Session Namespace Isolation | Customer session cookies (`rr_cus_sid`) rejected by 100% of Worker API routes. | Automated penetration test. |
| `NFR-SEC-003` | Password Storage Security | 100% of stored passwords hashed using Argon2id with recommended parameters. | Database inspection query. |
| `NFR-SEC-004` | Insecure Direct Object Access | 100% of customer resource mutations verify authenticated ownership server-side. | Automated IDOR attack suite. |
| `NFR-SEC-005` | Rate Limiting Enforcement | Sensitive endpoints (login, checkout) throttle requests exceeding 10 req/min/IP. | Rapid-fire HTTP request tests. |

### 1.3 Reliability & Data Integrity (`NFR-REL-xxx`)

| ID | Dimension | Target Metric | Verification Method |
|---|---|---|---|
| `NFR-REL-001` | Inventory Balance Invariant | 0 occurrences of negative available stock across any SKU/warehouse/pool. | Database CHECK constraints. |
| `NFR-REL-002` | Double-Entry Reconciliation | Sum of stock ledger movements exactly equals physical on-hand balances. | Automated ledger audit script. |
| `NFR-REL-003` | Quantity Conservation | Stage input quantity exactly equals (passed + rework + scrap + WIP) in all MES batches. | MES verification suite. |
| `NFR-REL-004` | Idempotent API Retries | Retrying checkout/payment with identical idempotency key yields identical response without side-effects. | Idempotency integration tests. |

### 1.4 Accessibility & UI Standards (`NFR-UI-xxx`)

| ID | Dimension | Target Metric | Verification Method |
|---|---|---|---|
| `NFR-UI-001` | Contrast Ratios | Minimum 4.5:1 text-to-background contrast ratio (WCAG 2.2 AA compliant). | Automated Axe accessibility audit. |
| `NFR-UI-002` | Keyboard Navigation | 100% of interactive controls, modals, and forms operable via keyboard (`Tab`, `Enter`, `Esc`). | Manual keyboard navigation audit. |
| `NFR-UI-003` | Screen Reader Accessibility | All images include meaningful descriptive `alt` text; form inputs linked to `<label>`. | Screen reader verification. |
| `NFR-UI-004` | Responsive Viewports | Zero horizontal layout overflow across 390px, 768px, 1024px, and 1440px viewports. | Playwright responsive visual suite. |
