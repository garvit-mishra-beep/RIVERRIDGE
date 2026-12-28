# SHOPPING_CART — Bag Persistence, Calculations & Merging

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/06-customer/SHOPPING_CART.md`  
> **Requirement Traceability:** DEC-017, Section 4.3

---

## 1. Shopping Bag Mechanics

- **No Stock Held in Bag**: Merely adding an item to the shopping bag does **NOT** reserve physical stock. Stock reservations occur exclusively at the checkout submission step.
- **Server-Authoritative Pricing**: The bag queries `POST /api/v1/customer/cart/quote` to compute item subtotal, active discounts, and estimated delivery fee. Client-side price tampering is impossible.
