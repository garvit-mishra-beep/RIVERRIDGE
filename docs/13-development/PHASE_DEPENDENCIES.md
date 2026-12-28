# PHASE_DEPENDENCIES — Inter-Phase Dependency Graph & Early Slices

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/13-development/PHASE_DEPENDENCIES.md`  
> **Requirement Traceability:** Section 16

---

## 1. Critical Dependency Resolution

- **Early Inventory Slice in Phase 06**: Customer checkout (Phase 06) requires working transactional inventory reservation logic. Rather than waiting for the full worker inventory UI (Phase 10), Phase 06 implements the core transactional inventory service (`stock_allocations`, row locking, 15m TTL). Phase 10 subsequently builds upon this core to deliver the full worker management screens, inter-warehouse transfers, and reconciliation audits.
- **Early Customer Requests in Phase 07**: Phase 07 enables customer cancellation and return request creation. Phase 11 delivers the worker-side fulfillment queues and return inspection approvals.
