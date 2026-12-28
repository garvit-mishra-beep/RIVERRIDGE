# RESPONSIVE_DESIGN — Viewport Breakpoints & Adaptive Layouts

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/05-design/RESPONSIVE_DESIGN.md`  
> **Requirement Traceability:** DEC-021, Gate 02, Section 9.4

---

## 1. Breakpoint Architecture

| Target Device | Breakpoint Width | Storefront Behavior | Worker Portal Behavior |
|---|---|---|---|
| **Mobile** | `< 768px` (`390px` target) | Single-column stack, slide-over navigation drawer, bottom sticky bag CTA. | Collapsed icon sidebar, scrollable horizontal tables, stacked KPI cards. |
| **Tablet** | `768px` – `1023px` (`768px` target)| 2-column product grid, collapsible filter drawer. | Condensed sidebar, 2x2 KPI card grid, responsive data charts. |
| **Desktop** | `1024px` – `1439px` (`1024px` target)| 3-column product grid, sticky PDP gallery. | Full expanded sidebar, side-by-side charts and recent orders table. |
| **Wide Desktop**| `>= 1440px` (`1440px` target)| 4-column product grid, max 1440px container centering. | High-density multi-pane view with dedicated detail inspector drawers. |
