# PHASE_00_REMEDIATION_REPORT — Detailed Remediation Log & Actions

> **Audit Phase:** Phase 00.1 Independent Remediation  
> **Canonical Document:** `docs/18-audit/PHASE_00_REMEDIATION_REPORT.md`

---

## 1. Itemized Remediation Log

### Finding AUDIT-001: Mobile-to-Backend Connectivity & BFF Proxy
- **Defect Identified**: Storefront bound to 0.0.0.0 is reachable from a mobile phone on Wi-Fi, but the Express API binds to loopback (127.0.0.1:5000). A mobile browser cannot call `http://127.0.0.1:5000` because 127.0.0.1 refers to the mobile phone itself.
- **Remediation Executed**:
  - Authored a comprehensive specification for a Same-Origin Server-Side BFF Proxy inside `apps/storefront` (`/api/proxy/[...path]`).
  - Added strict route allowlisting (public and customer endpoints only; all worker routes return 403 Forbidden).
  - Added payload size limits (1MB JSON, 5MB photo uploads) and path traversal blocking.
  - Updated `docs/02-architecture/SYSTEM_ARCHITECTURE.md`, `docs/02-architecture/DATA_FLOW.md`, `docs/04-api/API_ARCHITECTURE.md`, and `docs/15-deployment/LOCAL_NETWORK_ACCESS.md`.
- **Verification**: Documented end-to-end mobile request sequence and added negative test `TC-SEC-003`.

### Finding AUDIT-002: Port-Sharing Cookie Boundary & Session Audience
- **Defect Identified**: In RFC 6265, cookies do not isolate by TCP port. If storefront (3000) and worker portal (3001) run on the same domain (`localhost` or `127.0.0.1`), cookies set on port 3000 would be transmitted to port 3001.
- **Remediation Executed**:
  - Implemented 4-tier isolation:
    1. Independent cookie names: `rr_cus_sid` vs `rr_wrk_sid`.
    2. Independent cryptographic signing secrets: `SESSION_SECRET_CUSTOMER` vs `SESSION_SECRET_WORKER`.
    3. Database session audience binding: `audience ENUM ('CUSTOMER', 'WORKER')`.
    4. Proxy-level cookie stripping: Customer BFF proxy unconditionally strips worker cookies and vice-versa.
  - Updated `docs/11-security/SESSION_MANAGEMENT.md` and `docs/11-security/PRIVATE_WORKER_ACCESS.md`.
- **Verification**: Added negative test `TC-SEC-002` asserting that customer sessions presenting to worker routes are rejected with 403 Forbidden.

### Finding AUDIT-004: Decimal Precision & Monetary Invariants
- **Defect Identified**: Lack of explicit decimal precision for measurements and costing in the data dictionary.
- **Remediation Executed**:
  - Standardized monetary values to integer minor units (paise: `INTEGER` / `BIGINT`).
  - Standardized fabric roll lengths to `DECIMAL(10,2)` meters.
  - Standardized BOM component quantities to `DECIMAL(10,3)`.
  - Updated `docs/03-database/DATA_DICTIONARY.md`, `docs/03-database/TRANSACTION_MANAGEMENT.md`, and `docs/09-manufacturing/BILL_OF_MATERIALS.md`.
- **Verification**: Data dictionary reviewed and verified.

### Finding AUDIT-006: Documentation Count Discrepancy (209 vs 210)
- **Defect Identified**: Section 2 of `PHASE_00_COMPLETION_REPORT.md` reported 209 files before counting itself, creating an apparent mismatch with the 210 total project Markdown files.
- **Remediation Executed**: Reconciled the file manifest in `DOCUMENTATION_MANIFEST.md` and updated `PROJECT_STATUS.md`.
- **Verification**: Automated audit script confirms exact file counts.
