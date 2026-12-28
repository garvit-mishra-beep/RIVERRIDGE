# API_VALIDATION — Zod Validation Schemas & Field Rules

> **Classification:** CONFIRMED-PROTOTYPE  
> **Canonical Document:** `docs/04-api/API_VALIDATION.md`  
> **Requirement Traceability:** DEC-015, Section 13

---

## 1. Universal Zod Schema Standards

All incoming API requests are validated through typed Zod schemas. If validation fails, the request is intercepted by middleware and returns an immediate `400 Bad Request` with field-level details.

```typescript
import { z } from 'zod';

// 1. Customer Registration Schema
export const RegisterCustomerSchema = z.object({
  email: z.string().trim().email('Invalid email address format'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
  firstName: z.string().trim().min(1, 'First name is required').max(50),
  lastName: z.string().trim().min(1, 'Last name is required').max(50),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Invalid Indian mobile number format').optional(),
});

// 2. Checkout Submission Schema
export const CheckoutSubmitSchema = z.object({
  deliveryAddressId: z.string().uuid('Invalid address ID format'),
  shippingMethod: z.enum(['STANDARD', 'EXPRESS']),
  couponCode: z.string().trim().max(20).optional(),
  paymentMethod: z.enum(['CARD', 'UPI', 'COD']),
  items: z
    .array(
      z.object({
        variantId: z.string().uuid('Invalid variant ID format'),
        quantity: z.number().int().positive('Quantity must be at least 1').max(10, 'Maximum 10 units per SKU'),
      })
    )
    .min(1, 'Bag cannot be empty'),
});

// 3. Stock Transfer Schema
export const StockTransferSchema = z.object({
  variantId: z.string().uuid('Invalid variant ID format'),
  warehouseId: z.string().uuid('Invalid warehouse ID format'),
  sourcePool: z.enum(['WHOLESALE', 'ONLINE', 'SHARED']),
  destinationPool: z.enum(['WHOLESALE', 'ONLINE', 'SHARED']),
  quantity: z.number().int().positive('Transfer quantity must be positive'),
  reason: z.string().trim().min(5, 'Reason must be at least 5 characters').max(255),
}).refine(data => data.sourcePool !== data.destinationPool, {
  message: 'Source and destination pools must be different',
  path: ['destinationPool'],
});
```
