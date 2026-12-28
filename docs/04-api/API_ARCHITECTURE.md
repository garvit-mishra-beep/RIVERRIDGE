# API_ARCHITECTURE — REST Conventions, Route Namespaces & Proxies

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/04-api/API_ARCHITECTURE.md`  
> **Requirement Traceability:** DEC-002, DEC-014, Section 13

---

## 1. RESTful Namespacing & Route Isolation

The backend API exposes three strictly isolated route namespaces:

```text
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                              API ROUTE NAMESPACE MATRIX                                │
└───────────────────────────────────────────┬────────────────────────────────────────────┘
                                            │
        ┌───────────────────────────────────┼───────────────────────────────────┐
        ▼                                   ▼                                   ▼
┌──────────────────────┐        ┌──────────────────────┐        ┌──────────────────────┐
│  /api/v1/public/*    │        │ /api/v1/customer/*   │        │  /api/v1/worker/*    │
│  - Unauthenticated   │        │ - Authenticated      │        │ - Private Loopback   │
│  - Read-Only Catalog │        │   Customer Session   │        │ - Authenticated      │
│  - Published items   │        │ - Bag, Checkout,     │        │   Worker Session     │
│  - Size guides & FAQs│        │   Orders & Returns   │        │ - RBAC Route Guards  │
└──────────────────────┘        └──────────────────────┘        └──────────────────────┘
```

1. **Public Namespace (`/api/v1/public/*`)**:
   Exposed to unauthenticated shoppers. Returns only published products, category taxonomies, and public availability status. Internal cost prices, supplier details, raw materials, and unpublished items are strictly filtered from projections.
2. **Customer Namespace (`/api/v1/customer/*`)**:
   Requires an active, authenticated customer session (`rr_cus_sid`). Enforces strict server-side resource ownership: customers can only view and mutate their own orders, addresses, and return requests.
3. **Worker Namespace (`/api/v1/worker/*`)**:
   Accessible **ONLY** via the host loopback interface (`127.0.0.1`). Requires an active worker session (`rr_wrk_sid`) and evaluates fine-grained RBAC permissions on every endpoint. Any request originating outside loopback is immediately rejected by the network ingress layer.
