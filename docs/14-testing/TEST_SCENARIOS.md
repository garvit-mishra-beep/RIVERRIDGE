# TEST_SCENARIOS — Master Test Catalogue Across All Domains (Positive & Negative)

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/14-testing/TEST_SCENARIOS.md`  
> **Requirement Traceability:** DEC-021, Section 18.1, Section 14

---

## 1. Master Test Scenarios Inventory

| Test Case ID | Test Category | Execution Steps | Preconditions | Expected Assertion (Positive & Negative) |
|---|---|---|---|---|
| `TC-SEC-001` | Network Security | Send `GET http://<LAN-IP>:3001` from external phone. | Worker portal running on 3001. | Connection refused or timed out by OS TCP stack. |
| `TC-SEC-002` | Session Isolation| Inject `rr_cus_sid` cookie into `GET /api/v1/worker/orders`. | Valid customer session. | Express middleware rejects with `403 Forbidden` (`FORBIDDEN: Audience mismatch`). |
| `TC-SEC-003` | BFF Route Bypass | Send `GET /api/proxy/api/v1/worker/orders` to port 3000. | Storefront BFF proxy active. | BFF proxy blocks request with `403 Forbidden` (`ROUTE_NOT_ALLOWLISTED`). |
| `TC-SEC-004` | Path Traversal | Send `GET /api/proxy/..%2f..%2fetc/passwd` to port 3000. | Storefront BFF proxy active. | Proxy detects encoded traversal and returns `400 Bad Request`. |
| `TC-SEC-005` | Payload Limit | Send 2 MB JSON payload to `POST /api/proxy/api/v1/customer/cart/items`. | Storefront BFF proxy active. | Proxy rejects with `413 Payload Too Large`. |
| `TC-SEC-006` | IDOR Protection | Customer A attempts `GET /api/v1/customer/orders/:id` of Customer B. | Customer A authenticated. | Backend ownership check returns `404 Not Found` (zero info disclosure). |
| `TC-INV-001` | Concurrency Race | 10 Simultaneous checkouts for 1 final unit of `SH-OXF-WHT-M`. | Exactly 1 unit available. | Exactly 1 order succeeds (`201`); 9 orders catch `409 INSUFFICIENT_STOCK`. |
| `TC-INV-002` | Shared Race | 1 Unit in Shared pool; 1 Retail checkout and 1 Wholesale order commit simultaneously. | 1 Shared unit. | First serialized transaction commits unit; second fails with clean stock exhaustion error. |
| `TC-INV-003` | Pool Protection| Retail customer attempts to checkout an item in Wholesale-Only pool. | Online = 0, Wholesale = 50. | Cart quote returns `OUT_OF_STOCK`; checkout submission rejected. |
| `TC-ORD-001` | Checkout Flow | Customer completes checkout with valid UPI simulation. | 5 Units available. | Order `#RR-XXXX` created, reservation converted to commitment, stock available = 4. |
| `TC-ORD-002` | Pre-Dispatch Cancel| Customer cancels order `#RR-XXXX` while in `CONFIRMED` state. | Order committed. | Order transitions to `CANCELLED`, committed stock decrements, available restores to 5. |
| `TC-ORD-003` | Post-Dispatch Cancel| Customer attempts to cancel order `#RR-XXXX` after `DISPATCHED`. | Order dispatched. | Request rejected with `409 INVALID_STATE_TRANSITION`. Return workflow required. |
| `TC-MFG-001` | WIP Conservation| MES cutting stage processes 500 units: records 480 pass, 15 rework, 5 scrap. | 500 Input units. | Invariant verified: 500 == 480 + 15 + 5 + 0 active WIP. Work order advances. |
| `TC-QC-001` | QC Gatekeeper | 500 Garments inspected: 480 Grade A, 15 Rework, 5 Reject. | Inspection active. | Exactly 480 Grade A units received into stock; 20 units remain non-saleable. |
| `TC-DEMO-001`| Seed Audit | Execute `verify-counts.ts` against PostgreSQL 16 database. | Full seed executed. | Asserts exactly 60 products, 900+ SKUs, 2000 orders, 40 suppliers, 300 rolls, 180 BOMs. |
| `TC-DEMO-002`| Protected Reset | Authenticated Owner calls `POST /api/v1/worker/admin/demo-reset`. | Database modified. | Maintenance lock acquired, tables reseeded, caches cleared; completes in < 15s. |
