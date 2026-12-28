# DESIGN_ANTI_PATTERNS — Strictly Prohibited Visual Elements

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/05-design/DESIGN_ANTI_PATTERNS.md`  
> **Requirement Traceability:** DEC-011, DEC-012, Section 9.4

---

## 1. Prohibited Visual Anti-Patterns

The following design elements are **strictly prohibited** across both applications:

1. **NO CSS Gradients**: Flat, solid background surfaces only. Gradients in buttons, banners, or chart fills are banned.
2. **NO Glassmorphism**: No translucent frosted glass backgrounds (`backdrop-blur`) or semi-transparent floating cards.
3. **NO Neon or Vibrant Glows**: No fluorescent accents, neon borders, or pulsating box-shadow glows.
4. **NO Pill-Shaped Cards**: Cards must maintain crisp 0px to 4px rectangular corners.
5. **NO Generic AI SaaS Aesthetic**: No floating 3D spheres, cartoonish tech avatars, or meaningless abstract card walls.
6. **NO Dead Links or Fake Buttons**: Every visible button, navigation item, and link must execute a functional action or display an honest "Simulated/Deferred" notice.
