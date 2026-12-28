# ACCESSIBILITY — WCAG 2.2 AA Compliance & Keyboard Navigation

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/05-design/ACCESSIBILITY.md`  
> **Requirement Traceability:** Section 9.4

---

## 1. Accessibility Standards

- **Contrast Ratios**: Minimum 4.5:1 for normal body text and 3:1 for large display headlines against their respective background surfaces.
- **Keyboard Navigation**:
  - `Tab` / `Shift+Tab`: Predictable logical focus traversal.
  - `Enter` / `Space`: Activates buttons, toggles checkboxes, opens dropdown menus.
  - `Esc`: Closes open dialogs, drawers, and modal sheets immediately.
- **Visible Focus Rings**: High-contrast, 2px solid focus rings (`outline: 2px solid #7A1C30; outline-offset: 2px`) on all focusable elements.
- **Screen Reader Support**: Semantic HTML tags (`<main>`, `<nav>`, `<header>`, `<footer>`, `<article>`), accurate ARIA labels, and descriptive image alt tags.
