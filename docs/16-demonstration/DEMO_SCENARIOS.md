# DEMO_SCENARIOS — Verified Demonstration Walkthrough Scenarios

> **Classification:** RELEASE VERIFIED (Phase 19)  
> **Canonical Document:** `docs/16-demonstration/DEMO_SCENARIOS.md`  
> **Requirement Traceability:** Section 1.3, Section 19

---

## 1. Scripted Demonstration Scenarios

1. **Scenario A (Mobile Wi-Fi Storefront Checkout & Live Worker Order Ingestion)**:
   - Launch `START_RIVERRIDGE.cmd` on laptop, scan mobile QR (`http://<LAN-IP>:3000`), sign in as Customer `arjun.sharma@example.com`, add garment to bag, apply coupon `AUTUMN20` / `CHELSEA15`, and submit simulated UPI payment.
   - Open `http://127.0.0.1:3001` as `EMP-001` (`meera.patel@riverridge.internal`), verify live order arrival, execute pick/pack + dispatch, and confirm live carrier tracking updates on Customer portal.
2. **Scenario B (BOM Engineering, Production Planning & MES Execution)**:
   - Sign in as `EMP-002` (`rajesh.varma@riverridge.internal`, Production Manager), inspect BOM versions & routing stages (`/engineering`), review MRP planning runs (`/planning`), inspect active shopfloor batch `BATCH-0001` (`/manufacturing`), and verify QC inspection approval (`EMP-004` `vikram.singh@riverridge.internal`) before FG receipt.
3. **Scenario C (3-Pool Inventory Allocation & Anti-Overselling)**:
   - Sign in as `EMP-003` (`anita.desai@riverridge.internal`, Inventory Manager), inspect 3 warehouses (`WH-BLR-01`, `WH-MUM-02`, `WH-DEL-03`) and 3 isolated pools (`ONLINE`, `WHOLESALE`, `RESERVED_BUFFER`), confirming negative-stock prevention (`available >= 0`).
4. **Scenario D (After-Sales Return, Inspection & Double-Entry Accounting)**:
   - Inspect return case lifecycle, FIFO inventory valuation & profitability (`/finance`, `/analytics`), and verify immutable RBAC & security audit trail (`/admin/audit`).
5. **Scenario E (Role Boundary Contrast & Recovery Verification)**:
   - Demonstrate `EMP-002` / `EMP-004` accessing authorized production/quality views while blocked cleanly (`403`) on Finance/Worker Admin, plus `BACKUP_RIVERRIDGE.cmd` and guarded `RESET_DEMO_DATA.cmd`.
