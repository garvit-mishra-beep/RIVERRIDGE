# CUSTOMER_PAGE_SPECIFICATIONS — Complete 30 Customer Page Specifications

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/05-design/CUSTOMER_PAGE_SPECIFICATIONS.md`  
> **Requirement Traceability:** Section 4.1

---

## 1. Master Customer Route Catalogue

| No. | Page Type | Route Path | Rendering Mode | Key Components & State |
|---|---|---|---|---|
| **01** | Homepage | `/` | SSR | Hero, category cards, seasonal featured grid, factory banner. |
| **02** | Product Listing | `/category/:slug` | SSR + CSR | Faceted filter sidebar, active tag chips, 3:4 product card grid. |
| **03** | Product Detail | `/product/:slug` | SSR + CSR | Sticky gallery, size/color variant chips, size chart dialog, bag CTA. |
| **04** | Search Results | `/search` | CSR | Debounced search input, result counts, no-result recovery cards. |
| **05** | Collections | `/collections/:slug` | SSR + CSR | Curated collection banner, editorial blurb, product grid. |
| **06** | Wishlist | `/wishlist` | CSR | Saved items grid, move-to-bag modal with size selector. |
| **07** | Shopping Bag | `/bag` | CSR | Itemized bag list, quantity stepper, coupon input, checkout CTA. |
| **08** | Login & Register | `/login`, `/register` | CSR | Split layout, form validation, return-to-checkout redirect. |
| **09** | Checkout | `/checkout` | CSR | Accordion: Address, PIN validation, shipping, simulated payment. |
| **10** | Order Confirmation| `/order-confirmation`| SSR | Order reference `#RR-XXXX`, delivery estimate, item summary. |
| **11** | Account Overview | `/account` | SSR | Account navigation, recent orders preview, default address. |
| **12** | Personal Profile | `/account/profile` | CSR | Name, email, mobile phone update form. |
| **13** | Saved Addresses | `/account/addresses`| CSR | Address cards, add/edit modal, set-as-default toggle. |
| **14** | My Orders | `/account/orders` | SSR + CSR | Filterable order history (All, Processing, Dispatched, Delivered). |
| **15** | Order Details | `/account/orders/:id`| SSR | Snapshot of purchase, download demo invoice, cancel button. |
| **16** | Order Tracking | `/account/orders/:id/tracking`| SSR + CSR | Live milestone timeline, carrier name, simulated tracking ID. |
| **17** | Returns Request | `/account/orders/:id/returns`| CSR | Item selection checkboxes, reason dropdown, photo upload mock. |
| **18** | Refund Status | `/account/refunds` | SSR | Refund history table, simulated bank credit status, refund IDs. |
| **19** | Account Settings | `/account/settings` | CSR | Password change form, notification toggle mocks. |
| **20** | About Us | `/about-us` | SSR | Brand story, in-house manufacturing manifesto. |
| **21** | Our Factory | `/our-factory` | SSR | Visual factory tour: fabric storage, cutting, stitching, finishing. |
| **22** | Craftsmanship | `/our-craftsmanship` | SSR | Fabric specs, French seams, mother-of-pearl buttons, durability. |
| **23** | Contact Us | `/contact-us` | CSR | Support inquiry form with simulated ticket ID feedback. |
| **24** | FAQs | `/faqs` | SSR + CSR | Accordion FAQ list (Shipping, Sizing, Factory, Returns). |
| **25** | Size Guide | `/size-guide` | SSR | Measurement charts for Shirts, Trousers, and T-Shirts. |
| **26** | Shipping Policy | `/shipping-policy` | SSR | Demo delivery terms, serviceability notice. |
| **27** | Return Policy | `/return-policy` | SSR | 7-day return terms, QC inspection conditions. |
| **28** | Privacy Policy | `/privacy-policy` | SSR | Demo privacy disclosure, local cookie storage statement. |
| **29** | Terms & Conditions| `/terms` | SSR | Demonstration terms of service. |
| **30** | Branded 404 | `/not-found` | SSR | Witty editorial recovery message and links to main categories. |
