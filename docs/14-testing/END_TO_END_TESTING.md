# END_TO_END_TESTING — Playwright Cross-App Automated Journeys

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/14-testing/END_TO_END_TESTING.md`  
> **Requirement Traceability:** Section 18

---

## 1. Cross-App E2E Scenarios

- **Journey 1: Customer Order to Worker Dispatch**: Playwright opens Storefront (Port 3000), checks out an Oxford shirt, switches context to Worker Portal (Port 3001), packs and dispatches the order, and asserts customer tracking reflects "Dispatched".
