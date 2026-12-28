# API_COVERAGE_REPORT — REST Endpoints, Validation & RBAC Audit

> **Audit Phase:** Phase 00.1 Independent Audit  
> **Canonical Document:** `docs/18-audit/API_COVERAGE_REPORT.md`

---

## 1. Route Namespace Summary

- **Public Namespace (`/api/v1/public/*`)**: 7 endpoints. Unauthenticated, read-only, strict field projection (no cost prices, no unpublished drafts).
- **Customer Namespace (`/api/v1/customer/*`)**: 16 endpoints. Authenticated with `rr_cus_sid`, strict resource ownership checking.
- **Worker Namespace (`/api/v1/worker/*`)**: 118 endpoints across 17 modules. Restricted to loopback `127.0.0.1`, protected by RBAC action tokens (`requirePermission`).
- **Standard Envelopes**: 100% of endpoints return `ApiResponse<T>` or `ApiErrorResponse` with standard `meta` metadata.
