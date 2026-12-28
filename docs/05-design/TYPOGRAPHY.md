# TYPOGRAPHY — Type Scale, Font Families & Hierarchy

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/05-design/TYPOGRAPHY.md`  
> **Requirement Traceability:** DEC-011, DEC-012, Section 9.2

---

## 1. Font Family Pairing

1. **Display & Editorial Serif**:
   - `font-serif`: Baskerville, Georgia, "Times New Roman", serif.
   - *Application*: Brand wordmark (`RIVERRIDGE`), homepage editorial hero headline ("Refined Menswear for Everyday Distinction"), collection titles, and section headers.
2. **Functional UI Sans-Serif**:
   - `font-sans`: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif.
   - *Application*: Navigation links, product titles, variant chips, body text, form labels, data tables, and all worker dashboard screens.
3. **Quirky Script Accent (5% Storefront Only)**:
   - `font-script`: "Caveat", "Reenie Beanie", cursive.
   - *Application*: Subtle handwritten editorial notes (e.g. `*For plans, and unplanned plans.*`).

---

## 2. Typography Scale

| Token | Size | Line Height | Weight | Tracking | Primary Usage |
|---|---|---|---|---|---|
| `text-display` | 48px (3rem) | 1.15 | 400 (Regular) | `-0.02em` | Homepage Hero Headline |
| `text-h1` | 32px (2rem) | 1.25 | 500 (Medium) | `-0.01em` | Page Titles, PDP Product Name |
| `text-h2` | 24px (1.5rem) | 1.30 | 500 (Medium) | `0em` | Section Titles, Worker Header |
| `text-h3` | 18px (1.125rem) | 1.40 | 600 (Semibold) | `0em` | Card Headings, Modal Titles |
| `text-body` | 14px (0.875rem) | 1.50 | 400 (Regular) | `0em` | Product Descriptions, Tables |
| `text-caption` | 12px (0.75rem) | 1.40 | 400 / 500 | `+0.01em` | Badges, Timestamps, Table Headers |
| `text-mono` | 13px (0.8125rem)| 1.40 | 400 (Regular) | `0em` | SKUs, Tracking Codes, Paired Currencies |
