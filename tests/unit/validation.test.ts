import { describe, it, expect } from 'vitest';
import {
  customerRegisterSchema,
  customerLoginSchema,
  workerLoginSchema,
  addressSchema,
  cartItemAddSchema,
  checkoutSubmitSchema,
  reviewSubmitSchema,
} from '@riverridge/validation';

describe('Validation Schemas (@riverridge/validation)', () => {
  describe('customerRegisterSchema', () => {
    it('validates valid registration payload', () => {
      const payload = {
        email: 'rahul.sharma@example.in',
        password: 'SecurePassword123!',
        firstName: 'Rahul',
        lastName: 'Sharma',
        phone: '9876543210',
      };
      const result = customerRegisterSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it('rejects short passwords', () => {
      const payload = {
        email: 'rahul.sharma@example.in',
        password: 'short',
        firstName: 'Rahul',
        lastName: 'Sharma',
      };
      const result = customerRegisterSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it('rejects invalid Indian phone numbers', () => {
      const payload = {
        email: 'rahul.sharma@example.in',
        password: 'ValidPassword123!',
        firstName: 'Rahul',
        lastName: 'Sharma',
        phone: '1234567890', // Must start with 6-9
      };
      const result = customerRegisterSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it('validates customer and worker login schemas', () => {
      const cusValid = customerLoginSchema.safeParse({
        email: 'rahul@example.in',
        password: 'Password123!',
      });
      expect(cusValid.success).toBe(true);

      const wrkValid = workerLoginSchema.safeParse({
        email: 'meera.patel@riverridge.internal',
        password: 'WorkerPassword123!',
      });
      expect(wrkValid.success).toBe(true);
    });
  });

  describe('addressSchema', () => {
    it('validates accurate Indian shipping address with 6-digit PIN', () => {
      const address = {
        recipientName: 'Rahul Sharma',
        phone: '9876543210',
        addressLine1: 'Flat 402, Riverridge Heights',
        addressLine2: 'MG Road, Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
      };
      const result = addressSchema.safeParse(address);
      expect(result.success).toBe(true);
    });

    it('rejects invalid PIN code format', () => {
      const address = {
        recipientName: 'Rahul Sharma',
        phone: '9876543210',
        addressLine1: 'Flat 402',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '56003', // 5 digits
      };
      const result = addressSchema.safeParse(address);
      expect(result.success).toBe(false);
    });
  });

  describe('cartItemAddSchema', () => {
    it('accepts valid SKU quantity', () => {
      const result = cartItemAddSchema.safeParse({
        variantId: '550e8400-e29b-41d4-a716-446655440000',
        quantity: 2,
      });
      expect(result.success).toBe(true);
    });

    it('rejects negative or zero quantity', () => {
      expect(
        cartItemAddSchema.safeParse({
          variantId: '550e8400-e29b-41d4-a716-446655440000',
          quantity: 0,
        }).success
      ).toBe(false);
    });

    it('rejects quantities above maximum per SKU (10)', () => {
      expect(
        cartItemAddSchema.safeParse({
          variantId: '550e8400-e29b-41d4-a716-446655440000',
          quantity: 11,
        }).success
      ).toBe(false);
    });
  });

  describe('checkoutSubmitSchema', () => {
    it('accepts both prepaid and COD payment methods', () => {
      const base = { addressId: '550e8400-e29b-41d4-a716-446655440000' };
      expect(checkoutSubmitSchema.safeParse({ ...base, paymentMethod: 'CARD' }).success).toBe(true);
      expect(checkoutSubmitSchema.safeParse({ ...base, paymentMethod: 'UPI' }).success).toBe(true);
      expect(checkoutSubmitSchema.safeParse({ ...base, paymentMethod: 'COD' }).success).toBe(true);
    });
  });

  describe('reviewSubmitSchema', () => {
    it('enforces rating range 1 to 5', () => {
      const base = {
        productId: '550e8400-e29b-41d4-a716-446655440000',
        comment: 'Exceptional tailoring and fabric quality.',
      };
      expect(reviewSubmitSchema.safeParse({ ...base, rating: 5 }).success).toBe(true);
      expect(reviewSubmitSchema.safeParse({ ...base, rating: 6 }).success).toBe(false);
      expect(reviewSubmitSchema.safeParse({ ...base, rating: 0 }).success).toBe(false);
    });
  });
});
