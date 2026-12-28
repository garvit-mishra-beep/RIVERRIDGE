import { prisma } from '../../../lib/prisma';
import {
  ReturnEligibilityDTO,
  ReturnEligibilityItemDTO,
  ReturnRequestDTO,
  ReturnItemDTO,
} from '@riverridge/shared-types';
import { CreateReturnRequestInput, CreateExchangeRequestInput } from '@riverridge/validation';
import { formatPaise } from '../../../lib/format';

const RETURN_WINDOW_DAYS = 7;

export class CustomerReturnsService {
  async getReturnEligibility(customerId: string, orderNumber: string): Promise<ReturnEligibilityDTO> {
    const order = await prisma.retailOrder.findUnique({
      where: { orderNumber },
      include: {
        items: {
          include: {
            variant: {
              include: {
                product: {
                  include: {
                    variants: {
                      where: { status: 'PUBLISHED' },
                      include: {
                        stockPositions: { where: { pool: { in: ['ONLINE', 'SHARED'] } } },
                      },
                    },
                  },
                },
              },
            },
            returnItems: {
              include: {
                returnRequest: true,
              },
            },
          },
        },
        fulfilments: {
          include: {
            shipments: true,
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

    const latestShipment = order.fulfilments[0]?.shipments[0];
    const actualDeliveryDate = latestShipment?.actualDeliveryDate || null;

    // Check delivered status
    const isDelivered = order.orderStatus === 'DELIVERED' || !!actualDeliveryDate;

    // Calculate delivery timestamp and window
    let isWithinReturnWindow = false;
    if (isDelivered) {
      const deliveryTime = actualDeliveryDate
        ? new Date(actualDeliveryDate).getTime()
        : new Date(order.createdAt).getTime();
      const elapsedDays = (Date.now() - deliveryTime) / 86400000;
      isWithinReturnWindow = elapsedDays <= RETURN_WINDOW_DAYS;
    }

    const items: ReturnEligibilityItemDTO[] = order.items.map((item) => {
      // Sum pending/approved return items
      const pendingReturnQuantity = item.returnItems
        .filter((ri) =>
          ['REQUESTED', 'APPROVED', 'RECEIVED', 'INSPECTED'].includes(ri.returnRequest.status)
        )
        .reduce((sum, ri) => sum + ri.quantity, 0);

      const eligibleQuantity = Math.max(
        0,
        item.quantity - item.cancelledQuantity - item.returnedQuantity - pendingReturnQuantity
      );

      let ineligibilityReason: string | undefined;
      if (!isDelivered) {
        ineligibilityReason = 'Order has not been delivered yet. Returns are only eligible post-delivery.';
      } else if (!isWithinReturnWindow) {
        ineligibilityReason = `Return window expired. Returns must be requested within ${RETURN_WINDOW_DAYS} days of delivery.`;
      } else if (eligibleQuantity <= 0) {
        ineligibilityReason = 'No remaining units eligible for return (units already returned, cancelled, or pending review).';
      }

      const product = item.variant?.product;
      const availableSizes = product?.variants?.map((v) => {
        const netStock = v.stockPositions.reduce(
          (sum, sp) => sum + Math.max(0, sp.available),
          0
        );
        return {
          variantId: v.id,
          sku: v.sku,
          size: v.size,
          isAvailable: netStock > 0,
        };
      }) || [];

      return {
        orderItemId: item.id,
        productName: item.productName,
        sku: item.sku,
        size: item.size,
        color: item.color,
        unitPriceInr: formatPaise(item.unitPricePaise),
        purchasedQuantity: item.quantity,
        cancelledQuantity: item.cancelledQuantity,
        returnedQuantity: item.returnedQuantity,
        pendingReturnQuantity,
        eligibleQuantity,
        isEligible: isDelivered && isWithinReturnWindow && eligibleQuantity > 0,
        ineligibilityReason,
        productId: product?.id,
        productSlug: product?.slug,
        availableSizes,
      };
    });

    const isEligibleForReturn = items.some((i) => i.isEligible);

    return {
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      actualDeliveryDate: actualDeliveryDate ? actualDeliveryDate.toISOString() : null,
      returnWindowDays: RETURN_WINDOW_DAYS,
      isWithinReturnWindow,
      isEligibleForReturn,
      items,
    };
  }

  async createReturnRequest(
    customerId: string,
    orderNumber: string,
    input: CreateReturnRequestInput
  ): Promise<ReturnRequestDTO> {
    const order = await prisma.retailOrder.findUnique({
      where: { orderNumber },
      include: { customer: true },
    });

    if (!order || order.customerId !== customerId) {
      const err = new Error(`Order ${orderNumber} not found.`);
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ORDER_NOT_FOUND';
      throw err;
    }

    const created = await prisma.$transaction(async (tx) => {
      // Serialize concurrent return requests on the same order using row lock
      await tx.$executeRaw`SELECT id FROM retail_orders WHERE id = ${order.id} FOR UPDATE`;

      const shipments = await tx.shipment.findMany({
        where: { fulfilmentOrder: { retailOrderId: order.id } },
      });
      const deliveredShipment = shipments.find((s) => s.status === 'DELIVERED' || s.actualDeliveryDate !== null);
      const actualDeliveryDate = deliveredShipment?.actualDeliveryDate || null;
      const isDelivered = order.orderStatus === 'DELIVERED' || !!actualDeliveryDate;
      let isWithinReturnWindow = false;
      if (isDelivered) {
        const deliveryTime = actualDeliveryDate
          ? new Date(actualDeliveryDate).getTime()
          : new Date(order.createdAt).getTime();
        const elapsedDays = (Date.now() - deliveryTime) / 86400000;
        isWithinReturnWindow = elapsedDays <= RETURN_WINDOW_DAYS;
      }

      if (!isDelivered || !isWithinReturnWindow) {
        const err = new Error('This order is not currently eligible for returns.');
        (err as any).statusCode = 400;
        (err as any).code = 'ERR_RETURN_INELIGIBLE';
        throw err;
      }

      const orderItems = await tx.orderItem.findMany({
        where: { orderId: order.id },
      });

      const existingReturnItems = await tx.returnItem.findMany({
        where: {
          orderItemId: { in: orderItems.map((oi) => oi.id) },
          returnRequest: { status: { not: 'REJECTED' } },
        },
      });

      for (const reqItem of input.items) {
        const orderItem = orderItems.find((oi) => oi.id === reqItem.orderItemId);
        if (!orderItem) {
          const err = new Error(`Order item ${reqItem.orderItemId} is not part of this order.`);
          (err as any).statusCode = 400;
          (err as any).code = 'ERR_INVALID_ORDER_ITEM';
          throw err;
        }

        const pendingOrReturned = existingReturnItems
          .filter((ri) => ri.orderItemId === orderItem.id)
          .reduce((sum, ri) => sum + ri.quantity, 0);

        const eligibleQuantity = Math.max(
          0,
          orderItem.quantity - orderItem.cancelledQuantity - orderItem.returnedQuantity - pendingOrReturned
        );

        if (reqItem.quantity > eligibleQuantity) {
          const err = new Error(
            `Requested return quantity (${reqItem.quantity}) exceeds remaining eligible quantity (${eligibleQuantity}) for ${orderItem.productName} (${orderItem.sku}).`
          );
          (err as any).statusCode = 400;
          (err as any).code = 'ERR_QUANTITY_EXCEEDED';
          throw err;
        }
      }

      const returnCount = await tx.returnRequest.count();
      let returnNumber = `RET-${String(returnCount + 1).padStart(5, '0')}`;
      let collision = await tx.returnRequest.findUnique({ where: { returnNumber } });
      let counter = returnCount + 1;
      while (collision) {
        counter++;
        returnNumber = `RET-${String(counter).padStart(5, '0')}`;
        collision = await tx.returnRequest.findUnique({ where: { returnNumber } });
      }

      const retReq = await tx.returnRequest.create({
        data: {
          returnNumber,
          retailOrderId: order.id,
          customerId,
          status: 'REQUESTED',
          returnType: 'RETURN_FOR_REFUND',
          reason: input.reason,
          requestedAt: new Date(),
        },
      });

      for (const item of input.items) {
        await tx.returnItem.create({
          data: {
            returnRequestId: retReq.id,
            orderItemId: item.orderItemId,
            quantity: item.quantity,
            reason: item.reason || input.reason,
            conditionReported: item.conditionReported || 'UNWORN_WITH_TAGS',
          },
        });
      }

      await tx.auditLog.create({
        data: {
          actorType: 'CUSTOMER',
          actorId: customerId,
          action: 'RETURN_REQUEST_CREATED',
          resourceType: 'ReturnRequest',
          resourceId: retReq.id,
          detailsJson: {
            returnNumber,
            orderNumber,
            itemCount: input.items.length,
            reason: input.reason,
          },
        },
      });

      await tx.operationalAlert.create({
        data: {
          alertType: 'APPROVAL_REQUIRED',
          severity: 'INFO',
          title: `Return Request: ${returnNumber}`,
          message: `Customer created return request ${returnNumber} for order ${orderNumber}. Reason: ${input.reason}.`,
        },
      });

      return retReq;
    });

    return this.getReturnByNumber(customerId, created.returnNumber);
  }

  async createExchangeRequest(
    customerId: string,
    orderNumber: string,
    input: CreateExchangeRequestInput
  ): Promise<ReturnRequestDTO> {
    const order = await prisma.retailOrder.findUnique({
      where: { orderNumber },
      include: { customer: true },
    });

    if (!order || order.customerId !== customerId) {
      const err = new Error(`Order ${orderNumber} not found.`);
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_ORDER_NOT_FOUND';
      throw err;
    }

    const originalOrderItem = await prisma.orderItem.findUnique({
      where: { id: input.orderItemId },
      include: { variant: true },
    });

    if (!originalOrderItem || originalOrderItem.orderId !== order.id) {
      const err = new Error(`Order item ${input.orderItemId} is not part of this order.`);
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_INVALID_ORDER_ITEM';
      throw err;
    }

    const replacementVariant = await prisma.productVariant.findUnique({
      where: { id: input.replacementVariantId },
      include: {
        product: true,
        stockPositions: { where: { pool: { in: ['ONLINE', 'SHARED'] } } },
      },
    });

    if (!replacementVariant || replacementVariant.status !== 'PUBLISHED') {
      const err = new Error('The requested replacement size/variant is inactive or does not exist.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_REPLACEMENT_VARIANT_INVALID';
      throw err;
    }

    if (replacementVariant.productId !== originalOrderItem.variant.productId) {
      const err = new Error('Exchanges are only permitted for sizes within the same product.');
      (err as any).statusCode = 400;
      (err as any).code = 'ERR_CROSS_PRODUCT_EXCHANGE_DISALLOWED';
      throw err;
    }

    const created = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT id FROM retail_orders WHERE id = ${order.id} FOR UPDATE`;

      const shipments = await tx.shipment.findMany({
        where: { fulfilmentOrder: { retailOrderId: order.id } },
      });
      const deliveredShipment = shipments.find((s) => s.status === 'DELIVERED' || s.actualDeliveryDate !== null);
      const actualDeliveryDate = deliveredShipment?.actualDeliveryDate || null;
      const isDelivered = order.orderStatus === 'DELIVERED' || !!actualDeliveryDate;
      let isWithinReturnWindow = false;
      if (isDelivered) {
        const deliveryTime = actualDeliveryDate
          ? new Date(actualDeliveryDate).getTime()
          : new Date(order.createdAt).getTime();
        const elapsedDays = (Date.now() - deliveryTime) / 86400000;
        isWithinReturnWindow = elapsedDays <= RETURN_WINDOW_DAYS;
      }

      if (!isDelivered || !isWithinReturnWindow) {
        const err = new Error('This order is not currently eligible for exchanges.');
        (err as any).statusCode = 400;
        (err as any).code = 'ERR_EXCHANGE_INELIGIBLE';
        throw err;
      }

      const existingReturnItems = await tx.returnItem.findMany({
        where: {
          orderItemId: originalOrderItem.id,
          returnRequest: { status: { not: 'REJECTED' } },
        },
      });

      const pendingOrReturned = existingReturnItems.reduce((sum, ri) => sum + ri.quantity, 0);
      const eligibleQuantity = Math.max(
        0,
        originalOrderItem.quantity - originalOrderItem.cancelledQuantity - originalOrderItem.returnedQuantity - pendingOrReturned
      );

      if (input.quantity > eligibleQuantity) {
        const err = new Error(
          `Requested exchange quantity (${input.quantity}) exceeds eligible quantity (${eligibleQuantity}).`
        );
        (err as any).statusCode = 400;
        (err as any).code = 'ERR_QUANTITY_EXCEEDED';
        throw err;
      }

      const returnCount = await tx.returnRequest.count();
      let returnNumber = `RET-${String(returnCount + 1).padStart(5, '0')}`;
      let collision = await tx.returnRequest.findUnique({ where: { returnNumber } });
      let counter = returnCount + 1;
      while (collision) {
        counter++;
        returnNumber = `RET-${String(counter).padStart(5, '0')}`;
        collision = await tx.returnRequest.findUnique({ where: { returnNumber } });
      }

      const retReq = await tx.returnRequest.create({
        data: {
          returnNumber,
          retailOrderId: order.id,
          customerId,
          status: 'REQUESTED',
          returnType: 'EXCHANGE',
          reason: input.reason,
          requestedAt: new Date(),
        },
      });

      const retItem = await tx.returnItem.create({
        data: {
          returnRequestId: retReq.id,
          orderItemId: input.orderItemId,
          quantity: input.quantity,
          reason: input.reason,
          conditionReported: 'UNWORN_WITH_TAGS',
        },
      });

      await tx.exchangeRequest.create({
        data: {
          returnItemId: retItem.id,
          replacementVariantId: input.replacementVariantId,
          quantity: input.quantity,
          priceDifferencePaise: 0,
          status: 'PENDING',
        },
      });

      await tx.auditLog.create({
        data: {
          actorType: 'CUSTOMER',
          actorId: customerId,
          action: 'EXCHANGE_REQUEST_CREATED',
          resourceType: 'ReturnRequest',
          resourceId: retReq.id,
          detailsJson: {
            returnNumber,
            orderNumber,
            replacementSku: replacementVariant.sku,
            reason: input.reason,
          },
        },
      });

      await tx.operationalAlert.create({
        data: {
          alertType: 'APPROVAL_REQUIRED',
          severity: 'INFO',
          title: `Exchange Request: ${returnNumber}`,
          message: `Customer created exchange request ${returnNumber} for order ${orderNumber}. Replacement SKU: ${replacementVariant.sku}. Reason: ${input.reason}.`,
        },
      });

      return retReq;
    });

    return this.getReturnByNumber(customerId, created.returnNumber);
  }

  async listCustomerReturns(customerId: string): Promise<ReturnRequestDTO[]> {
    const returnRequests = await prisma.returnRequest.findMany({
      where: { customerId },
      include: {
        retailOrder: true,
        items: {
          include: {
            orderItem: true,
            exchanges: {
              include: {
                replacementVariant: true,
              },
            },
          },
        },
        refunds: true,
      },
      orderBy: { requestedAt: 'desc' },
    });

    return returnRequests.map(this.toDTO);
  }

  async getReturnByNumber(customerId: string, returnNumber: string): Promise<ReturnRequestDTO> {
    const retReq = await prisma.returnRequest.findUnique({
      where: { returnNumber },
      include: {
        retailOrder: true,
        items: {
          include: {
            orderItem: true,
            exchanges: {
              include: {
                replacementVariant: true,
              },
            },
          },
        },
        refunds: true,
      },
    });

    if (!retReq || retReq.customerId !== customerId) {
      const err = new Error('Return request not found or does not belong to the current customer.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_RETURN_NOT_FOUND';
      throw err;
    }

    return this.toDTO(retReq);
  }

  private toDTO(retReq: any): ReturnRequestDTO {
    const refund = retReq.refunds && retReq.refunds[0];
    const items: ReturnItemDTO[] = retReq.items.map((ri: any) => {
      const exchange = ri.exchanges && ri.exchanges[0];
      return {
        id: ri.id,
        orderItemId: ri.orderItemId,
        productName: ri.orderItem.productName,
        sku: ri.orderItem.sku,
        quantity: ri.quantity,
        reason: ri.reason,
        conditionReported: ri.conditionReported,
        exchange: exchange
          ? {
              replacementVariantId: exchange.replacementVariantId,
              replacementSku: exchange.replacementVariant.sku,
              replacementSize: exchange.replacementVariant.size,
              status: exchange.status,
            }
          : null,
      };
    });

    return {
      id: retReq.id,
      returnNumber: retReq.returnNumber,
      retailOrderId: retReq.retailOrderId,
      orderNumber: retReq.retailOrder.orderNumber,
      customerId: retReq.customerId,
      status: retReq.status,
      returnType: retReq.returnType,
      reason: retReq.reason,
      comments: null,
      requestedAt: retReq.requestedAt.toISOString(),
      approvedAt: retReq.approvedAt ? retReq.approvedAt.toISOString() : null,
      items,
      refund: refund
        ? {
            id: refund.id,
            refundNumber: refund.refundNumber,
            retailOrderId: refund.retailOrderId,
            orderNumber: retReq.retailOrder.orderNumber,
            returnRequestId: refund.returnRequestId,
            returnNumber: retReq.returnNumber,
            amountPaise: refund.amountPaise,
            amountInr: formatPaise(refund.amountPaise),
            refundMethod: refund.refundMethod,
            status: refund.status,
            transactionReference: refund.transactionReference,
            initiatedAt: refund.initiatedAt.toISOString(),
            completedAt: refund.completedAt ? refund.completedAt.toISOString() : null,
          }
        : null,
    };
  }
}
