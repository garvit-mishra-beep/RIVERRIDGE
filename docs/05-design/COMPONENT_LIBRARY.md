# COMPONENT_LIBRARY — UI Component Specifications

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/05-design/COMPONENT_LIBRARY.md`  
> **Requirement Traceability:** DEC-015, Section 9

---

## 1. Button Primitive (`Button`)

- **Primary Variant**: Solid Ink Black background (`#141414`), pure white text, rectangular 0px radius, subtle arrow icon (`→`) on CTA hover.
- **Secondary Variant**: Transparent background, 1px solid Ink Black border, black text.
- **Accent Variant**: Deep Burgundy background (`#7A1C30`), white text, used for primary checkout completion and worker approvals.
- **Ghost Variant**: Transparent, no border, text underlines on hover.

---

## 2. Product Card Primitive (`ProductCard`)

- **Aspect Ratio**: 3:4 vertical editorial portrait orientation.
- **Hover State**: Subtle, instant swap to alternate secondary photography angle (e.g. back view or fabric texture closeup).
- **Wishlist Action**: Top-right floating heart icon (44x44px touch target) with subtle outline that fills with burgundy upon click.
- **Pricing Display**: Selling price in bold (`₹3,490`); strike-through MRP if discounted (`₹4,990`).

---

## 3. Data Table Primitive (`DataTable`)

- **Header**: Compact 36px height, uppercase light gray text (`#737373`), 12px font size, sortable indicator arrows.
- **Rows**: Alternating subtle zebra striping or clean white rows separated by 1px borders (`#E5E0D8`). Hover row highlight (`#F9F8F6`).
- **Cells**: Numeric columns (amounts, quantities) aligned to the right using tabular figures (`font-variant-numeric: tabular-nums`).
