import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { randomUUID } from 'crypto';
import { inventoryCoreService, makeDomainError } from '../inventory/inventory-core.service';
import type { WholesaleBuyerDTO, WholesaleOrderDTO } from '@riverridge/shared-types';

function formatInr(paise: number | bigint): string {
  const num = typeof paise === 'bigint' ? Number(paise) : paise;
  return `₹${(num / 100).toLocaleString('en-IN')}`;
}

export class WholesaleService {
  async listBuyers(): Promise<WholesaleBuyerDTO[]> {
    const buyers = await prisma.wholesaleBuyer.findMany({
      orderBy: { buyerCode: 'asc' },
      include: { _count: { select: { orders: true } } },
    });
    return buyers.map((b) => ({
      id: b.id,
      buyerCode: b.buyerCode,
      businessName: b.businessName,
      gstin: b.gstin,
      contactName: b.contactName,
      email: b.email,
      phone: b.phone,
      billingAddress: b.billingAddress,
      shippingAddress: b.shippingAddress,
      buyerTier: b.buyerTier as any,
      paymentTermsDays: b.paymentTermsDays,
      creditLimitPaise: Number(b.creditLimitPaise),
      creditLimitInr: formatInr(b.creditLimitPaise),
      status: b.status,
      orderCount: b._count.orders,
    }));
  }

