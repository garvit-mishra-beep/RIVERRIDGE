import { prisma } from '../../lib/prisma';
import {
  RetailOrderDetailDTO,
  RetailOrderSummaryDTO,
  PaginationMeta,
  OrderTrackingDTO,
  TrackingTimelineEventDTO,
  BuyAgainResponseDTO,
  BuyAgainItemResult,
} from '@riverridge/shared-types';
import { OrderQueryInput, CancelOrderInput } from '@riverridge/validation';
import { formatPaise } from '../../lib/format';
import { CartService } from '../cart/cart.service';

export class OrderService {
  private cartService: CartService;

  constructor() {
    this.cartService = new CartService();
  }

  async listOrders(
    customerId: string,
    query: OrderQueryInput
  ): Promise<{ orders: RetailOrderSummaryDTO[]; pagination: PaginationMeta }> {
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const whereClause: any = { customerId };
    if (query.status && query.status.toUpperCase() !== 'ALL') {
      whereClause.orderStatus = query.status.toUpperCase();
    }

    const [orders, totalItems] = await Promise.all([
      prisma.retailOrder.findMany({
        where: whereClause,
        include: { items: true },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.retailOrder.count({ where: whereClause }),
    ]);

    const totalPages = Math.ceil(totalItems / limit) || 1;

    const formattedOrders: RetailOrderSummaryDTO[] = orders.map((o) => {
      const totalQuantity = o.items.reduce((sum, item) => sum + item.quantity, 0);
      return {
        id: o.id,
        orderNumber: o.orderNumber,
        customerId: o.customerId,
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        totalAmountPaise: o.totalAmountPaise,
        totalAmountInr: formatPaise(o.totalAmountPaise),
        totalQuantity,
        itemCount: o.items.length,
        items: o.items.map((i) => ({
          productName: i.productName,
          color: i.color,
          size: i.size,
          quantity: i.quantity,
          unitPriceInr: formatPaise(i.unitPricePaise),
        })),
        createdAt: o.createdAt.toISOString(),
      };
    });

    return {
      orders: formattedOrders,
      pagination: {
        page,
        limit,
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      },
    };
  }

  async getOrderByNumber(customerId: string, orderNumber: string): Promise<RetailOrderDetailDTO> {
    const order = await prisma.retailOrder.findUnique({
      where: { orderNumber },
      include: {
        items: true,
        payments: true,
        fulfilments: {
          include: {
            shipments: {
              include: {
                trackingEvents: {
                  orderBy: { eventTimestamp: 'asc' },
                },
              },
            },
          },
        },
      },
    });

    if (!order || order.customerId !== customerId) {
      const err = new Error('Order not found or does not belong to the current customer.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ORDER_NOT_FOUND';
      throw err;
    }

    const latestPayment = order.payments[0];
    const latestFulfilment = order.fulfilments[0];

    return {
      id: order.id,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      fulfilmentStatus: latestFulfilment ? latestFulfilment.status : 'UNFULFILLED',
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
      shippingAddress: order.shippingAddressJson as any,
      billingAddress: order.billingAddressJson as any,
      items: order.items.map((i) => ({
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
      payment: latestPayment
        ? {
            id: latestPayment.id,
            orderId: latestPayment.orderId,
            paymentMethod: latestPayment.paymentMethod as any,
            attemptNumber: latestPayment.attemptNumber,
            amountPaise: latestPayment.amountPaise,
            amountInr: formatPaise(latestPayment.amountPaise),
            status: latestPayment.status as any,
            transactionReference: latestPayment.transactionReference,
            failureReason: latestPayment.failureReason,
            initiatedAt: latestPayment.initiatedAt.toISOString(),
            completedAt: latestPayment.completedAt ? latestPayment.completedAt.toISOString() : null,
          }
        : undefined,
      confirmedAt: order.confirmedAt ? order.confirmedAt.toISOString() : null,
      createdAt: order.createdAt.toISOString(),
    };
  }

  async getOrderTracking(customerId: string, orderNumber: string): Promise<OrderTrackingDTO> {
    const order = await prisma.retailOrder.findUnique({
      where: { orderNumber },
      include: {
        fulfilments: {
          include: {
            shipments: {
              include: {
                trackingEvents: {
                  orderBy: { eventTimestamp: 'asc' },
                },
              },
            },
          },
        },
      },
    });

    if (!order || order.customerId !== customerId) {
      const err = new Error('Order not found or does not belong to the current customer.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ORDER_NOT_FOUND';
      throw err;
    }

    const latestFulfilment = order.fulfilments[0];
    const latestShipment = latestFulfilment?.shipments[0];

    const isConfirmed = !!order.confirmedAt;
    const isProcessing = ['PROCESSING', 'SHIPPED', 'DELIVERED'].includes(order.orderStatus);
    const isPacked = ['PACKED', 'DISPATCHED', 'DELIVERED'].includes(latestFulfilment?.status || '');
    const isDispatched = !!latestShipment?.dispatchDate || ['SHIPPED', 'DELIVERED'].includes(order.orderStatus);
    const isDelivered = order.orderStatus === 'DELIVERED' || !!latestShipment?.actualDeliveryDate;

    const timeline: TrackingTimelineEventDTO[] = [
      {
        stage: 'ORDER_PLACED',
        title: 'Order Placed',
        description: 'Customer order placed successfully.',
        timestamp: order.createdAt.toISOString(),
        status: 'COMPLETED',
      },
      {
        stage: 'CONFIRMED',
        title: 'Order Confirmed',
        description: isConfirmed ? 'Order verified and confirmed for atelier scheduling.' : 'Awaiting confirmation.',
        timestamp: order.confirmedAt ? order.confirmedAt.toISOString() : null,
        status: isConfirmed ? 'COMPLETED' : 'PENDING',
      },
      {
        stage: 'PROCESSING',
        title: 'Atelier Processing',
        description: isProcessing ? 'Order routed to fulfillment queue for precision picking.' : 'Pending allocation.',
        timestamp: isProcessing ? order.confirmedAt?.toISOString() || order.createdAt.toISOString() : null,
        status: isProcessing ? (isPacked ? 'COMPLETED' : 'CURRENT') : 'PENDING',
      },
      {
        stage: 'PACKED',
        title: 'Precision Packed',
        description: isPacked ? 'Garments inspected and packaged in protective archival boxes.' : 'Pending packaging.',
        timestamp: isPacked ? latestFulfilment?.updatedAt.toISOString() || null : null,
        status: isPacked ? (isDispatched ? 'COMPLETED' : 'CURRENT') : 'PENDING',
      },
      {
        stage: 'DISPATCHED',
        title: 'Handed to Carrier',
        description: isDispatched
          ? `Dispatched via ${latestShipment?.carrierName || 'Express Logistics'}. Tracking active.`
          : 'Pending carrier dispatch.',
        timestamp: latestShipment?.dispatchDate ? latestShipment.dispatchDate.toISOString() : null,
        status: isDispatched ? (isDelivered ? 'COMPLETED' : 'CURRENT') : 'PENDING',
      },
      {
        stage: 'DELIVERED',
        title: 'Delivered',
        description: isDelivered ? 'Shipment safely delivered to destination.' : 'Estimated in 3–5 business days.',
        timestamp: latestShipment?.actualDeliveryDate ? latestShipment.actualDeliveryDate.toISOString() : null,
        status: isDelivered ? 'COMPLETED' : 'PENDING',
      },
    ];

    return {
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      carrierName: latestShipment?.carrierName,
      trackingNumber: latestShipment?.trackingNumber,
      estimatedDeliveryDate: latestShipment?.estimatedDeliveryDate
        ? latestShipment.estimatedDeliveryDate.toISOString()
        : null,
      actualDeliveryDate: latestShipment?.actualDeliveryDate
        ? latestShipment.actualDeliveryDate.toISOString()
        : null,
      timeline,
    };
  }

  async getOrderDocument(customerId: string, orderNumber: string): Promise<any> {
    const detail = await this.getOrderByNumber(customerId, orderNumber);

    return {
      documentType: 'DEMONSTRATION_ORDER_SUMMARY',
      documentNotice:
        'This document is an illustrative demonstration order summary provided for customer record-keeping. It is not a legally compliant GST Tax Invoice under Indian Tax Regulations.',
      generatedAt: new Date().toISOString(),
      order: detail,
    };
  }

  async buyAgain(customerId: string, orderNumber: string): Promise<BuyAgainResponseDTO> {
    const order = await prisma.retailOrder.findUnique({
      where: { orderNumber },
      include: {
        items: true,
      },
    });

    if (!order || order.customerId !== customerId) {
      const err = new Error('Order not found or does not belong to the current customer.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ORDER_NOT_FOUND';
      throw err;
    }

    const itemsResult: BuyAgainItemResult[] = [];
    let addedCount = 0;
    let targetCartId = '';

    for (const item of order.items) {
      // 1. Look up variant and product in catalog
      const variant = await prisma.productVariant.findUnique({
        where: { id: item.variantId },
        include: {
          product: true,
          stockPositions: {
            where: { pool: { in: ['ONLINE', 'SHARED'] } },
          },
        },
      });

      if (!variant || variant.status !== 'PUBLISHED' || !variant.product || variant.product.status !== 'PUBLISHED') {
        itemsResult.push({
          productId: variant?.productId || '',
          variantId: item.variantId,
          productName: item.productName,
          sku: item.sku,
          requestedQuantity: item.quantity,
          addedQuantity: 0,
          currentPricePaise: variant?.retailPricePaise || item.unitPricePaise,
          currentPriceInr: formatPaise(variant?.retailPricePaise || item.unitPricePaise),
          status: 'UNAVAILABLE',
          message: 'Product or variant is no longer active in the catalogue.',
        });
        continue;
      }

      // 2. Check current available stock in ONLINE/SHARED pools
      const totalAvailable = variant.stockPositions.reduce((sum, sp) => sum + sp.available, 0);

      if (totalAvailable <= 0) {
        itemsResult.push({
          productId: variant.productId,
          variantId: variant.id,
          productName: variant.product.name,
          sku: variant.sku,
          requestedQuantity: item.quantity,
          addedQuantity: 0,
          currentPricePaise: variant.retailPricePaise,
          currentPriceInr: formatPaise(variant.retailPricePaise),
          status: 'OUT_OF_STOCK',
          message: 'Currently out of stock.',
        });
        continue;
      }

      // 3. Add available quantity to cart
      const qtyToAdd = Math.min(item.quantity, totalAvailable);
      const cartSummary = await this.cartService.addItem({
        variantId: variant.id,
        quantity: qtyToAdd,
        customerId,
      });

      targetCartId = cartSummary.id;
      addedCount += qtyToAdd;

      const priceDifference = variant.retailPricePaise !== item.unitPricePaise;
      const message = priceDifference
        ? `Added to bag at current price ₹${(variant.retailPricePaise / 100).toFixed(0)} (historical price was ₹${(item.unitPricePaise / 100).toFixed(0)}).`
        : 'Added to bag.';

      itemsResult.push({
        productId: variant.productId,
        variantId: variant.id,
        productName: variant.product.name,
        sku: variant.sku,
        requestedQuantity: item.quantity,
        addedQuantity: qtyToAdd,
        currentPricePaise: variant.retailPricePaise,
        currentPriceInr: formatPaise(variant.retailPricePaise),
        status: 'ADDED',
        message,
      });
    }

    return {
      orderNumber,
      items: itemsResult,
      totalAddedCount: addedCount,
      cartId: targetCartId,
    };
  }

  async requestCancellation(
    customerId: string,
    orderNumber: string,
    input: CancelOrderInput
  ): Promise<any> {
    const order = await prisma.retailOrder.findUnique({
      where: { orderNumber },
    });

    if (!order || order.customerId !== customerId) {
      const err = new Error('Order not found or does not belong to the current customer.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ORDER_NOT_FOUND';
      throw err;
    }

    // Cancellation eligibility: only CONFIRMED or PROCESSING (pre-dispatch)
    if (!['CONFIRMED', 'PROCESSING'].includes(order.orderStatus)) {
      const err = new Error(
        `Order ${orderNumber} is in status ${order.orderStatus} and cannot be cancelled. Cancellation is only permitted prior to carrier dispatch.`
      );
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_ORDER_NOT_CANCELLABLE';
      throw err;
    }

    // Check if cancellation request already pending
    if (order.notes && order.notes.includes('[CANCELLATION_REQUEST_PENDING]')) {
      const err = new Error(`A cancellation request is already pending review for order ${orderNumber}.`);
      (err as any).statusCode = 409;
      (err as any).code = 'ERR_CANCELLATION_ALREADY_REQUESTED';
      throw err;
    }

    const requestedAt = new Date();
    const cancellationNote = `\n[CANCELLATION_REQUEST_PENDING] Requested at ${requestedAt.toISOString()} | Reason: ${input.reason} | Comments: ${input.comments || 'None'}`;

    // Update order notes and log audit + operational alert without modifying order status or stock
    await prisma.$transaction(async (tx) => {
      await tx.retailOrder.update({
        where: { id: order.id },
        data: {
          notes: (order.notes || '') + cancellationNote,
        },
      });

      await tx.auditLog.create({
        data: {
          actorType: 'CUSTOMER',
          actorId: customerId,
          action: 'ORDER_CANCELLATION_REQUESTED',
          resourceType: 'RetailOrder',
          resourceId: order.id,
          detailsJson: {
            orderNumber: order.orderNumber,
            reason: input.reason,
            comments: input.comments,
            requestedAt: requestedAt.toISOString(),
          },
        },
      });

      await tx.operationalAlert.create({
        data: {
          alertType: 'APPROVAL_REQUIRED',
          severity: 'INFO',
          title: `Cancellation Request: ${order.orderNumber}`,
          message: `Customer requested pre-dispatch cancellation for order ${order.orderNumber}. Reason: ${input.reason}.`,
        },
      });
    });

    return {
      orderNumber: order.orderNumber,
      status: 'PENDING_REVIEW',
      reviewStatus: 'PENDING_REVIEW',
      reason: input.reason,
      comments: input.comments || null,
      requestedAt: requestedAt.toISOString(),
      message:
        'Your cancellation request has been submitted and is pending review by the operations team. Order and inventory remain protected until authorized approval.',
    };
  }
}
