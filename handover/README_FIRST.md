# RIVERRIDGE — HANDOVER PACKAGE (`v1.0.0-demo`)

Welcome to the complete local Windows handover and demonstration bundle for **RIVERRIDGE** — a direct-to-consumer (D2C) luxury menswear e-commerce storefront integrated directly with an in-house manufacturing ERP & MES platform.

---

## 1. Double-Click Launchers (Repository Root)

| Launcher File | What It Does |
|---|---|
| [`START_RIVERRIDGE.cmd`](file:///d:/Divya/START_RIVERRIDGE.cmd) | Checks PostgreSQL & production builds, boots Express API (`5000`), Customer Storefront (`3000`), and Worker Portal (`3001`), prints Wi-Fi LAN URL + mobile QR code, and opens browser tabs. |
| [`STOP_RIVERRIDGE.cmd`](file:///d:/Divya/STOP_RIVERRIDGE.cmd) | Gracefully stops RIVERRIDGE services while leaving PostgreSQL 19 untouched. |
| [`RIVERRIDGE_STATUS.cmd`](file:///d:/Divya/RIVERRIDGE_STATUS.cmd) | Displays health, port bindings (`127.0.0.1` vs `0.0.0.0`), LAN URL, build freshness, and latest backup. |
| [`BUILD_RIVERRIDGE.cmd`](file:///d:/Divya/BUILD_RIVERRIDGE.cmd) | Compiles fresh production builds across API, Storefront, and Worker Portal. |
| [`BACKUP_RIVERRIDGE.cmd`](file:///d:/Divya/BACKUP_RIVERRIDGE.cmd) | Captures a verified database dump (`pg_dump -Fc`), compressed `storage/` uploads, and SHA-256 checksums in `backups/`. |
| [`RESET_DEMO_DATA.cmd`](file:///d:/Divya/RESET_DEMO_DATA.cmd) | Safely resets demonstration data after explicit `YES_RESET_DEMO` confirmation and an automatic pre-reset backup. |

---

## 2. Handover Documentation Index

- **Quick Start & PDF:** [`QUICK_START_GUIDE.md`](file:///d:/Divya/handover/QUICK_START_GUIDE.md) | [`RIVERRIDGE_Quick_Start_Guide.pdf`](file:///d:/Divya/handover/RIVERRIDGE_Quick_Start_Guide.pdf)
- **Customer & Worker Manuals:**
  - [`CUSTOMER_STOREFRONT_USER_MANUAL.md`](file:///d:/Divya/handover/CUSTOMER_STOREFRONT_USER_MANUAL.md)
  - [`WORKER_ERP_PORTAL_USER_MANUAL.md`](file:///d:/Divya/handover/WORKER_ERP_PORTAL_USER_MANUAL.md)
- **Demonstration Kit:**
  - [`BRAND_OWNER_DEMO_GUIDE.md`](file:///d:/Divya/handover/BRAND_OWNER_DEMO_GUIDE.md)
  - [`DEMO_SCENARIOS.md`](file:///d:/Divya/handover/DEMO_SCENARIOS.md)
  - [`DEMO_SCRIPT_ENGLISH.md`](file:///d:/Divya/handover/DEMO_SCRIPT_ENGLISH.md) (5-min, 15-min, 30-min)
  - [`DEMO_SCRIPT_HINGLISH.md`](file:///d:/Divya/handover/DEMO_SCRIPT_HINGLISH.md) (5-min, 15-min, 30-min)
  - **Presentation Deck:** [`BRAND_OWNER_PRESENTATION.md`](file:///d:/Divya/handover/BRAND_OWNER_PRESENTATION.md) | [`HTML`](file:///d:/Divya/handover/presentation/RIVERRIDGE_Brand_Owner_Presentation.html) | [`PDF`](file:///d:/Divya/handover/presentation/RIVERRIDGE_Brand_Owner_Presentation.pdf) | [`PPTX`](file:///d:/Divya/handover/presentation/RIVERRIDGE_Brand_Owner_Presentation.pptx)
- **Operations & Governance:**
  - [`TECHNICAL_HANDOVER_GUIDE.md`](file:///d:/Divya/handover/TECHNICAL_HANDOVER_GUIDE.md)
  - [`LOCAL_DEPLOYMENT_AND_OPERATIONS_MANUAL.md`](file:///d:/Divya/handover/LOCAL_DEPLOYMENT_AND_OPERATIONS_MANUAL.md)
  - [`BACKUP_RESTORE_AND_RESET_GUIDE.md`](file:///d:/Divya/handover/BACKUP_RESTORE_AND_RESET_GUIDE.md)
  - [`TROUBLESHOOTING_GUIDE.md`](file:///d:/Divya/handover/TROUBLESHOOTING_GUIDE.md)
  - [`BUSINESS_VALUE_SUMMARY.md`](file:///d:/Divya/handover/BUSINESS_VALUE_SUMMARY.md)
  - [`KNOWN_LIMITATIONS.md`](file:///d:/Divya/handover/KNOWN_LIMITATIONS.md)
  - [`FINAL_ACCEPTANCE_MATRIX.md`](file:///d:/Divya/handover/FINAL_ACCEPTANCE_MATRIX.md)
  - [`RELEASE_MANIFEST.json`](file:///d:/Divya/handover/RELEASE_MANIFEST.json)
- **Visual Tour:** [`screenshots/INDEX.md`](file:///d:/Divya/handover/screenshots/INDEX.md)
