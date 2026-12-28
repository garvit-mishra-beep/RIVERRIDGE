import { prisma } from '../../lib/prisma';
import { ReservationService } from '../inventory/reservation.service';
import { CheckoutService } from '../checkout/checkout.service';
import { InitiatePaymentInput } from '@riverridge/validation';
import { RetailOrderDetailDTO, PaymentAttemptDTO } from '@riverridge/shared-types';
import { formatPaise } from '../../lib/format';
import { randomUUID } from 'crypto';

export class PaymentService {
  private reservationService: ReservationService;
  private checkoutService: CheckoutService;

  constructor() {
    this.reservationService = new ReservationService();
    this.checkoutService = new CheckoutService();
  }

  /**
   * Process simulated payment (Card, UPI, COD) and transactionally confirm order.
   * Handles idempotency, stock commitment transition, and coupon redemption.
   */
  async processPaymentAndConfirmOrder(params: {
    customerId: string;
    checkoutSessionId: string;
    paymentInput: InitiatePaymentInput;
    idempotencyKey?: string;
  }): Promise<{ success: boolean; order?: RetailOrderDetailDTO; paymentAttempt: PaymentAttemptDTO; error?: string }> {
    const { customerId, checkoutSessionId, paymentInput, idempotencyKey } = params;

    // 1. Idempotency Guard: Check if order already confirmed for this idempotency key
    if (idempotencyKey) {
      const existingPayment = await prisma.paymentSimulation.findUnique({
        where: { idempotencyKey },
        include: {
          order: {
            include: {
              items: true,
              payments: true,
            },
          },
        },
      });

      if (existingPayment?.order && existingPayment.status === 'SUCCESS') {
        const orderDto = this.mapOrderToDto(existingPayment.order, existingPayment);
        return {
          success: true,
          order: orderDto,
          paymentAttempt: this.mapPaymentToDto(existingPayment),
        };
      }
    }

    // 2. Retrieve checkout session
    const session = await this.checkoutService.getCheckoutSession(customerId, checkoutSessionId);

    if (!session.shippingAddress || !session.shippingAddress.addressLine1) {
      const err = new Error('Shipping address is required before payment.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_ADDRESS_REQUIRED';
      throw err;
    }

    // 3. Ensure stock is reserved
    const pendingReservations = await prisma.stockReservation.findMany({
      where: {
        checkoutSessionId,
        status: 'PENDING',
      },
    });

    if (pendingReservations.length === 0) {
      await this.checkoutService.reserveStock(customerId, checkoutSessionId);
    }

    // 4. Check for intentional failure scenario in simulation
    const isSuccess = paymentInput.scenario === 'SUCCESS';
    const txnRef = `TXN_${paymentInput.method}_${Date.now()}_${randomUUID().slice(0, 8).toUpperCase()}`;

    if (!isSuccess) {
      const failureReason =
        paymentInput.scenario === 'TIMEOUT'
          ? 'Simulated payment gateway timeout.'
          : 'Simulated card/UPI bank authorization decline.';

      return {
        success: false,
        error: failureReason,
        paymentAttempt: {
          id: randomUUID(),
          orderId: '',
          paymentMethod: paymentInput.method,
          attemptNumber: 1,
          amountPaise: session.pricing.totalPayablePaise,
          amountInr: session.pricing.totalPayableInr,
          status: 'FAILED',
          transactionReference: txnRef,
          failureReason,
          initiatedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
        },
      };
    }

    // 5. Execute transactional order confirmation & stock commitment
    return await prisma.$transaction(async (tx) => {
      // Re-verify live catalogue availability & price integrity atomically inside TX
      const liveVariants = await tx.productVariant.findMany({
        where: { id: { in: session.items.map((i) => i.variantId) } },
        select: {
          id: true,
          sku: true,
          status: true,
          retailPricePaise: true,
          product: { select: { status: true } },
        },
      });
      const liveMap = new Map(liveVariants.map((v) => [v.id, v]));
      for (const item of session.items) {
        const live = liveMap.get(item.variantId);
        if (!live || live.status !== 'PUBLISHED' || live.product.status !== 'PUBLISHED') {
          const err = new Error(
            `Item '${item.productName}' (${item.sku}) became unavailable before order confirmation.`
          );
          (err as any).statusCode = 409;
          (err as any).code = 'ERR_ITEM_UNAVAILABLE';
          throw err;
        }
        if (live.retailPricePaise !== item.unitPricePaise) {
          const err = new Error(
            `Catalogue pricing changed for SKU '${live.sku}' prior to confirmation.`
          );
          (err as any).statusCode = 409;
          (err as any).code = 'ERR_PRICE_CHANGED';
          throw err;
        }
      }

      // Re-verify coupon limit with row lock if coupon was applied
      let couponRedemptionId: string | undefined;
      const appliedCouponCode = session.pricing.appliedCoupon?.code;

      if (appliedCouponCode) {
        const couponRows: Array<{ id: string; usage_count: number; usage_limit: number | null }> = await tx.$queryRaw`
          SELECT id, usage_count, usage_limit
          FROM coupons
          WHERE code = ${appliedCouponCode}
          FOR UPDATE
        `;

        if (couponRows.length > 0) {
          const c = couponRows[0];
          if (c.usage_limit !== null && c.usage_count >= c.usage_limit) {
            const err = new Error(`Coupon '${appliedCouponCode}' usage limit was reached during checkout.`);
            (err as any).statusCode = 409;
            (err as any).code = 'ERR_COUPON_EXHAUSTED';
            throw err;
          }

          // Increment coupon usage
          await tx.$executeRaw`
            UPDATE coupons
            SET usage_count = usage_count + 1,
                updated_at = NOW()
            WHERE id = ${c.id}::uuid
          `;
          couponRedemptionId = c.id;
        }
      }

      // Generate business order number: e.g. RR-202611-9482
      const orderNumber = `RR-${Date.now().toString().slice(-6)}-${Math.floor(1000 + Math.random() * 9000)}`;
      const paymentStatus = paymentInput.method === 'COD' ? 'COD_PENDING' : 'PAID';

      // Create RetailOrder
      const order = await tx.retailOrder.create({
        data: {
          orderNumber,
          customerId,
          orderStatus: 'CONFIRMED',
          paymentStatus: paymentStatus as any,
          subtotalPaise: session.pricing.subtotalPaise,
          discountPaise: session.pricing.discountPaise,
          taxPaise: session.pricing.taxPaise,
          shippingChargePaise: session.pricing.shippingChargePaise,
          totalAmountPaise: session.pricing.totalPayablePaise,
          paymentMethod: paymentInput.method as any,
          shippingAddressJson: session.shippingAddress as any,
          billingAddressJson: session.shippingAddress as any,
          confirmedAt: new Date(),
        },
      });

      // Create OrderItems with allocated discount and tax snapshots
      for (const item of session.items) {
        const unitPricePaise = item.unitPricePaise;
        const totalAmountPaise = unitPricePaise * item.quantity;

        await tx.orderItem.create({
          data: {
            orderId: order.id,
            variantId: item.variantId,
            productName: item.productName,
            sku: item.sku,
            color: item.color,
            size: item.size,
            unitPricePaise,
            quantity: item.quantity,
            discountAllocatedPaise: 0,
            taxAllocatedPaise: 0,
            totalAmountPaise,
          },
        });
      }

      // Record CouponRedemption if coupon applied
      if (couponRedemptionId && session.pricing.discountPaise > 0) {
        await tx.couponRedemption.create({
          data: {
            couponId: couponRedemptionId,
            customerId,
            orderId: order.id,
            discountAmountPaise: session.pricing.discountPaise,
          },
        });
      }

      // Transition stock reservations to committed stock (reserved -= qty, committed += qty)
      await this.reservationService.commitReservationsForOrder(order.id, checkoutSessionId, tx);

      // Record PaymentSimulation
      const paymentRecord = await tx.paymentSimulation.create({
        data: {
          orderId: order.id,
          paymentMethod: paymentInput.method as any,
          attemptNumber: 1,
          amountPaise: session.pricing.totalPayablePaise,
          currency: 'INR',
          status: 'SUCCESS',
          transactionReference: txnRef,
          idempotencyKey,
          completedAt: new Date(),
        },
      });

      // Clear customer's purchased cart items
      await tx.cartItem.deleteMany({
        where: { cartId: session.cartId },
      });

      // Fetch complete created order
      const fullOrder = await tx.retailOrder.findUniqueOrThrow({
        where: { id: order.id },
        include: {
          items: true,
          payments: true,
        },
      });

      const paymentDto = this.mapPaymentToDto(paymentRecord);
      const orderDto = this.mapOrderToDto(fullOrder, paymentRecord);

      return {
        success: true,
        order: orderDto,
        paymentAttempt: paymentDto,
      };
    }, { timeout: 15000 });
  }

  mapPaymentToDto(payment: any): PaymentAttemptDTO {
    return {
      id: payment.id,
      orderId: payment.orderId,
      paymentMethod: payment.paymentMethod,
      attemptNumber: payment.attemptNumber ?? 1,
      amountPaise: payment.amountPaise,
      amountInr: formatPaise(payment.amountPaise),
      status: payment.status,
      transactionReference: payment.transactionReference,
      failureReason: payment.failureReason,
      initiatedAt: payment.initiatedAt.toISOString(),
      completedAt: payment.completedAt ? payment.completedAt.toISOString() : null,
    };
  }

  mapOrderToDto(order: any, paymentRecord?: any): RetailOrderDetailDTO {
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      fulfilmentStatus: 'UNFULFILLED',
      subtotalPaise: order.subtotalPaise,
      subtotalInr: formatPaise(order.subtotalPaise),
      discountPaise: order.discountPaise,
      discountInr: formatPaise(order.discountPaise),
      taxPaise: order.taxPaise,
      taxInr: formatPaise(order.taxPaise),
      shippingChargePaise: order.shippingChargePaise,
      shippingChargeInr: formatPaise(order.shippingChargePaise),
      totalAmountPaise: order.totalAmountPaise,
      totalAmountInr: formatPaise(order.totalAmountPaise),
      shippingAddress: order.shippingAddressJson,
      billingAddress: order.billingAddressJson,
      items: (order.items || []).map((i: any) => ({
        id: i.id,
        variantId: i.variantId,
        sku: i.sku,
        productName: i.productName,
        color: i.color,
        size: i.size,
        unitPricePaise: i.unitPricePaise,
        unitPriceInr: formatPaise(i.unitPricePaise),
        quantity: i.quantity,
        totalAmountPaise: i.totalAmountPaise,
        totalAmountInr: formatPaise(i.totalAmountPaise),
      })),
      payment: paymentRecord ? this.mapPaymentToDto(paymentRecord) : undefined,
      confirmedAt: order.confirmedAt ? order.confirmedAt.toISOString() : null,
      createdAt: order.createdAt.toISOString(),
    };
  }
}
