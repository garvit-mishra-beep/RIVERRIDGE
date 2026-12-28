import { prisma } from '../../lib/prisma';
import { PricingService, LineItemForPricing } from '../pricing/pricing.service';
import { CartSummaryDTO, CartItemDTO, CartMergeResultDTO } from '@riverridge/shared-types';
import { formatPaise } from '../../lib/format';

export class CartService {
  private pricingService: PricingService;
  // In-memory persistent map for active cart coupons: cartId -> couponCode
  private static cartCoupons = new Map<string, string>();

  constructor() {
    this.pricingService = new PricingService();
  }

  /**
   * Get or create active cart for customer or guest session.
   */
  async getOrCreateCart(params: { customerId?: string; sessionId?: string }): Promise<string> {
    const { customerId, sessionId } = params;

    if (!customerId && !sessionId) {
      throw new Error('Either customerId or sessionId must be provided to get or create cart.');
    }

    if (customerId) {
      const existing = await prisma.cart.findFirst({
        where: { customerId, status: 'ACTIVE' },
        select: { id: true },
      });
      if (existing) return existing.id;

      const created = await prisma.cart.create({
        data: {
          customerId,
          status: 'ACTIVE',
        },
        select: { id: true },
      });
      return created.id;
    } else {
      const existing = await prisma.cart.findFirst({
        where: { sessionId, status: 'ACTIVE' },
        select: { id: true },
      });
      if (existing) return existing.id;

      const created = await prisma.cart.create({
        data: {
          sessionId,
          status: 'ACTIVE',
        },
        select: { id: true },
      });
      return created.id;
    }
  }

