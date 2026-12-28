# RIVERRIDGE — Live Presenter Script (Hinglish: 5 / 15 / 30 Minutes)

**Taiyari (Pre-Demo):** Desktop pe `START_RIVERRIDGE.cmd` double-click karein. Laptop screen pe Storefront (`localhost:3000`), Worker Portal (`127.0.0.1:3001`), aur terminal/browser me Wi-Fi QR ready rakhein.

---

## Track A — 5-Minute Executive Highlight

- **[0:00–1:00] Vision & Problem Statement:**
  *"RIVERRIDGE ek single unified platform hai jo humare premium menswear D2C Storefront aur in-house factory ERP ko ek hi PostgreSQL database par connect karta hai. Website orders, wholesale bulk deals, aur factory floor live sync mein rehte hain."*
- **[1:00–2:30] Phone Pe Storefront Checkout:**
  Phone se QR scan karke `http://<LAN-IP>:3000` kholein -> Shirt PDP pe live `IN_STOCK` dikhayein -> `arjun.sharma@example.com` se login karein -> `AUTUMN20` coupon lagake UPI simulation se instant order place karein.
- **[2:30–4:00] Laptop Pe Worker ERP Dispatch:**
  Laptop pe `127.0.0.1:3001` pe `EMP-001` (Meera Patel) login karein -> naya order queue me turant dikhega -> Pick/Pack aur Dispatch karein -> phone pe tracking page refresh karke live `SHIPPED` status dikhayein.
- **[4:00–5:00] Finance & Owner Governance:**
  `/finance` aur `/analytics` kholke ₹130.87 Cr inventory valuation aur Audit Logs dikhayein.

---

## Track B — 15-Minute Core Owner Walkthrough

1. **One-Click Launch & Security Isolation (0:00–2:30):** `START_RIVERRIDGE.cmd` run karke dikhayein kaise ek click mein sab start hota hai aur mobile pe sirf Storefront (`3000`) khulta hai — Worker Portal (`3001`) aur API (`5000`) Wi-Fi se completely blocked rehte hain.
2. **Storefront Experience (2:30–6:00):** `The Sovereign Collection`, live search, Size Guide, Wishlist, `CHELSEA15` coupon, aur GST invoice quote + UPI checkout dikhayein.
3. **3-Pool Inventory Discipline (6:00–9:30):** `EMP-003` (Anita Desai) se login karke `ONLINE`, `WHOLESALE`, aur `RESERVED_BUFFER` pools dikhayein (Bengaluru, Mumbai, Delhi warehouses) — retail spike kabhi wholesale stock ko oversell nahi hone deta.
4. **BOM Engineering, Planning & Shopfloor MES (9:30–13:00):** `EMP-002` (Rajesh Varma) se `/engineering` BOM costing, `/planning` MRP, aur `BATCH-0001` MES stages dikhayein — aur contrast dikhayein ki Production Manager Finance module open kare toh strict RBAC `403` block lagta hai.
5. **QC Signoff, P&L & Safe Reset (13:00–15:00):** `EMP-001` pe wapas aake analytics, audit trail, aur ek-click `BACKUP_RIVERRIDGE.cmd` / `RESET_DEMO_DATA.cmd` samjhayein.

---

## Track C — 30-Minute Detailed Walkthrough

- Track B ke saath yeh deep dives cover karein:
  - **Catalogue & Pricing Governance (5m):** Draft -> Approval -> Publish lifecycle, multi-variant matrix, aur alag Retail vs Wholesale pricing tiers.
  - **Wholesale Bulk Management (4m):** `WSO-00001` credit limit checks aur `WHOLESALE` pool locking.
  - **Procurement & Dye-Lot Fabric Rolls (5m):** 40 suppliers, 200 POs, aur 1,200 fabric rolls ka roll-by-roll consumption tracking.
  - **Customer Returns & Reversals (4m):** `ORD-000001` return request -> QC Quarantine -> immutable accounting reversal.
  - **Backup & Recovery Proof (2m):** `RIVERRIDGE_STATUS.cmd` + `BACKUP_RIVERRIDGE.cmd` + `STOP_RIVERRIDGE.cmd`.
