import { prisma } from '../../lib/prisma';
import { PriceBreakdownDTO, AppliedCouponDTO } from '@riverridge/shared-types';
import { formatPaise } from '../../lib/format';

export interface LineItemForPricing {
  variantId: string;
  productId?: string;
  categoryId?: string;
  unitPricePaise: number;
  quantity: number;
  productName?: string;
  sku?: string;
  color?: string;
  size?: string;
}

export interface CouponValidationResult {
  valid: boolean;
  coupon?: any;
  error?: string;
  discountPaise: number;
}

export class PricingService {
  /**
   * Authoritative validation and discount calculation for coupon codes.
   * Money stored in integer minor units (paise). Zero floating-point arithmetic.
   */
  async validateAndCalculateCoupon(
    code: string,
    subtotalPaise: number,
    customerId?: string,
    tx: any = prisma,
    items?: LineItemForPricing[]
  ): Promise<CouponValidationResult> {
    const cleanCode = code.trim().toUpperCase();

    const coupon = await tx.coupon.findUnique({
      where: { code: cleanCode },
    });

    if (!coupon) {
      return { valid: false, error: `Coupon code '${cleanCode}' is invalid or does not exist.`, discountPaise: 0 };
    }

    if (!coupon.isActive) {
      return { valid: false, error: `Coupon code '${cleanCode}' is no longer active.`, discountPaise: 0 };
    }

    const now = new Date();
    if (coupon.startsAt && now < coupon.startsAt) {
      return { valid: false, error: `Coupon code '${cleanCode}' is not yet valid.`, discountPaise: 0 };
    }

    if (coupon.expiresAt && now > coupon.expiresAt) {
      return { valid: false, error: `Coupon code '${cleanCode}' has expired.`, discountPaise: 0 };
    }

    if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
      return { valid: false, error: `Coupon code '${cleanCode}' redemption limit has been reached.`, discountPaise: 0 };
    }

    if (subtotalPaise < coupon.minOrderValuePaise) {
      return {
        valid: false,
        error: `Coupon code '${cleanCode}' requires a minimum order value of ${formatPaise(coupon.minOrderValuePaise)}.`,
        discountPaise: 0,
      };
    }

    if (customerId && coupon.perCustomerLimit) {
      const redemptionsCount = await tx.couponRedemption.count({
        where: {
          couponId: coupon.id,
          customerId,
        },
      });

      if (redemptionsCount >= coupon.perCustomerLimit) {
        return {
          valid: false,
          error: `You have already redeemed coupon '${cleanCode}' the maximum allowed number of times (${coupon.perCustomerLimit}).`,
          discountPaise: 0,
        };
      }
    }

    // Resolve product/category eligibility scope if configured on the coupon
    const applicableProductIds = Array.isArray(coupon.applicableProductIds)
      ? (coupon.applicableProductIds as string[]).filter(Boolean)
      : [];
    const applicableCategoryIds = Array.isArray(coupon.applicableCategoryIds)
      ? (coupon.applicableCategoryIds as string[]).filter(Boolean)
      : [];

    let discountBasePaise = subtotalPaise;
    if ((applicableProductIds.length > 0 || applicableCategoryIds.length > 0) && items && items.length > 0) {
      const missingVariantIds = items
        .filter((i) => !i.productId || !i.categoryId)
        .map((i) => i.variantId);
      const variantMeta = new Map<string, { productId: string; categoryId: string }>();
      if (missingVariantIds.length > 0) {
        const rows = await tx.productVariant.findMany({
          where: { id: { in: missingVariantIds } },
          select: { id: true, productId: true, product: { select: { categoryId: true } } },
        });
        for (const r of rows) {
          variantMeta.set(r.id, { productId: r.productId, categoryId: r.product.categoryId });
        }
      }

      discountBasePaise = 0;
      for (const item of items) {
        const meta = variantMeta.get(item.variantId);
        const pId = item.productId || meta?.productId;
        const cId = item.categoryId || meta?.categoryId;
        const matchesProduct = applicableProductIds.length > 0 && pId ? applicableProductIds.includes(pId) : false;
        const matchesCategory = applicableCategoryIds.length > 0 && cId ? applicableCategoryIds.includes(cId) : false;
        if (matchesProduct || matchesCategory) {
          discountBasePaise += item.unitPricePaise * item.quantity;
        }
      }

      if (discountBasePaise <= 0) {
        return {
          valid: false,
          error: `Coupon code '${cleanCode}' does not apply to the items in your bag.`,
          discountPaise: 0,
        };
      }
    }

    let discountPaise = 0;
    if (coupon.discountType === 'PERCENTAGE') {
      discountPaise = Math.floor((discountBasePaise * coupon.discountValue) / 100);
      if (coupon.maxDiscountPaise && discountPaise > coupon.maxDiscountPaise) {
        discountPaise = coupon.maxDiscountPaise;
      }
    } else if (coupon.discountType === 'FIXED_AMOUNT') {
      discountPaise = Math.min(coupon.discountValue, discountBasePaise);
      if (coupon.maxDiscountPaise && discountPaise > coupon.maxDiscountPaise) {
        discountPaise = coupon.maxDiscountPaise;
      }
    }

    // Guard against negative total
    discountPaise = Math.min(discountPaise, subtotalPaise);

