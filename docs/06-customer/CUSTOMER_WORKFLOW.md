# CUSTOMER_WORKFLOW — End-to-End Customer Lifecycle

> **Classification:** CONFIRMED-PROTOTYPE & DECISION-LOG  
> **Canonical Document:** `docs/06-customer/CUSTOMER_WORKFLOW.md`  
> **Requirement Traceability:** DEC-017, Section 4.3

---

## 1. Customer Journey Overview

The customer journey connects discovery, shopping bag persistence, identity verification, checkout stock reservation, payment simulation, and post-purchase self-service:

```mermaid
flowchart TD
  Guest[Guest Visitor] --> Browse[Browse & Filter 60 Products]
  Browse --> PDP[Select Variant on PDP]
  PDP --> Bag[Add to Persistent Guest Bag]
  Bag --> Checkout[Proceed to Checkout]
  Checkout --> AuthCheck{Authenticated?}
  AuthCheck -- No --> Login[Login / Register & Merge Bag]
  AuthCheck -- Yes --> Address[Select / Add Delivery Address]
  Login --> Address
  Address --> PIN[Validate Serviceable PIN]
  PIN --> Payment[Simulate Payment: UPI / Card / COD]
  Payment --> Commit[Atomic Stock Reservation & Order Confirmation]
  Commit --> Track[View Live Fulfillment Timeline]
  Track --> PostPurchase{Order Delivered?}
  PostPurchase -- Pre-Dispatch --> Cancel[Self-Service Cancellation]
  PostPurchase -- Post-Delivery --> Return[Initiate Return / Exchange]
```
