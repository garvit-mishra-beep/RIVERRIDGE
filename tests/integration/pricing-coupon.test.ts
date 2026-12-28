import { describe, it, expect, afterAll } from 'vitest';
import { PricingService } from '../../apps/api/src/modules/pricing/pricing.service';
import { prisma } from '../../apps/api/src/lib/prisma';
import { closeDbPool } from '../../apps/api/src/lib/db';

describe('Phase 06 — Pricing & Coupon Calculation Engine Test Suite', () => {
  const pricingService = new PricingService();

  afterAll(async () => {
    await prisma.$disconnect();
    await closeDbPool();
  });

  describe('Financial Minor Unit Arithmetic (Paise)', () => {
    it('calculates line item totals and subtotals with exact integer math without floating point inaccuracies', async () => {
      const items = [
        { variantId: '00000000-0000-0000-0000-000000000001', unitPricePaise: 149900, quantity: 2 }, // ₹1,499.00 * 2 = 299800
        { variantId: '00000000-0000-0000-0000-000000000002', unitPricePaise: 349900, quantity: 1 }, // ₹3,499.00 * 1 = 349900
      ];

      const breakdown = await pricingService.calculatePriceBreakdown(items);

      expect(breakdown.subtotalPaise).toBe(649700); // ₹6,497.00
      expect(breakdown.subtotalInr).toBe('₹6,497.00');
      expect(Number.isInteger(breakdown.subtotalPaise)).toBe(true);
      expect(Number.isInteger(breakdown.taxPaise)).toBe(true);
      expect(Number.isInteger(breakdown.shippingChargePaise)).toBe(true);
      expect(Number.isInteger(breakdown.totalPayablePaise)).toBe(true);
    });

    it('enforces complimentary shipping for orders with net taxable subtotal >= ₹2,000 (200000 paise)', async () => {
      const items = [
        { variantId: '00000000-0000-0000-0000-000000000001', unitPricePaise: 250000, quantity: 1 }, // ₹2,500.00
      ];

      const breakdown = await pricingService.calculatePriceBreakdown(items);

      expect(breakdown.shippingChargePaise).toBe(0);
      expect(breakdown.shippingChargeInr).toBe('₹0.00');
    });

    it('charges ₹150 (15000 paise) shipping fee for orders with net taxable subtotal < ₹2,000 (200000 paise)', async () => {
      const items = [
        { variantId: '00000000-0000-0000-0000-000000000001', unitPricePaise: 149900, quantity: 1 }, // ₹1,499.00 (< ₹2,000)
      ];

      const breakdown = await pricingService.calculatePriceBreakdown(items);

      expect(breakdown.shippingChargePaise).toBe(15000);
      expect(breakdown.shippingChargeInr).toBe('₹150.00');
      // Subtotal 149900 + 12% GST (17988) + Shipping 15000 = 182888
      expect(breakdown.totalPayablePaise).toBe(149900 + 17988 + 15000);
    });

    it('proportionally allocates discounts across line items with zero remainder loss', async () => {
      const items = [
        { variantId: '00000000-0000-0000-0000-000000000001', unitPricePaise: 100000, quantity: 1 }, // ₹1,000
        { variantId: '00000000-0000-0000-0000-000000000002', unitPricePaise: 200000, quantity: 1 }, // ₹2,000
        { variantId: '00000000-0000-0000-0000-000000000003', unitPricePaise: 300000, quantity: 1 }, // ₹3,000
      ];

      // Using active seeded coupon RIVERRIDGE10 (20% discount on order >= ₹2,999)
      const breakdown = await pricingService.calculatePriceBreakdown(items, 'RIVERRIDGE10');

      expect(breakdown.subtotalPaise).toBe(600000);
      expect(breakdown.discountPaise).toBe(120000); // 20% of 600000 = 120000

      // Sum of line item discount allocations must exactly equal total discount
      const allocatedSum = breakdown.lineItemBreakdowns.reduce(
        (sum, item) => sum + item.discountAllocatedPaise,
        0
      );
      expect(allocatedSum).toBe(breakdown.discountPaise);
    });
  });

  describe('Coupon Validation & Edge Cases', () => {
    it('validates active seeded percentage coupon (RIVERRIDGE10)', async () => {
      const res = await pricingService.validateAndCalculateCoupon('RIVERRIDGE10', 400000); // ₹4,000 subtotal
      expect(res.valid).toBe(true);
      expect(res.coupon.discountType).toBe('PERCENTAGE');
      expect(res.discountPaise).toBe(80000); // 20% of 400000
    });

    it('rejects coupon if order subtotal is below minimum order value', async () => {
      // RIVERRIDGE10 requires min order value ₹2,999 (299900 paise)
      const res = await pricingService.validateAndCalculateCoupon('RIVERRIDGE10', 150000); // ₹1,500 subtotal
      expect(res.valid).toBe(false);
      expect(res.error).toContain('minimum order value');
      expect(res.discountPaise).toBe(0);
    });

    it('rejects non-existent coupon codes', async () => {
      const res = await pricingService.validateAndCalculateCoupon('UNKNOWN_COUPON_CODE', 500000);
      expect(res.valid).toBe(false);
      expect(res.error).toContain('invalid or does not exist');
      expect(res.discountPaise).toBe(0);
    });

    it('respects per-customer redemption limit if customer has already used coupon', async () => {
      // Create a temporary test coupon with perCustomerLimit = 1
      const coupon = await prisma.coupon.create({
        data: {
          code: `TEST_LIMIT_${Date.now()}`,
          discountType: 'PERCENTAGE',
          discountValue: 15,
          minOrderValuePaise: 100000,
          perCustomerLimit: 1,
          usageLimit: 10,
          isActive: true,
        },
      });

      // Find any customer
      const customer = await prisma.customer.findFirst();
      if (!customer) throw new Error('No customer found for test.');

      // Check initially valid
      const initial = await pricingService.validateAndCalculateCoupon(coupon.code, 200000, customer.id);
      expect(initial.valid).toBe(true);

      // Create dummy order and redemption
      const order = await prisma.retailOrder.create({
        data: {
          orderNumber: `DUMMY-${Date.now()}`,
          customerId: customer.id,
          orderStatus: 'CONFIRMED',
          paymentStatus: 'PAID',
          paymentMethod: 'UPI',
          subtotalPaise: 200000,
          totalAmountPaise: 200000,
          shippingAddressJson: {},
          billingAddressJson: {},
        },
      });

      await prisma.couponRedemption.create({
        data: {
          couponId: coupon.id,
          customerId: customer.id,
          orderId: order.id,
          discountAmountPaise: 30000,
        },
      });

      // Re-check should fail due to perCustomerLimit reached
      const secondCheck = await pricingService.validateAndCalculateCoupon(coupon.code, 200000, customer.id);
      expect(secondCheck.valid).toBe(false);
      expect(secondCheck.error).toContain('already redeemed coupon');

      // Cleanup test coupon & dummy order
      await prisma.couponRedemption.deleteMany({ where: { couponId: coupon.id } });
      await prisma.retailOrder.delete({ where: { id: order.id } });
      await prisma.coupon.delete({ where: { id: coupon.id } });
    });
  });
});
