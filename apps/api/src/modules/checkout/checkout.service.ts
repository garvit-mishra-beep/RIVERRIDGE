import { prisma } from '../../lib/prisma';
import { PricingService } from '../pricing/pricing.service';
import { ReservationService } from '../inventory/reservation.service';
import { CheckoutSessionDTO, CheckoutAddressDTO, CartItemDTO, StockReservationDTO } from '@riverridge/shared-types';
import { formatPaise } from '../../lib/format';
import { randomUUID } from 'crypto';

interface ActiveCheckoutSession {
  checkoutId: string;
  customerId: string;
  cartId: string;
  status: 'READY' | 'RESERVED' | 'COMPLETED' | 'EXPIRED';
  expiresAt: string;
  shippingAddress: CheckoutAddressDTO;
  appliedCouponCode?: string;
  items: CartItemDTO[];
  reservations: StockReservationDTO[];
}

export class CheckoutService {
  private pricingService: PricingService;
  private reservationService: ReservationService;
  private static activeSessions = new Map<string, ActiveCheckoutSession>();

  constructor() {
    this.pricingService = new PricingService();
    this.reservationService = new ReservationService();
  }

  /**
   * Initiate checkout session for authenticated customer.
   */
  async initiateCheckout(customerId: string): Promise<CheckoutSessionDTO> {
    const cart = await prisma.cart.findFirst({
      where: { customerId, status: 'ACTIVE' },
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

    if (!cart || cart.items.length === 0) {
      const err = new Error('Shopping bag is empty. Add items to bag before initiating checkout.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_CART_EMPTY';
      throw err;
    }

    const items: CartItemDTO[] = [];
    for (const i of cart.items) {
      const variant = i.variant;
      const product = variant.product;

      const stock = await prisma.stockPosition.aggregate({
        where: {
          variantId: variant.id,
          pool: { in: ['ONLINE', 'SHARED'] },
        },
        _sum: { available: true },
      });

      const available = stock._sum.available ?? 0;
      const lineSubtotal = variant.retailPricePaise * i.quantity;

      items.push({
        id: i.id,
        variantId: variant.id,
        sku: variant.sku,
        productName: product.name,
        productSlug: product.slug,
        color: variant.color,
        size: variant.size,
        unitPricePaise: variant.retailPricePaise,
        unitPriceInr: formatPaise(variant.retailPricePaise),
        quantity: i.quantity,
        itemSubtotalPaise: lineSubtotal,
        itemSubtotalInr: formatPaise(lineSubtotal),
        primaryImage: product.media[0]?.url || '/placeholder-product.jpg',
        inStock: available >= i.quantity,
        availableQuantity: available,
      });
    }

    const pricing = await this.pricingService.calculatePriceBreakdown(items, undefined, customerId);

    const checkoutId = randomUUID();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const dummyAddress: CheckoutAddressDTO = {
      recipientName: '',
      phone: '',
      addressLine1: '',
      city: '',
      state: '',
      postalCode: '',
      country: 'IN',
    };

    const sessionData: ActiveCheckoutSession = {
      checkoutId,
      customerId,
      cartId: cart.id,
      status: 'READY',
      expiresAt,
      shippingAddress: dummyAddress,
      items,
      reservations: [],
    };

    CheckoutService.activeSessions.set(checkoutId, sessionData);

    return {
      checkoutId,
      cartId: cart.id,
      customerId,
      items,
      shippingAddress: dummyAddress,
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
      reservations: [],
      status: 'READY',
      expiresAt,
    };
  }

  /**
   * Retrieve active checkout session with ownership check.
   */
  async getCheckoutSession(customerId: string, checkoutSessionId: string): Promise<CheckoutSessionDTO> {
    const session = CheckoutService.activeSessions.get(checkoutSessionId);
    if (!session || session.customerId !== customerId) {
      const err = new Error('Checkout session not found or does not belong to current customer.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_CHECKOUT_NOT_FOUND';
      throw err;
    }

    const variantIds = session.items.map((i) => i.variantId);
    const liveVariants = variantIds.length > 0
      ? await prisma.productVariant.findMany({
          where: { id: { in: variantIds } },
          include: {
            product: {
              include: {
                media: { orderBy: [{ isPrimary: 'desc' }, { sortOrder: 'asc' }], take: 1 },
              },
            },
          },
        })
      : [];
    const variantMap = new Map(liveVariants.map((v) => [v.id, v]));

    if (session.status === 'READY' || session.status === 'RESERVED') {
      for (const item of session.items) {
        const live = variantMap.get(item.variantId);
        if (!live || live.status !== 'PUBLISHED' || live.product.status !== 'PUBLISHED') {
          const err = new Error(
            `Item '${item.productName}' (${item.sku}) is no longer published or available for purchase.`
          );
          (err as any).statusCode = 409;
          (err as any).code = 'ERR_ITEM_UNAVAILABLE';
          throw err;
        }
        if (session.status === 'RESERVED' && live.retailPricePaise !== item.unitPricePaise) {
          const err = new Error(
            `Catalogue price changed for SKU '${live.sku}' after stock reservation. Please restart checkout to review updated pricing.`
          );
          (err as any).statusCode = 409;
          (err as any).code = 'ERR_PRICE_CHANGED';
          throw err;
        }
        if (session.status === 'READY') {
          item.unitPricePaise = live.retailPricePaise;
          item.unitPriceInr = formatPaise(live.retailPricePaise);
          item.itemSubtotalPaise = live.retailPricePaise * item.quantity;
          item.itemSubtotalInr = formatPaise(item.itemSubtotalPaise);
          item.productName = live.product.name;
          item.primaryImage = live.product.media[0]?.url || item.primaryImage;
        }
      }
      CheckoutService.activeSessions.set(checkoutSessionId, session);
    }

    const pricingItems = session.items.map((item) => {
      const live = variantMap.get(item.variantId);
      return {
        ...item,
        productId: live?.productId,
        categoryId: live?.product.categoryId,
      };
    });

    const pricing = await this.pricingService.calculatePriceBreakdown(
      pricingItems,
      session.appliedCouponCode,
      customerId
    );

    return {
      checkoutId: session.checkoutId,
      cartId: session.cartId,
      customerId: session.customerId,
      items: session.items,
      shippingAddress: session.shippingAddress,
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
      reservations: session.reservations,
      status: session.status,
      expiresAt: session.expiresAt,
    };
  }

  /**
   * Update address and re-evaluate authoritative quote & delivery serviceability.
   */
  async validateAddressAndQuote(
    customerId: string,
    checkoutSessionId: string,
    shippingAddress: CheckoutAddressDTO,
    couponCode?: string
  ): Promise<CheckoutSessionDTO> {
    const session = CheckoutService.activeSessions.get(checkoutSessionId);
    if (!session || session.customerId !== customerId) {
      const err = new Error('Checkout session not found.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_CHECKOUT_NOT_FOUND';
      throw err;
    }

    // Validate Indian PIN Code serviceability (Demonstration policy: All 6-digit numeric codes serviceable)
    const pinRegex = /^\d{6}$/;
    if (!pinRegex.test(shippingAddress.postalCode)) {
      const err = new Error('Invalid Indian postal code. Must be a 6-digit number.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_INVALID_POSTAL_CODE';
      throw err;
    }

    session.shippingAddress = shippingAddress;
    session.appliedCouponCode = couponCode || session.appliedCouponCode;

    return this.getCheckoutSession(customerId, checkoutSessionId);
  }

  /**
   * Atomically reserve stock for checkout session.
   */
  async reserveStock(customerId: string, checkoutSessionId: string): Promise<{ reservationSuccess: boolean; expiresAt: string }> {
    const session = CheckoutService.activeSessions.get(checkoutSessionId);
    if (!session || session.customerId !== customerId) {
      const err = new Error('Checkout session not found.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_CHECKOUT_NOT_FOUND';
      throw err;
    }

    const itemsToReserve = session.items.map((i) => ({
      variantId: i.variantId,
      quantity: i.quantity,
    }));

    const reservations = await this.reservationService.reserveStock(checkoutSessionId, itemsToReserve);

    session.status = 'RESERVED';
    const expiresAt = reservations[0]?.expiresAt.toISOString() || new Date(Date.now() + 15 * 60 * 1000).toISOString();
    session.expiresAt = expiresAt;

    session.reservations = reservations.map((r) => {
      const item = session.items.find((i) => i.variantId === r.variantId);
      return {
        id: r.id,
        reservationNumber: r.reservationNumber,
        variantId: r.variantId,
        sku: item?.sku || '',
        quantity: r.quantity,
        status: 'PENDING',
        expiresAt: r.expiresAt.toISOString(),
        pool: r.pool,
      };
    });

    CheckoutService.activeSessions.set(checkoutSessionId, session);

    return {
      reservationSuccess: true,
      expiresAt,
    };
  }

  /**
   * Release checkout session reservations.
   */
  async releaseCheckout(customerId: string, checkoutSessionId: string): Promise<boolean> {
    const session = CheckoutService.activeSessions.get(checkoutSessionId);
    if (!session || session.customerId !== customerId) {
      return false;
    }

    await this.reservationService.releaseCheckoutReservations(checkoutSessionId, 'CUSTOMER_CANCELLED');
    session.status = 'EXPIRED';
    session.reservations = [];
    CheckoutService.activeSessions.set(checkoutSessionId, session);
    return true;
  }
}
