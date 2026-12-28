# PRODUCT_MANAGEMENT — Catalog Administration, Media & Publishing

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/07-worker/PRODUCT_MANAGEMENT.md`  
> **Requirement Traceability:** Section 4.2, Section 5

---

## 1. Product Lifecycle Management

- **Draft State**: Products under creation with incomplete images or variants remain `DRAFT` and are invisible on storefront.
- **Publishing Criteria**: A product can be transitioned to `PUBLISHED` only if it possesses:
  - At least 1 valid category and subcategory.
  - At least 1 active SKU variant with valid price and MRP.
  - At least 2 uploaded product images.
- **Archiving**: Products with historical order references can be transitioned to `ARCHIVED`, removing them from public listing while preserving relational data integrity.
