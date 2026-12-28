# DESIGN_SYSTEM — Unified Spacing, Elevation & Token Architecture

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/05-design/DESIGN_SYSTEM.md`  
> **Requirement Traceability:** DEC-011, DEC-012, DEC-015

---

## 1. Spatial Rhythm & Layout Grid

- **Base Rhythm**: 4px / 8px incremental scale (4px, 8px, 12px, 16px, 24px, 32px, 48px, 64px, 96px).
- **Border Radii**: Strictly flat and restrained (0px for primary storefront buttons, 2px to 4px for form inputs and table containers). Highly rounded pills and balloon buttons are strictly prohibited.
- **Borders & Elevation**: Solid 1px borders (`#E5E0D8` on light canvas, `#2A2A2A` on dark sidebar). Natural flat elevation with subtle, diffused drop shadows (`box-shadow: 0 1px 3px rgba(0,0,0,0.05)`). Heavy drop shadows and glassmorphic blurs are prohibited.
