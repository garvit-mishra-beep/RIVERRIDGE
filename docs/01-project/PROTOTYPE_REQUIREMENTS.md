# PROTOTYPE_REQUIREMENTS — Brand-Approval Prototype Requirements

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/01-project/PROTOTYPE_REQUIREMENTS.md`  
> **Requirement Traceability:** DEC-014, DEC-018, DEC-019, DEC-020

---

## 1. Prototype Purpose & Core Objectives

The primary objective of the RIVERRIDGE prototype is to deliver a **high-fidelity, fully interactive, locally runnable brand-approval demonstration** for executive stakeholders.

The platform must not be an empty visual mockup or a superficial facade with hardcoded metrics. It must prove the viability of uniting a premium D2C customer experience with a real, connected manufacturing ERP engine. Stakeholders must be able to interact with both interfaces simultaneously, execute end-to-end commercial and industrial workflows, and observe real-time, deterministic updates in the underlying relational database.

---

## 2. Master Demonstration Storyline

The prototype must flawlessly execute the following unbroken demonstration storyline across two connected devices (e.g., presenter laptop running the worker portal and brand owner smartphone running the storefront over local Wi-Fi):

```text
[Step 1: Storefront Discovery]
  │  Customer browses 60 realistic menswear products on smartphone.
  │  Applies filters (Size 32, Slim Fit, 100% Linen), views product details and size chart.
  ▼
[Step 2: Bag & Checkout]
  │  Customer adds Oxford Shirt to bag, logs into account, and completes checkout.
  │  Simulates UPI payment. Stock is immediately reserved and committed in database.
  ▼
[Step 3: Worker Order Queue]
  │  Presenter switches to Worker Portal on laptop.
  │  Newly placed order appears instantly in "Recent Orders" queue with status "Processing".
  │  Inventory allocation chart updates in real-time.
  ▼
[Step 4: Fulfillment & Dispatch]
  │  Worker picks, packs, and dispatches the garment with simulated carrier tracking code.
  │  Customer refreshes smartphone order page and observes live tracking event "Dispatched".
  ▼
[Step 5: Low-Stock & Demand Trigger]
  │  Storefront stock drops below threshold.
  │  System generates an intelligent production recommendation in Manufacturing module.
  ▼
[Step 6: Production & Shortage Handling]
  │  Worker reviews and approves production order for 500 units.
  │  System identifies a shortage of 100% Cotton Fabric and generates a PO recommendation.
  ▼
[Step 7: Procurement & Incoming QC]
  │  Worker approves PO, records partial delivery of fabric rolls from supplier.
  │  Inspector executes incoming QC: 9 rolls pass into Available stock; 1 roll is rejected.
  ▼
[Step 8: Factory Floor Execution (MES)]
  │  Cutting work order is released; fabric roll lot is consumed against BOM.
  │  Garment progresses through Stitching, Finishing, and Final Garment Inspection.
  │  480 garments pass Grade A, 15 require minor rework, 5 are scrapped.
  ▼
[Step 9: Finished Goods Allocation & Restock]
  │  480 finished shirts are received into Warehouse Central.
  │  Worker allocates 240 units to Online pool, 140 to Wholesale, and 100 to Shared.
  │  Customer storefront immediately reflects new stock availability.
  ▼
[Step 10: Returns & Reversal Audit]
  │  Customer files a return request for an earlier order.
  │  Worker receives returned item into Quarantine, inspects it, approves simulated refund.
  │  Financial and inventory ledgers reconcile without discrepancy.
```

---

## 3. Prototype Non-Negotiables

1. **Deterministic Persistence**: Every action updates PostgreSQL 16. Refreshing any browser page must preserve exact state.
2. **Zero Fake Metrics**: Overview KPIs, production progress bars, and inventory donut charts must be calculated dynamically from transactional records.
3. **Resettable State**: An owner-authorized demo reset feature must restore the entire 24-month seed baseline within 10 seconds.
4. **Network Boundary Enforcement**: The worker portal must reject all non-loopback connections, preventing unauthorized LAN access from mobile devices.
