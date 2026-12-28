# PRICING_AND_DISCOUNTS — MRP, Selling Price, Tiers & Coupons

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/07-worker/PRICING_AND_DISCOUNTS.md`  
> **Requirement Traceability:** Section 4.3, Section 5

---

## 1. Pricing Structure

- **Retail MRP & Selling Price**: Set per product parent with optional variant overrides.
- **Wholesale Price Tiers**: Volume-based discounts for wholesale buyers:
  - 50–99 units: 20% discount off retail base price.
  - 100–249 units: 30% discount.
  - 250+ units: 40% discount.
- **Coupon Configuration**: Configurable codes (e.g. `WELCOME10`, `FESTIVE15`), percentage or fixed amount, expiration date, and maximum discount cap.
