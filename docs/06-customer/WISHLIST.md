# WISHLIST — Saved Garments & Bag Migration

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/06-customer/WISHLIST.md`  
> **Requirement Traceability:** Section 4.1

---

## 1. Wishlist Operations

- **Persistence**: Wishlists are saved in database for authenticated customers.
- **Variant Resolution**: Adding an item to the wishlist saves the parent product. When the customer clicks "Move to Bag", a modal prompts for size selection before verifying stock availability and adding to bag.
