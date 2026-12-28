# ANIMATION_GUIDELINES — Micro-Transitions & Motion Restraint

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/05-design/ANIMATION_GUIDELINES.md`  
> **Requirement Traceability:** Section 9.4

---

## 1. Motion Principles

- **Subtle & Purposeful**: Animations are used exclusively to communicate physical state changes (e.g. drawer opening, accordion expansion, button loading spinners).
- **Duration**: Fast, responsive durations between 150ms and 200ms using `cubic-bezier(0.16, 1, 0.3, 1)` easing.
- **Prefers-Reduced-Motion**: All CSS transitions and animations must be disabled when `prefers-reduced-motion: reduce` is detected.
- **Prohibited**: Bouncing elements, floating decorative blobs, spinning entrance cards, or continuous distracting loops.
