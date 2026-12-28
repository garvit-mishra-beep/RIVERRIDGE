# RIVERRIDGE — Customer Storefront User Manual

**Access URLs:**
- Host PC: `http://localhost:3000`
- Local Wi-Fi Smartphone / Tablet: `http://<Active-LAN-IP>:3000` (shown on `START_RIVERRIDGE.cmd`)

---

## 1. Browsing & Product Discovery

- **Collections & Categories (`/collections`, `/category/shirts`, `/category/trousers`, `/category/t-shirts`, `/new-in`):** Browse 60 menswear garments across 10 curated collections (`sovereign`, `savile-formals`, `riviera-linen`, `deccan-silks`, `mayfair-autumn`, `kashmir-luxe`, `belgrave-monochrome`, `st-james-classics`, `imperial-ceremonial`, `regent-leisure`).
- **Predictive Search (`/search`):** Use the header search bar for instant typeahead product suggestions or full-page filtered search across color, size, fit, stock status, and INR price band.
- **Size & Fit Guides (`/size-guide`):** Review detailed garment specifications for Shirts, Trousers, and T-Shirts.

## 2. Product Detail Page (PDP), Real-Time Availability & Wishlist

- Select **Color Swatches** and **Sizes** to view live channel-segregated `ONLINE` stock status (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`).
- Save garments to **Wishlist (`/wishlist`, `/account/wishlist`)** as either a guest or signed-in customer, and move items directly to the Shopping Bag.

## 3. Shopping Bag, Coupons & Checkout (`/bag`, `/checkout`)

- Guests and authenticated customers maintain server-backed bags (`guest cart` merges seamlessly on customer sign-in).
- **Apply Coupon Codes:** Try `AUTUMN20` (10% off), `CHELSEA15` (20% off), `BESPOKE25` (₹500 off), or `ELEGANCE15`.
- **Checkout Flow:** Select or enter shipping address -> Calculate live server-side GST/discount quote -> Lock temporary 3-pool stock reservation -> Select **UPI**, **Card**, or **Cash on Delivery (COD)** -> Submit simulated payment -> Receive order confirmation (`RR-...`).

## 4. Customer Account Portal (`/account`)

- **Demo Customer Account:** `arjun.sharma@example.com` (Password configured via `DEMO_CUSTOMER_PASSWORD` in local `.env`).
- **Addresses (`/account/addresses`):** Add, edit, delete, or assign default shipping/billing addresses.
- **Order History & Tracking (`/account/orders`):** View itemized invoices, live fulfilment stage, and simulated carrier tracking timeline (`ORD-000001..000006` pre-seeded + live orders).
- **Cancellations, Returns & Exchanges (`/account/returns`, `/account/refunds`):** Request pre-dispatch cancellations or file return/exchange requests with photo uploads on delivered orders within the return window.