  async createBuyer(workerId: string, input: any): Promise<WholesaleBuyerDTO> {
    const existing = await prisma.wholesaleBuyer.findFirst({
      where: { OR: [{ buyerCode: input.buyerCode }, { email: input.email }] },
    });
    if (existing) {
      throw makeDomainError('Wholesale buyer code or email already exists.', 409, 'ERR_DUPLICATE_BUYER');
    }

    const created = await prisma.wholesaleBuyer.create({
      data: {
        ...input,
        creditLimitPaise: BigInt(input.creditLimitPaise ?? 0),
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'WHOLESALE_BUYER_CREATED',
      resourceType: 'WholesaleBuyer',
      resourceId: created.id,
      details: { buyerCode: created.buyerCode },
    });

    return {
      id: created.id,
      buyerCode: created.buyerCode,
      businessName: created.businessName,
      gstin: created.gstin,
      contactName: created.contactName,
      email: created.email,
      phone: created.phone,
      billingAddress: created.billingAddress,
      shippingAddress: created.shippingAddress,
      buyerTier: created.buyerTier as any,
      paymentTermsDays: created.paymentTermsDays,
      creditLimitPaise: Number(created.creditLimitPaise),
      creditLimitInr: formatInr(created.creditLimitPaise),
      status: created.status,
      orderCount: 0,
    };
  }

  async listOrders(status?: string): Promise<WholesaleOrderDTO[]> {
    const orders = await prisma.wholesaleOrder.findMany({
      where: status ? { orderStatus: status as any } : undefined,
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        orderNumber: true,
        buyerId: true,
        orderStatus: true,
        paymentStatus: true,
        fulfilmentStatus: true,
        subtotalPaise: true,
        discountPaise: true,
        taxPaise: true,
        totalAmountPaise: true,
        requestedDeliveryDate: true,
        confirmedAt: true,
        createdAt: true,
        buyer: { select: { buyerCode: true, businessName: true, buyerTier: true } },
        items: {
          select: {
            id: true,
            variantId: true,
            quantityOrdered: true,
            quantityCommitted: true,
            quantityFulfilled: true,
            quantityCancelled: true,
            unitPricePaise: true,
            totalPaise: true,
            variant: {
              select: {
                sku: true,
                product: { select: { name: true } },
              },
            },
          },
        },
        fulfilments: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          select: {
            shipments: {
              take: 1,
              orderBy: { dispatchDate: 'desc' },
              select: { trackingNumber: true },
            },
          },
        },
      },
    });
    return orders.map((o) => this.mapOrder(o));
  }

  async getOrder(orderId: string): Promise<WholesaleOrderDTO> {
    const o = await prisma.wholesaleOrder.findUnique({
      where: { id: orderId },
      include: {
        buyer: true,
        items: { include: { variant: { include: { product: true } } } },
        fulfilments: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          include: { shipments: { take: 1, orderBy: { dispatchDate: 'desc' } } },
        },
      },
    });
    if (!o) throw makeDomainError('Wholesale order not found.', 404, 'ERR_WHOLESALE_ORDER_NOT_FOUND');
    return this.mapOrder(o);
  }

  private mapOrder(o: any): WholesaleOrderDTO {
    return {
      id: o.id,
      orderNumber: o.orderNumber,
      buyerId: o.buyerId,
      buyerCode: o.buyer.buyerCode,
      businessName: o.buyer.businessName,
      buyerTier: o.buyer.buyerTier,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      fulfilmentStatus: o.fulfilmentStatus,
      subtotalPaise: Number(o.subtotalPaise),
      subtotalInr: formatInr(o.subtotalPaise),
      discountPaise: Number(o.discountPaise),
      taxPaise: Number(o.taxPaise),
      totalAmountPaise: Number(o.totalAmountPaise),
      totalAmountInr: formatInr(o.totalAmountPaise),
      requestedDeliveryDate: o.requestedDeliveryDate?.toISOString() ?? null,
      confirmedAt: o.confirmedAt?.toISOString() ?? null,
      createdAt: o.createdAt.toISOString(),
      trackingNumber: o.fulfilments?.[0]?.shipments?.[0]?.trackingNumber ?? null,
      items: o.items.map((i: any) => ({
        id: i.id,
        variantId: i.variantId,
        sku: i.variant.sku,
        productName: i.variant.product.name,
        quantityOrdered: i.quantityOrdered,
        quantityCommitted: i.quantityCommitted,
        quantityFulfilled: i.quantityFulfilled,
        quantityCancelled: i.quantityCancelled,
        unitPricePaise: i.unitPricePaise,
        unitPriceInr: formatInr(i.unitPricePaise),
        totalInr: formatInr(i.totalPaise),
      })),
    };
  }

  async createOrder(
    workerId: string,
    input: {
      buyerId: string;
      requestedDeliveryDate?: string | null;
      notes?: string | null;
      items: Array<{ variantId: string; quantity: number }>;
    }
  ): Promise<WholesaleOrderDTO> {
    const buyer = await prisma.wholesaleBuyer.findUnique({ where: { id: input.buyerId } });
    if (!buyer) throw makeDomainError('Wholesale buyer not found.', 404, 'ERR_BUYER_NOT_FOUND');

    const variantIds = input.items.map((i) => i.variantId);
    const variants = await prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      include: {
        wholesalePricing: {
          where: { buyerTier: buyer.buyerTier, isActive: true },
          orderBy: { minQuantity: 'desc' },
        },
      },
    });
    const vMap = new Map(variants.map((v) => [v.id, v]));

    let subtotal = 0n;
    const itemCreates: Array<{
      variantId: string;
      quantityOrdered: number;
      unitPricePaise: number;
      totalPaise: bigint;
    }> = [];

    for (const reqItem of input.items) {
      const v = vMap.get(reqItem.variantId);
      if (!v) throw makeDomainError(`Variant ${reqItem.variantId} not found.`, 404, 'ERR_VARIANT_NOT_FOUND');
      const tierPrice = v.wholesalePricing.find((p) => reqItem.quantity >= p.minQuantity);
      const unitPrice = tierPrice ? tierPrice.unitPricePaise : v.wholesalePricePaise;
      const lineTotal = BigInt(unitPrice) * BigInt(reqItem.quantity);
      subtotal += lineTotal;
      itemCreates.push({
        variantId: reqItem.variantId,
        quantityOrdered: reqItem.quantity,
        unitPricePaise: unitPrice,
        totalPaise: lineTotal,
      });
    }

    const taxPaise = (subtotal * 12n) / 100n;
    const totalAmountPaise = subtotal + taxPaise;
    const orderNumber = `WSO-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 5).toUpperCase()}`;

    const created = await prisma.wholesaleOrder.create({
      data: {
        orderNumber,
        buyerId: input.buyerId,
        orderStatus: 'DRAFT',
        paymentStatus: 'PENDING',
        fulfilmentStatus: 'UNFULFILLED',
        subtotalPaise: subtotal,
        discountPaise: 0n,
        taxPaise,
        totalAmountPaise,
        requestedDeliveryDate: input.requestedDeliveryDate ? new Date(input.requestedDeliveryDate) : null,
        notes: input.notes ?? null,
        createdByWorkerId: workerId,
        items: { create: itemCreates },
      },
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'WHOLESALE_ORDER_CREATED',
      resourceType: 'WholesaleOrder',
      resourceId: created.id,
      details: { orderNumber, totalAmountPaise: Number(totalAmountPaise) },
    });

    return this.getOrder(created.id);
  }

  /**
   * Confirm Wholesale Order:
   * Commits WHOLESALE first, then SHARED pool stock (never ONLINE pool!).
   */
  async confirmOrder(workerId: string, orderId: string): Promise<WholesaleOrderDTO> {
    await prisma.$transaction(
      async (tx) => {
        const order = await tx.wholesaleOrder.findUnique({
          where: { id: orderId },
          include: { items: { orderBy: { variantId: 'asc' } } },
        });
        if (!order) throw makeDomainError('Wholesale order not found.', 404, 'ERR_WHOLESALE_ORDER_NOT_FOUND');
        if (!['DRAFT', 'SUBMITTED'].includes(order.orderStatus)) {
          throw makeDomainError(`Cannot confirm wholesale order in status ${order.orderStatus}.`, 409, 'ERR_INVALID_STATE');
        }

        for (const item of order.items) {
          await inventoryCoreService.commitPoolStockTx(tx, workerId, {
            variantId: item.variantId,
            quantity: item.quantityOrdered,
            preferredPools: ['WHOLESALE', 'SHARED'],
            referenceType: 'WHOLESALE_ORDER',
            referenceId: order.id,
            reason: `Wholesale order ${order.orderNumber} confirmation`,
          });

          await tx.wholesaleOrderItem.update({
            where: { id: item.id },
            data: { quantityCommitted: item.quantityOrdered },
          });
        }

        await tx.wholesaleOrder.update({
          where: { id: orderId },
          data: {
            orderStatus: 'CONFIRMED',
            confirmedAt: new Date(),
            approvedByWorkerId: workerId,
          },
        });
      },
      { timeout: 15000 }
    );

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'WHOLESALE_ORDER_CONFIRMED',
      resourceType: 'WholesaleOrder',
      resourceId: orderId,
    });

    return this.getOrder(orderId);
  }

  /**
   * Dispatch Wholesale Order:
   * Deducts physical saleableOnHand & committed from WHOLESALE/SHARED pools ONLY at dispatch.
   */
  async dispatchOrder(
    workerId: string,
    orderId: string,
    input: { warehouseId: string; carrierName: string; shippingMethod: string; trackingNumber?: string; idempotencyKey?: string }
  ): Promise<WholesaleOrderDTO> {
    if (input.idempotencyKey) {
      const existing = await prisma.shipment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (existing) return this.getOrder(orderId);
    }

    await prisma.$transaction(
      async (tx) => {
        const order = await tx.wholesaleOrder.findUnique({
          where: { id: orderId },
          include: { buyer: true, items: { orderBy: { variantId: 'asc' } } },
        });
        if (!order) throw makeDomainError('Wholesale order not found.', 404, 'ERR_WHOLESALE_ORDER_NOT_FOUND');
        if (!['CONFIRMED', 'ALLOCATED', 'PACKED'].includes(order.orderStatus)) {
          throw makeDomainError(`Cannot dispatch wholesale order in status ${order.orderStatus}.`, 409, 'ERR_INVALID_STATE');
        }

        for (const item of order.items) {
          const qty = item.quantityCommitted - item.quantityFulfilled - item.quantityCancelled;
          if (qty <= 0) continue;

          await inventoryCoreService.dispatchCommittedStockTx(tx, workerId, {
            variantId: item.variantId,
            warehouseId: input.warehouseId,
            quantity: qty,
            preferredPools: ['WHOLESALE', 'SHARED'],
            referenceType: 'WHOLESALE_ORDER',
            referenceId: order.id,
            correlationId: order.orderNumber,
            reason: `Wholesale order ${order.orderNumber} dispatch`,
          });

          await tx.wholesaleOrderItem.update({
            where: { id: item.id },
            data: { quantityFulfilled: item.quantityFulfilled + qty },
          });
        }

        const fulfilment = await tx.fulfilmentOrder.create({
          data: {
            fulfilmentNumber: `FUL-WS-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 5).toUpperCase()}`,
            orderType: 'WHOLESALE',
            wholesaleOrderId: orderId,
            warehouseId: input.warehouseId,
            status: 'DISPATCHED',
            packedByWorkerId: workerId,
            dispatchedAt: new Date(),
          },
        });

        const trackingNumber =
          input.trackingNumber || `RR-WS-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 5).toUpperCase()}`;

        const shipment = await tx.shipment.create({
          data: {
            trackingNumber,
            fulfilmentOrderId: fulfilment.id,
            carrierName: input.carrierName,
            shippingMethod: input.shippingMethod,
            shippingAddressSnapshot: { shippingAddress: order.buyer.shippingAddress, buyer: order.buyer.businessName },
            status: 'IN_TRANSIT',
            idempotencyKey: input.idempotencyKey ?? null,
            dispatchedByWorkerId: workerId,
          },
        });

        await tx.shipmentItem.createMany({
          data: order.items.map((i) => ({
            shipmentId: shipment.id,
            wholesaleOrderItemId: i.id,
            quantity: i.quantityCommitted - i.quantityFulfilled - i.quantityCancelled,
          })),
        });

        await tx.trackingEvent.create({
          data: {
            shipmentId: shipment.id,
            status: 'IN_TRANSIT',
            location: 'Wholesale Dispatch Bay',
            description: `Wholesale consignment dispatched via ${input.carrierName} (${trackingNumber})`,
          },
        });

        await tx.wholesaleOrder.update({
          where: { id: orderId },
          data: { orderStatus: 'DISPATCHED', fulfilmentStatus: 'FULFILLED' },
        });
      },
      { timeout: 20000 }
    );

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'WHOLESALE_ORDER_DISPATCHED',
      resourceType: 'WholesaleOrder',
      resourceId: orderId,
    });

    return this.getOrder(orderId);
  }

  async recordPayment(
    workerId: string,
    orderId: string,
    input: { amountPaise: number; reference: string }
  ): Promise<WholesaleOrderDTO> {
    await prisma.$transaction(async (tx) => {
      const order = await tx.wholesaleOrder.findUnique({ where: { id: orderId } });
      if (!order) throw makeDomainError('Wholesale order not found.', 404, 'ERR_WHOLESALE_ORDER_NOT_FOUND');

      await tx.wholesaleOrder.update({
        where: { id: orderId },
        data: {
          paymentStatus: BigInt(input.amountPaise) >= order.totalAmountPaise ? 'PAID' : 'PARTIALLY_PAID',
        },
      });

      await tx.financialTransaction.create({
        data: {
          transactionNumber: `FTX-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`,
          transactionType: 'WHOLESALE_SALE',
          amountPaise: BigInt(input.amountPaise),
          direction: 'CREDIT',
          referenceType: 'WHOLESALE_ORDER',
          referenceId: orderId,
          description: `Wholesale payment (${input.reference}) for ${order.orderNumber}`,
          recordedByWorkerId: workerId,
        },
      });
    });
    return this.getOrder(orderId);
  }

  async cancelOrder(workerId: string, orderId: string, reason: string): Promise<WholesaleOrderDTO> {
    await prisma.$transaction(async (tx) => {
      const order = await tx.wholesaleOrder.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order) throw makeDomainError('Wholesale order not found.', 404, 'ERR_WHOLESALE_ORDER_NOT_FOUND');
      if (['DISPATCHED', 'DELIVERED', 'CANCELLED'].includes(order.orderStatus)) {
        throw makeDomainError(`Cannot cancel wholesale order in status ${order.orderStatus}.`, 409, 'ERR_INVALID_STATE');
      }

      for (const item of order.items) {
        if (item.quantityCommitted > 0) {
          await inventoryCoreService.releaseCommittedStockTx(tx, workerId, {
            variantId: item.variantId,
            quantity: item.quantityCommitted,
            preferredPools: ['WHOLESALE', 'SHARED'],
            referenceType: 'WHOLESALE_CANCELLATION',
            referenceId: orderId,
            reason: `Wholesale order ${order.orderNumber} cancelled: ${reason}`,
          });
        }
        await tx.wholesaleOrderItem.update({
          where: { id: item.id },
          data: { quantityCancelled: item.quantityOrdered, quantityCommitted: 0 },
        });
      }

      await tx.wholesaleOrder.update({
        where: { id: orderId },
        data: { orderStatus: 'CANCELLED', cancelledAt: new Date(), cancellationReason: reason },
      });
    });
    return this.getOrder(orderId);
  }
}

export const wholesaleService = new WholesaleService();
