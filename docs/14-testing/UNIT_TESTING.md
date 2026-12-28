# UNIT_TESTING — Vitest Domain Unit Test Specifications

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/14-testing/UNIT_TESTING.md`  
> **Requirement Traceability:** Section 18

---

## 1. Core Unit Test Suites

- **Price Math (`currency.test.ts`)**: Verifies integer minor units (paise) rounding, coupon discount caps, and inclusive GST demo breakdowns.
- **BOM Calculations (`bom-resolver.test.ts`)**: Verifies additive fabric wastage (5.0%), thread yield, and component cycle detection.
- **Zod Validation (`validation.test.ts`)**: Tests 100% of input schemas for positive, negative, and boundary condition inputs.
