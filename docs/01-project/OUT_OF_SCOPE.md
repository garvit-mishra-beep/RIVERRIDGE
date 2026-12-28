# OUT_OF_SCOPE — Explicit Exclusions & Deferred Scope

> **Classification:** DEFERRED-PRODUCTION  
> **Canonical Document:** `docs/01-project/OUT_OF_SCOPE.md`  
> **Requirement Traceability:** DEC-014, DEC-017, DEC-020

---

## 1. Explicitly Excluded Features (Phase 00–19 Prototype)

The following capabilities are deliberately excluded from the current prototype scope and must not be implemented:

1. **Real Payment Gateway Integration**:
   - Live payment processing via Razorpay, Stripe, PayU, or CCavenue.
   - Real bank account settlements, chargeback handling, or credit card tokenization.
   - *Prototype Solution*: High-fidelity local payment simulation with explicit success/failure scenarios.
2. **Real Logistics Carrier APIs**:
   - Integration with Shiprocket, Delhivery, Bluedart, or FedEx APIs.
   - Real webhook ingestion for courier scans.
   - *Prototype Solution*: Deterministic local fulfillment milestone generator.
3. **External Messaging Gateways**:
   - SMS dispatch via Twilio/Gupshup or transactional emails via SendGrid/AWS SES.
   - WhatsApp Business messaging.
   - *Prototype Solution*: Local database notification feed and UI activity logs.
4. **Statutory Taxation & Regulatory Compliance**:
   - Automated GST calculation, HSN code lookups, GSTR-1/3B filing, or E-Way bill generation.
   - Legally compliant statutory tax invoices.
   - *Prototype Solution*: Simplified price breakdowns clearly watermarked as "DEMONSTRATION ONLY".
5. **Physical Hardware & IoT Automation**:
   - Industrial IoT machine telemetry sensors, PLC integration, or RFID scanner hardware.
   - *Prototype Solution*: Manual UI work order confirmations and simulated machine downtime events.
6. **Cloud Infrastructure & Containerization**:
   - Deployment to AWS, Google Cloud, Azure, Kubernetes, or Docker containers.
   - Public domain routing, SSL certificates, or Cloudflare CDN.
   - *Prototype Solution*: Native Windows local processes with strict loopback binding.
7. **Womenswear & Additional Apparel Categories**:
   - Catalogue expansion into dresses, skirts, accessories, or footwear.
   - *Prototype Solution*: Architectural schema extensible to women's apparel, but seed catalog restricted to 60 menswear items.
8. **Public B2B Wholesale Portal**:
   - Self-service registration and portal login for wholesale distributors.
   - *Prototype Solution*: Wholesale accounts and orders managed directly by authorized workers.
