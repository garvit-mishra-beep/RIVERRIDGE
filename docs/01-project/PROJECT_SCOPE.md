# PROJECT_SCOPE — Operational Scope & Functional Boundaries

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/01-project/PROJECT_SCOPE.md`  
> **Requirement Traceability:** DEC-001 through DEC-022

---

## 1. System In-Scope Capabilities

The RIVERRIDGE platform encompasses the following fully functional, database-backed functional domains:

### 1.1 Direct-to-Consumer (D2C) Storefront
- **Public Product Discovery**: Browsing across 60 seeded products in Shirts, Trousers, and T-Shirts; live multi-faceted filtering (size, color, fit, fabric, price); 10 curated collections; debounced instant search.
- **Product Detail Specifications**: High-resolution image galleries, dynamic variant selector, real-time availability derived from online and shared stock pools, comprehensive size charts, fabric specs, and care instructions.
- **Customer Identity & Sessions**: Registration, secure login with Argon2id password hashing, database-backed sessions, profile updates, and saved delivery addresses.
- **Persistent Shopping Bag**: Guest cart persistence in local storage, deterministic server-side cart merge upon login, inventory validation, and price checks.
- **Simulated Checkout**: Delivery address capture, PIN code serviceability validation, coupon code application, shipping fee calculation, and payment simulation (Prepaid Card, UPI, and Cash on Delivery).
- **Self-Service Customer Portal**: Order history, immutable order detail snapshots, live fulfillment event timeline, pre-dispatch cancellation, return/exchange request filing, and refund status tracking.

### 1.2 Worker Operational Portal
- **Executive Overview Dashboard**: High-level KPI summary (Revenue, Orders, Available Stock, Active Batches), interactive 6-month sales trend chart, active batch progress cards, recent orders table, and 3-pool inventory allocation donut chart.
- **Catalogue & Commercial Management**: Comprehensive product and SKU administration, category taxonomy, collection curation, pricing tier configuration, coupon management, and customer review moderation.
- **Hybrid Finished Goods Inventory**: Multi-warehouse stock tracking, 3-pool logical allocation (Wholesale-only, Online-only, Shared), inter-pool stock reallocations, physical inventory verification, and double-entry movement ledger.
- **Wholesale Order Operations**: B2B buyer profiles, wholesale price tier enforcement, bulk order drafting, inventory commitment from wholesale and shared pools, fulfillment, and offline payment logging.
- **Intelligent Procurement & Suppliers**: Supplier directory, material offering catalogs, rule-based shortage recommendations, multi-tier purchase order approvals, partial delivery receipt, and incoming quality quarantine.
- **Raw Material Inventory**: Fabric roll tracking with dye lot and length attributes, trims/accessories tracking, storage rack/bin locations, stock reservation for production orders, issue to lines, and scrap recording.
- **Product Engineering & BOM**: Master and variant-specific Bill of Materials, multi-level subassemblies, versioning, approved substitute materials, and component yield/wastage modeling.
- **Intelligent Production Planning**: Demand-driven production recommendations, capacity checks, manual overrides, production order scheduling, and material readiness verification.
- **Manufacturing Execution System (MES)**: Configurable multi-stage routings (Cutting, Stitching, Finishing, QC, Packaging, Finished Goods Receipt), work order tracking, operator and machine assignments, machine downtime tracking, and WIP quantity conservation.
- **Quality Control Management**: 4-stage quality inspections (Incoming Materials, In-Process, Finished Garments, Customer Returns), defect classification, rework loops, and grade dispositions.
- **Order Fulfillment & Logistics**: Warehouse pick/pack workflows, packaging verification, shipping label generation, simulated carrier tracking milestone updates, and Return-to-Origin (RTO) processing.
- **Financial & Operational Analytics**: Simplified revenue, COGS, gross margin calculations, expense tracking, CSV data exports with formula-injection sanitization, and structured audit logging.
- **Worker & Role Administration**: Employee account creation, role assignments, fine-grained action permissions, deactivation, and protected owner-only demo database reset.

---

## 2. In-Scope vs Out-of-Scope Boundary Matrix

| Functional Area | In-Scope for Prototype | Out-of-Scope (Deferred to Production) |
|---|---|---|
| **User Types** | Customer (with Guest state) & Worker | Third-party supplier login, public B2B wholesale self-registration |
| **Catalog** | 60 Menswear products (Shirts, Trousers, T-Shirts), 900+ SKUs | Womenswear, childrenswear, footwear, leather accessories |
| **Payments** | Simulated Card, UPI, and Cash on Delivery (COD) | Real payment gateways (Razorpay, Stripe), real banking APIs |
| **Logistics** | Simulated carrier milestones, local tracking numbers | Live courier APIs (Shiprocket, Bluedart, Delhivery), GPS tracking |
| **Messaging** | Local DB-persisted notifications, UI alert feeds | Real SMS gateways (Twilio), WhatsApp Business API, SendGrid |
| **Taxation & Finance**| Simplified price models, demo invoice rendering | Real GST filing, GSTR-1/3B reconciliation, statutory accounting |
| **Factory Hardware** | Manual UI event recording, simulated machine states | IoT machine sensors, PLC SCADA integration, RFID automated gates |
| **Deployment** | Native local Windows environment, loopback isolation | AWS/GCP cloud hosting, Kubernetes, Docker, public domains |
