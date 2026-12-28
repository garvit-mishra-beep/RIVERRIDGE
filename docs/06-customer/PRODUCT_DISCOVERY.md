# PRODUCT_DISCOVERY — Catalog Navigation, Search & Multi-Faceted Filters

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/06-customer/PRODUCT_DISCOVERY.md`  
> **Requirement Traceability:** DEC-013, Section 4.2

---

## 1. Faceted Filtering Engine

Storefront browsing enables simultaneous, multi-faceted filtering across:
- **Category & Subcategory**: Shirts (Formal, Oxford, Casual, Linen, Printed); Trousers (Formal, Chinos, Pleated, Relaxed, Slim); T-Shirts (Crew-neck, Polo, Oversized, Textured, V-neck).
- **Size**: Letter sizes (`S`, `M`, `L`, `XL`, `XXL`) for shirts and T-shirts; waist inches (`30`, `32`, `34`, `36`, `38`) for trousers.
- **Color**: White, Navy, Black, Olive, Warm Beige, Sky Blue, Burgundy.
- **Fit**: Slim Fit, Regular Fit, Relaxed Tailored, Oversized.
- **Fabric**: 100% Egyptian Giza Cotton, Pure Linen, Supima Cotton Knit, Wool Blend.
- **Price Range**: Slider with min/max bounds in INR.
- **Availability Matching**: Filter matches *only* variants that have `available_qty > 0` in Online or Shared pools.
