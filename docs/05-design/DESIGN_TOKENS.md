# DESIGN_TOKENS — CSS Custom Properties & Tailwind Token Map

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/05-design/DESIGN_TOKENS.md`  
> **Requirement Traceability:** DEC-015, Section 9.2

---

## 1. CSS Custom Properties (`:root`)

```css
:root {
  /* Brand Core */
  --color-brand-burgundy: #7A1C30;
  --color-brand-burgundy-hover: #631425;
  --color-brand-ink: #141414;
  --color-brand-ivory: #F5F2ED;
  --color-brand-stone: #C8BBA9;
  --color-brand-border: #E5E0D8;

  /* Worker Workspace */
  --color-worker-sidebar: #1A1A1A;
  --color-worker-sidebar-border: #2A2A2A;
  --color-worker-sidebar-text: #E5E5E5;
  --color-worker-sidebar-active: #7A1C30;
  --color-worker-canvas: #F5F2ED;
  --color-worker-card: #FFFFFF;

  /* Semantic Statuses */
  --color-status-success-text: #2D5A27;
  --color-status-success-bg: #EBF2EA;
  --color-status-warning-text: #9A6700;
  --color-status-warning-bg: #FFF8E6;
  --color-status-error-text: #A61B1B;
  --color-status-error-bg: #FDF0F0;

  /* Typography */
  --font-serif: "Baskerville", "Georgia", serif;
  --font-sans: "Inter", -apple-system, BlinkMacSystemFont, sans-serif;

  /* Radii */
  --radius-none: 0px;
  --radius-sm: 2px;
  --radius-md: 4px;
}
```