  /**
   * Retrieve cart with items, live availability, and authoritative pricing.
   */
  async getCartSummary(params: { customerId?: string; sessionId?: string }): Promise<CartSummaryDTO> {
    const cartId = await this.getOrCreateCart(params);

    const cart = await prisma.cart.findUnique({
      where: { id: cartId },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: {
                  include: {
                    media: { orderBy: { sortOrder: 'asc' }, take: 1 },
                  },
                },
              },
            },
          },
          orderBy: { addedAt: 'asc' },
        },
      },
    });

    if (!cart) {
      throw new Error('Cart not found.');
    }

    const cartItems: CartItemDTO[] = [];
    const pricingItems: LineItemForPricing[] = [];

    let totalQuantity = 0;

    for (const item of cart.items) {
      const variant = item.variant;
      const product = variant.product;

      // Query online-eligible stock (ONLINE + SHARED pools)
      const stockAggregate = await prisma.stockPosition.aggregate({
        where: {
          variantId: variant.id,
          pool: { in: ['ONLINE', 'SHARED'] },
        },
        _sum: {
          available: true,
        },
      });

      const availableStock = stockAggregate._sum.available ?? 0;
      const isAvailable = variant.status === 'PUBLISHED' && product.status === 'PUBLISHED' && availableStock >= item.quantity;
      const lineSubtotalPaise = variant.retailPricePaise * item.quantity;

      totalQuantity += item.quantity;

      cartItems.push({
        id: item.id,
        variantId: variant.id,
        sku: variant.sku,
        productName: product.name,
        productSlug: product.slug,
        color: variant.color,
        size: variant.size,
        unitPricePaise: variant.retailPricePaise,
        unitPriceInr: formatPaise(variant.retailPricePaise),
        quantity: item.quantity,
        itemSubtotalPaise: lineSubtotalPaise,
        itemSubtotalInr: formatPaise(lineSubtotalPaise),
        primaryImage: product.media[0]?.url || '/placeholder-product.jpg',
        inStock: isAvailable,
        availableQuantity: availableStock,
      });

      if (isAvailable) {
        pricingItems.push({
          variantId: variant.id,
          productId: product.id,
          categoryId: product.categoryId,
          unitPricePaise: variant.retailPricePaise,
          quantity: item.quantity,
          productName: product.name,
          sku: variant.sku,
          color: variant.color,
          size: variant.size,
        });
      }
    }

    // Retrieve active coupon code if applied
    const couponCode = CartService.cartCoupons.get(cartId);

    const pricing = await this.pricingService.calculatePriceBreakdown(
      pricingItems,
      couponCode,
      params.customerId
    );

    return {
      id: cartId,
      customerId: cart.customerId,
      sessionId: cart.sessionId,
      items: cartItems,
      itemCount: cartItems.length,
      totalQuantity,
      pricing: {
        subtotalPaise: pricing.subtotalPaise,
        subtotalInr: pricing.subtotalInr,
        discountPaise: pricing.discountPaise,
        discountInr: pricing.discountInr,
        taxPaise: pricing.taxPaise,
        taxInr: pricing.taxInr,
        shippingChargePaise: pricing.shippingChargePaise,
        shippingChargeInr: pricing.shippingChargeInr,
        totalPayablePaise: pricing.totalPayablePaise,
        totalPayableInr: pricing.totalPayableInr,
        appliedCoupon: pricing.appliedCoupon,
      },
      updatedAt: cart.updatedAt.toISOString(),
    };
  }

  /**
   * Add variant item to cart with stock and quantity validation.
   */
  async addItem(params: { customerId?: string; sessionId?: string; variantId: string; quantity: number }): Promise<CartSummaryDTO> {
    const { variantId, quantity } = params;

    if (quantity < 1 || quantity > 10) {
      throw new Error('Quantity must be between 1 and 10.');
    }

    const cartId = await this.getOrCreateCart(params);

    // Validate variant exists & published
    const variant = await prisma.productVariant.findUnique({
      where: { id: variantId },
      include: { product: true },
    });

    if (!variant || variant.status !== 'PUBLISHED' || variant.product.status !== 'PUBLISHED') {
      const err = new Error('Product variant is inactive or unavailable.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_VARIANT_UNAVAILABLE';
      throw err;
    }

    // Check available stock in ONLINE and SHARED pools
    const stock = await prisma.stockPosition.aggregate({
      where: {
        variantId,
        pool: { in: ['ONLINE', 'SHARED'] },
      },
      _sum: { available: true },
    });

    const totalAvailable = stock._sum.available ?? 0;

    // Check existing item quantity in cart
    const existing = await prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId, variantId } },
    });

    const newQuantity = (existing ? existing.quantity : 0) + quantity;

    if (newQuantity > 10) {
      const err = new Error(`Cannot add ${quantity} units. Maximum allowed quantity per SKU is 10.`);
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_MAX_QUANTITY_EXCEEDED';
      throw err;
    }

    if (newQuantity > totalAvailable) {
      const err = new Error(`Insufficient inventory. Only ${totalAvailable} units available in stock.`);
      (err as any).statusCode = 409;
      (err as any).code = 'ERR_INSUFFICIENT_STOCK';
      throw err;
    }

    if (existing) {
      await prisma.cartItem.update({
        where: { id: existing.id },
        data: { quantity: newQuantity },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId,
          variantId,
          quantity: newQuantity,
        },
      });
    }

    return this.getCartSummary(params);
  }

  /**
   * Update quantity of a cart item.
   */
  async updateItemQuantity(params: { customerId?: string; sessionId?: string; itemId: string; quantity: number }): Promise<CartSummaryDTO> {
    const { itemId, quantity } = params;
    const cartId = await this.getOrCreateCart(params);

    const item = await prisma.cartItem.findUnique({
      where: { id: itemId },
      include: { variant: true },
    });

    if (!item || item.cartId !== cartId) {
      const err = new Error('Cart item not found in current cart.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ITEM_NOT_FOUND';
      throw err;
    }

    if (quantity === 0) {
      await prisma.cartItem.delete({ where: { id: itemId } });
      return this.getCartSummary(params);
    }

    if (quantity < 1 || quantity > 10) {
      throw new Error('Quantity must be between 1 and 10.');
    }

    // Check stock
    const stock = await prisma.stockPosition.aggregate({
      where: {
        variantId: item.variantId,
        pool: { in: ['ONLINE', 'SHARED'] },
      },
      _sum: { available: true },
    });

    const totalAvailable = stock._sum.available ?? 0;
    if (quantity > totalAvailable) {
      const err = new Error(`Insufficient inventory. Only ${totalAvailable} units available.`);
      (err as any).statusCode = 409;
      (err as any).code = 'ERR_INSUFFICIENT_STOCK';
      throw err;
    }

    await prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });

    return this.getCartSummary(params);
  }

  /**
   * Remove item from cart.
   */
  async removeItem(params: { customerId?: string; sessionId?: string; itemId: string }): Promise<CartSummaryDTO> {
    const { itemId } = params;
    const cartId = await this.getOrCreateCart(params);

    const item = await prisma.cartItem.findUnique({
      where: { id: itemId },
    });

    if (!item || item.cartId !== cartId) {
      const err = new Error('Cart item not found in current cart.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ITEM_NOT_FOUND';
      throw err;
    }

    await prisma.cartItem.delete({ where: { id: itemId } });
    return this.getCartSummary(params);
  }

  /**
   * Clear all items in cart.
   */
  async clearCart(params: { customerId?: string; sessionId?: string }): Promise<CartSummaryDTO> {
    const cartId = await this.getOrCreateCart(params);
    await prisma.cartItem.deleteMany({ where: { cartId } });
    CartService.cartCoupons.delete(cartId);
    return this.getCartSummary(params);
  }

  /**
   * Apply coupon to cart.
   */
  async applyCoupon(params: { customerId?: string; sessionId?: string; code: string }): Promise<CartSummaryDTO> {
    const cartId = await this.getOrCreateCart(params);
    const summary = await this.getCartSummary(params);

    // Validate coupon against current subtotal & item scopes
    const validation = await this.pricingService.validateAndCalculateCoupon(
      params.code,
      summary.pricing.subtotalPaise,
      params.customerId,
      prisma,
      summary.items.filter((i) => i.inStock).map((i) => ({
        variantId: i.variantId,
        unitPricePaise: i.unitPricePaise,
        quantity: i.quantity,
      }))
    );

    if (!validation.valid) {
      const err = new Error(validation.error || 'Invalid coupon.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_INVALID_COUPON';
      throw err;
    }

    CartService.cartCoupons.set(cartId, params.code.trim().toUpperCase());
    return this.getCartSummary(params);
  }

  /**
   * Remove coupon from cart.
   */
  async removeCoupon(params: { customerId?: string; sessionId?: string }): Promise<CartSummaryDTO> {
    const cartId = await this.getOrCreateCart(params);
    CartService.cartCoupons.delete(cartId);
    return this.getCartSummary(params);
  }

  /**
   * Idempotent, transactional guest-to-customer cart merge on login.
   */
  async mergeGuestCart(customerId: string, guestSessionId?: string): Promise<CartMergeResultDTO> {
    if (!guestSessionId) {
      const customerCart = await this.getCartSummary({ customerId });
      return {
        cart: customerCart,
        mergedItemCount: 0,
        adjustedItemCount: 0,
        conflicts: [],
      };
    }

    const txResult = await prisma.$transaction(async (tx) => {
      // 1. Find guest cart
      const guestCart = await tx.cart.findFirst({
        where: { sessionId: guestSessionId, status: 'ACTIVE' },
        include: {
          items: {
            include: {
              variant: {
                include: { product: true },
              },
            },
          },
        },
      });

      if (!guestCart || guestCart.items.length === 0) {
        const customerCart = await this.getCartSummary({ customerId });
        return {
          cart: customerCart,
          mergedItemCount: 0,
          adjustedItemCount: 0,
          conflicts: [],
        };
      }

      // 2. Find or create customer cart
      let customerCart = await tx.cart.findFirst({
        where: { customerId, status: 'ACTIVE' },
        select: { id: true },
      });

      if (!customerCart) {
        customerCart = await tx.cart.create({
          data: { customerId, status: 'ACTIVE' },
          select: { id: true },
        });
      }

      const conflicts: CartMergeResultDTO['conflicts'] = [];
      let mergedCount = 0;
      let adjustedCount = 0;

      // 3. Process each guest item
      for (const guestItem of guestCart.items) {
        const variant = guestItem.variant;

        if (variant.status !== 'PUBLISHED' || variant.product.status !== 'PUBLISHED') {
          conflicts.push({
            sku: variant.sku,
            productName: variant.product.name,
            requestedQuantity: guestItem.quantity,
            resolvedQuantity: 0,
            reason: 'Product is no longer available.',
          });
          adjustedCount++;
          continue;
        }

        // Check stock
        const stock = await tx.stockPosition.aggregate({
          where: {
            variantId: variant.id,
            pool: { in: ['ONLINE', 'SHARED'] },
          },
          _sum: { available: true },
        });

        const totalAvailable = stock._sum.available ?? 0;
        if (totalAvailable <= 0) {
          conflicts.push({
            sku: variant.sku,
            productName: variant.product.name,
            requestedQuantity: guestItem.quantity,
            resolvedQuantity: 0,
            reason: 'Item is currently out of stock.',
          });
          adjustedCount++;
          continue;
        }

        // Check if customer already has item
        const existingItem = await tx.cartItem.findUnique({
          where: {
            cartId_variantId: {
              cartId: customerCart.id,
              variantId: variant.id,
            },
          },
        });

        const desiredQuantity = (existingItem ? existingItem.quantity : 0) + guestItem.quantity;
        let finalQuantity = Math.min(10, desiredQuantity);

        if (finalQuantity > totalAvailable) {
          finalQuantity = totalAvailable;
          conflicts.push({
            sku: variant.sku,
            productName: variant.product.name,
            requestedQuantity: desiredQuantity,
            resolvedQuantity: finalQuantity,
            reason: `Limited stock available. Quantity adjusted to ${finalQuantity}.`,
          });
          adjustedCount++;
        } else if (desiredQuantity > 10) {
          conflicts.push({
            sku: variant.sku,
            productName: variant.product.name,
            requestedQuantity: desiredQuantity,
            resolvedQuantity: 10,
            reason: 'Maximum allowed quantity per SKU is 10. Quantity adjusted.',
          });
          adjustedCount++;
        }

        if (existingItem) {
          await tx.cartItem.update({
            where: { id: existingItem.id },
            data: { quantity: finalQuantity },
          });
        } else {
          await tx.cartItem.create({
            data: {
              cartId: customerCart.id,
              variantId: variant.id,
              quantity: finalQuantity,
            },
          });
        }

        mergedCount += guestItem.quantity;
      }

      // 4. Invalidate/retire guest cart
      await tx.cart.update({
        where: { id: guestCart.id },
        data: { status: 'MERGED' },
      });

      // Transfer coupon if guest had one and customer doesn't
      const guestCoupon = CartService.cartCoupons.get(guestCart.id);
      if (guestCoupon && !CartService.cartCoupons.has(customerCart.id)) {
        CartService.cartCoupons.set(customerCart.id, guestCoupon);
      }
      CartService.cartCoupons.delete(guestCart.id);

      return {
        mergedItemCount: mergedCount,
        adjustedItemCount: adjustedCount,
        conflicts,
      };
    });

    // Return updated summary after transaction commits
    const finalSummary = await this.getCartSummary({ customerId });

    return {
      cart: finalSummary,
      ...txResult,
    };
  }
}