    return {
      valid: true,
      coupon,
      discountPaise,
    };
  }

  /**
   * Authoritative breakdown calculation: Subtotal, Discount, Tax, Shipping, Total.
   * Proportional integer allocation across line items with exact remainder resolution.
   */
  async calculatePriceBreakdown(
    items: LineItemForPricing[],
    couponCode?: string,
    customerId?: string,
    tx: any = prisma
  ): Promise<PriceBreakdownDTO & { lineItemBreakdowns: Array<LineItemForPricing & { subtotalPaise: number; discountAllocatedPaise: number; taxAllocatedPaise: number; totalAmountPaise: number }> }> {
    if (items.length === 0) {
      return {
        subtotalPaise: 0,
        subtotalInr: formatPaise(0),
        discountPaise: 0,
        discountInr: formatPaise(0),
        taxPaise: 0,
        taxInr: formatPaise(0),
        shippingChargePaise: 0,
        shippingChargeInr: formatPaise(0),
        totalPayablePaise: 0,
        totalPayableInr: formatPaise(0),
        appliedCoupon: undefined,
        lineItemBreakdowns: [],
      };
    }

    // 1. Calculate line item subtotals
    let subtotalPaise = 0;
    const itemSubtotals = items.map((item) => {
      const lineSubtotal = item.unitPricePaise * item.quantity;
      subtotalPaise += lineSubtotal;
      return lineSubtotal;
    });

    // 2. Validate and apply coupon if provided
    let discountPaise = 0;
    let appliedCoupon: AppliedCouponDTO | undefined = undefined;

    if (couponCode) {
      const couponResult = await this.validateAndCalculateCoupon(couponCode, subtotalPaise, customerId, tx, items);
      if (couponResult.valid && couponResult.coupon) {
        discountPaise = couponResult.discountPaise;
        appliedCoupon = {
          id: couponResult.coupon.id,
          code: couponResult.coupon.code,
          discountType: couponResult.coupon.discountType as 'PERCENTAGE' | 'FIXED_AMOUNT',
          discountValue: couponResult.coupon.discountValue,
          discountAmountPaise: discountPaise,
          discountAmountInr: formatPaise(discountPaise),
        };
      }
    }

    // 3. Proportional discount allocation per line item
    const discountAllocations: number[] = new Array(items.length).fill(0);
    if (discountPaise > 0 && subtotalPaise > 0) {
      let allocatedTotal = 0;
      let maxIdx = 0;
      let maxSubtotal = 0;

      for (let i = 0; i < items.length; i++) {
        if (itemSubtotals[i] > maxSubtotal) {
          maxSubtotal = itemSubtotals[i];
          maxIdx = i;
        }
        const itemDiscount = Math.floor((itemSubtotals[i] * discountPaise) / subtotalPaise);
        discountAllocations[i] = itemDiscount;
        allocatedTotal += itemDiscount;
      }

      // Allocate remainder cents/paise to the highest value line item
      const remainder = discountPaise - allocatedTotal;
      if (remainder > 0) {
        discountAllocations[maxIdx] += remainder;
      }
    }

    // 4. Net taxable subtotal & Tax calculation (12% GST demonstration policy)
    const netTaxablePaise = Math.max(0, subtotalPaise - discountPaise);
    const taxPaise = Math.round(netTaxablePaise * 0.12);

    // Proportional tax allocation per line item
    const taxAllocations: number[] = new Array(items.length).fill(0);
    if (taxPaise > 0 && netTaxablePaise > 0) {
      let allocatedTax = 0;
      let maxTaxableIdx = 0;
      let maxTaxable = 0;

      for (let i = 0; i < items.length; i++) {
        const itemTaxable = itemSubtotals[i] - discountAllocations[i];
        if (itemTaxable > maxTaxable) {
          maxTaxable = itemTaxable;
          maxTaxableIdx = i;
        }
        const itemTax = Math.floor((itemTaxable * taxPaise) / netTaxablePaise);
        taxAllocations[i] = itemTax;
        allocatedTax += itemTax;
      }

      const remainderTax = taxPaise - allocatedTax;
      if (remainderTax > 0) {
        taxAllocations[maxTaxableIdx] += remainderTax;
      }
    }

    // 5. Shipping calculation: ₹150 for orders < ₹2,000 net value, free >= ₹2,000
    const FREE_SHIPPING_THRESHOLD_PAISE = 200000; // ₹2,000.00
    const STANDARD_SHIPPING_FEE_PAISE = 15000; // ₹150.00

    let shippingChargePaise = 0;
    if (netTaxablePaise < FREE_SHIPPING_THRESHOLD_PAISE) {
      shippingChargePaise = STANDARD_SHIPPING_FEE_PAISE;
    }

    // 6. Total Amount Payable
    const totalPayablePaise = Math.max(0, netTaxablePaise + taxPaise + shippingChargePaise);

    // 7. Compose line item breakdown
    const lineItemBreakdowns = items.map((item, i) => {
      const lineSubtotal = itemSubtotals[i];
      const lineDiscount = discountAllocations[i];
      const lineTax = taxAllocations[i];
      const lineTotal = lineSubtotal - lineDiscount + lineTax;
      return {
        ...item,
        subtotalPaise: lineSubtotal,
        discountAllocatedPaise: lineDiscount,
        taxAllocatedPaise: lineTax,
        totalAmountPaise: lineTotal,
      };
    });

    return {
      subtotalPaise,
      subtotalInr: formatPaise(subtotalPaise),
      discountPaise,
      discountInr: formatPaise(discountPaise),
      taxPaise,
      taxInr: formatPaise(taxPaise),
      shippingChargePaise,
      shippingChargeInr: formatPaise(shippingChargePaise),
      totalPayablePaise,
      totalPayableInr: formatPaise(totalPayablePaise),
      appliedCoupon,
      lineItemBreakdowns,
    };
  }
}
