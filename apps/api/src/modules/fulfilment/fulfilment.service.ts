import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { randomUUID } from 'crypto';
import { inventoryCoreService, makeDomainError } from '../inventory/inventory-core.service';
import { financeCoreService } from '../finance/finance-core.service';
import type { WorkerRetailOrderDetailDTO, WorkerRetailOrderSummaryDTO } from '@riverridge/shared-types';

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
}

export class FulfilmentService {
  async listRetailOrders(params: {
    page?: number;
    pageSize?: number;
    status?: string;
    fulfilmentStatus?: string;
    search?: string;
  }) {
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 25));
    const where: any = {};
    if (params.status) where.orderStatus = params.status;
    if (params.fulfilmentStatus) where.fulfilmentStatus = params.fulfilmentStatus;
    if (params.search?.trim()) {
      const q = params.search.trim();
      where.OR = [
        { orderNumber: { contains: q, mode: 'insensitive' } },
        { customer: { email: { contains: q, mode: 'insensitive' } } },
        { customer: { firstName: { contains: q, mode: 'insensitive' } } },
        { customer: { lastName: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const [total, rows] = await Promise.all([
      prisma.retailOrder.count({ where }),
      prisma.retailOrder.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { firstName: true, lastName: true, email: true } },
          _count: { select: { items: true } },
          fulfilments: {
            take: 1,
            orderBy: { createdAt: 'desc' },
            include: { shipments: { take: 1, orderBy: { dispatchDate: 'desc' } } },
          },
        },
      }),
    ]);

    const items: WorkerRetailOrderSummaryDTO[] = rows.map((o) => {
      const latestShipment = o.fulfilments[0]?.shipments[0];
      return {
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: `${o.customer.firstName} ${o.customer.lastName}`.trim(),
        customerEmail: o.customer.email,
        orderStatus: o.orderStatus,
        paymentStatus: o.paymentStatus,
        fulfilmentStatus: o.fulfilmentStatus,
        paymentMethod: o.paymentMethod,
        totalAmountPaise: o.totalAmountPaise,
        totalAmountInr: formatInr(o.totalAmountPaise),
        itemCount: o._count.items,
        createdAt: o.createdAt.toISOString(),
        confirmedAt: o.confirmedAt?.toISOString() ?? null,
        trackingNumber: latestShipment?.trackingNumber ?? null,
        carrierName: latestShipment?.carrierName ?? null,
      };
    });

    return { items, total, page, pageSize, totalPages: Math.max(1, Math.ceil(total / pageSize)) };
  }

  async getRetailOrderDetail(orderId: string): Promise<WorkerRetailOrderDetailDTO> {
    const o = await prisma.retailOrder.findUnique({
      where: { id: orderId },
      include: {
        customer: { select: { firstName: true, lastName: true, email: true } },
        items: true,
        fulfilments: {
          orderBy: { createdAt: 'desc' },
          include: {
            warehouse: true,
            shipments: {
              orderBy: { dispatchDate: 'desc' },
              include: { trackingEvents: { orderBy: { eventTimestamp: 'asc' } } },
            },
          },
        },
      },
    });
    if (!o) throw makeDomainError('Retail order not found.', 404, 'ERR_ORDER_NOT_FOUND');

    const latestShipment = o.fulfilments[0]?.shipments[0];
    return {
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: `${o.customer.firstName} ${o.customer.lastName}`.trim(),
      customerEmail: o.customer.email,
      orderStatus: o.orderStatus,
      paymentStatus: o.paymentStatus,
      fulfilmentStatus: o.fulfilmentStatus,
      paymentMethod: o.paymentMethod,
      totalAmountPaise: o.totalAmountPaise,
      totalAmountInr: formatInr(o.totalAmountPaise),
      itemCount: o.items.length,
      createdAt: o.createdAt.toISOString(),
      confirmedAt: o.confirmedAt?.toISOString() ?? null,
      trackingNumber: latestShipment?.trackingNumber ?? null,
      carrierName: latestShipment?.carrierName ?? null,
      subtotalInr: formatInr(o.subtotalPaise),
      discountInr: formatInr(o.discountPaise),
      taxInr: formatInr(o.taxPaise),
      shippingChargeInr: formatInr(o.shippingChargePaise),
      shippingAddressJson: o.shippingAddressJson as Record<string, unknown>,
      billingAddressJson: o.billingAddressJson as Record<string, unknown>,
      codCollectedAt: o.codCollectedAt?.toISOString() ?? null,
      cancelledAt: o.cancelledAt?.toISOString() ?? null,
      cancellationReason: o.cancellationReason ?? null,
      items: o.items.map((i) => ({
        id: i.id,
        variantId: i.variantId,
        sku: i.sku,
        productName: i.productName,
        color: i.color,
        size: i.size,
        quantity: i.quantity,
        cancelledQuantity: i.cancelledQuantity,
        fulfilledQuantity: i.fulfilledQuantity,
        returnedQuantity: i.returnedQuantity,
        unitPriceInr: formatInr(i.unitPricePaise),
        totalAmountInr: formatInr(i.totalAmountPaise),
      })),
      fulfilments: o.fulfilments.map((f) => ({
        id: f.id,
        fulfilmentNumber: f.fulfilmentNumber,
        warehouseCode: f.warehouse.code,
        status: f.status,
        dispatchedAt: f.dispatchedAt?.toISOString() ?? null,
        shipments: f.shipments.map((s) => ({
          id: s.id,
          trackingNumber: s.trackingNumber,
          carrierName: s.carrierName,
          shippingMethod: s.shippingMethod,
          status: s.status,
          dispatchDate: s.dispatchDate.toISOString(),
          actualDeliveryDate: s.actualDeliveryDate?.toISOString() ?? null,
          events: s.trackingEvents.map((ev) => ({
            id: ev.id,
            status: ev.status,
            location: ev.location,
            description: ev.description,
            eventTimestamp: ev.eventTimestamp.toISOString(),
          })),
        })),
      })),
    };
  }

  /**
   * Pick / Pack Retail Order (does NOT deduct physical on-hand stock!).
   */
  async pickPackRetailOrder(
    workerId: string,
    orderId: string,
    input: { warehouseId: string; stage: 'PICKING' | 'PACKED'; notes?: string | null }
  ): Promise<WorkerRetailOrderDetailDTO> {
    await prisma.$transaction(async (tx) => {
      const order = await tx.retailOrder.findUnique({ where: { id: orderId } });
      if (!order) throw makeDomainError('Retail order not found.', 404, 'ERR_ORDER_NOT_FOUND');
      if (['CANCELLED', 'SHIPPED', 'DELIVERED', 'RETURNED'].includes(order.orderStatus)) {
        throw makeDomainError(`Cannot pick/pack order in status ${order.orderStatus}.`, 409, 'ERR_INVALID_ORDER_STATE');
      }

      const existing = await tx.fulfilmentOrder.findFirst({
        where: { retailOrderId: orderId, status: { in: ['ALLOCATED', 'PICKING', 'PACKING', 'PACKED'] } },
      });

      if (existing) {
        await tx.fulfilmentOrder.update({
          where: { id: existing.id },
          data: {
            status: input.stage,
            warehouseId: input.warehouseId,
            packedByWorkerId: input.stage === 'PACKED' ? workerId : existing.packedByWorkerId,
            notes: input.notes ?? existing.notes,
          },
        });
      } else {
        const fulfilmentNumber = `FUL-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`;
        await tx.fulfilmentOrder.create({
          data: {
            fulfilmentNumber,
            orderType: 'RETAIL',
            retailOrderId: orderId,
            warehouseId: input.warehouseId,
            status: input.stage,
            packedByWorkerId: input.stage === 'PACKED' ? workerId : null,
            notes: input.notes ?? null,
          },
        });
      }

      await tx.retailOrder.update({
        where: { id: orderId },
        data: {
          orderStatus: 'PROCESSING',
          fulfilmentStatus: 'UNFULFILLED',
        },
      });
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: `RETAIL_ORDER_${input.stage}`,
      resourceType: 'RetailOrder',
      resourceId: orderId,
      details: input,
    });

    return this.getRetailOrderDetail(orderId);
  }

  /**
   * Carrier Dispatch Handover:
   * - Idempotent via idempotencyKey
   * - Deducts physical saleableOnHand & committed stock atomically ONLY at dispatch
   * - Creates Shipment + ShipmentItems + TrackingEvent
   */
  async dispatchRetailOrder(
    workerId: string,
    orderId: string,
    input: {
      warehouseId: string;
      carrierName: string;
      shippingMethod: string;
      trackingNumber?: string;
      idempotencyKey?: string;
    }
  ): Promise<WorkerRetailOrderDetailDTO> {
    if (input.idempotencyKey) {
      const existingShip = await prisma.shipment.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (existingShip) return this.getRetailOrderDetail(orderId);
    }

    await prisma.$transaction(
      async (tx) => {
        const lockedOrders = (await tx.$queryRaw`
          SELECT id, order_number, order_status::text as order_status, fulfilment_status::text as fulfilment_status, shipping_address_json
          FROM retail_orders
          WHERE id = ${orderId}
          FOR UPDATE
        `) as any[];
        if (lockedOrders.length === 0) throw makeDomainError('Retail order not found.', 404, 'ERR_ORDER_NOT_FOUND');
        const order = lockedOrders[0];

        if (['CANCELLED', 'SHIPPED', 'DELIVERED', 'RETURNED'].includes(order.order_status)) {
          throw makeDomainError(
            `Cannot dispatch retail order in status ${order.order_status}.`,
            409,
            'ERR_ALREADY_DISPATCHED_OR_CANCELLED'
          );
        }

        const items = await tx.orderItem.findMany({
          where: { orderId },
          orderBy: { variantId: 'asc' },
        });
        const itemsToShip = items.filter((i) => i.quantity - i.cancelledQuantity - i.fulfilledQuantity > 0);
        if (itemsToShip.length === 0) {
          throw makeDomainError('No remaining unfulfilled items to dispatch.', 409, 'ERR_NOTHING_TO_DISPATCH');
        }

        for (const item of itemsToShip) {
          const qtyToDispatch = item.quantity - item.cancelledQuantity - item.fulfilledQuantity;
          await inventoryCoreService.dispatchCommittedStockTx(tx, workerId, {
            variantId: item.variantId,
            warehouseId: input.warehouseId,
            quantity: qtyToDispatch,
            preferredPools: ['ONLINE', 'SHARED'],
            referenceType: 'RETAIL_ORDER',
            referenceId: orderId,
            correlationId: order.order_number,
            reason: `Retail order ${order.order_number} carrier dispatch`,
          });

          await tx.orderItem.update({
            where: { id: item.id },
            data: { fulfilledQuantity: item.fulfilledQuantity + qtyToDispatch },
          });
        }

        let fulfilment = await tx.fulfilmentOrder.findFirst({
          where: { retailOrderId: orderId, status: { in: ['ALLOCATED', 'PICKING', 'PACKING', 'PACKED'] } },
        });
        if (!fulfilment) {
          fulfilment = await tx.fulfilmentOrder.create({
            data: {
              fulfilmentNumber: `FUL-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`,
              orderType: 'RETAIL',
              retailOrderId: orderId,
              warehouseId: input.warehouseId,
              status: 'DISPATCHED',
              packedByWorkerId: workerId,
              dispatchedAt: new Date(),
            },
          });
        } else {
          fulfilment = await tx.fulfilmentOrder.update({
            where: { id: fulfilment.id },
            data: { status: 'DISPATCHED', dispatchedAt: new Date() },
          });
        }

        const trackingNumber =
          input.trackingNumber || `RR-TRK-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 5).toUpperCase()}`;

        const shipment = await tx.shipment.create({
          data: {
            trackingNumber,
            fulfilmentOrderId: fulfilment.id,
            carrierName: input.carrierName,
            shippingMethod: input.shippingMethod,
            shippingAddressSnapshot: order.shipping_address_json ?? {},
            status: 'IN_TRANSIT',
            idempotencyKey: input.idempotencyKey ?? null,
            dispatchedByWorkerId: workerId,
            estimatedDeliveryDate: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000),
          },
        });

        await tx.shipmentItem.createMany({
          data: itemsToShip.map((i) => ({
            shipmentId: shipment.id,
            orderItemId: i.id,
            quantity: i.quantity - i.cancelledQuantity - i.fulfilledQuantity,
          })),
        });

        await tx.trackingEvent.create({
          data: {
            shipmentId: shipment.id,
            status: 'IN_TRANSIT',
            location: 'Fulfilment Dispatch Hub',
            description: `Handed over to ${input.carrierName} (${trackingNumber})`,
          },
        });

        await tx.retailOrder.update({
          where: { id: orderId },
          data: {
            orderStatus: 'SHIPPED',
            fulfilmentStatus: 'FULFILLED',
          },
        });
      },
      { timeout: 20000 }
    );

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'RETAIL_ORDER_DISPATCHED',
      resourceType: 'RetailOrder',
      resourceId: orderId,
      details: { carrierName: input.carrierName, warehouseId: input.warehouseId },
    });

    const dispatchedOrder = await prisma.retailOrder.findUnique({
      where: { id: orderId },
      select: { orderNumber: true, totalAmountPaise: true, taxPaise: true, paymentMethod: true },
    });
    if (dispatchedOrder && dispatchedOrder.totalAmountPaise > 0) {
      const debitCode = dispatchedOrder.paymentMethod === 'COD' ? '1100' : '1110';
      const taxPaise = Math.max(0, Math.min(dispatchedOrder.taxPaise, dispatchedOrder.totalAmountPaise - 1));
      const netSalesPaise = dispatchedOrder.totalAmountPaise - taxPaise;
      const lines: Array<{ accountCode: string; debitPaise: number; creditPaise: number; description?: string }> = [
        { accountCode: debitCode, debitPaise: dispatchedOrder.totalAmountPaise, creditPaise: 0, description: 'Order Receivable' },
        { accountCode: '4000', debitPaise: 0, creditPaise: netSalesPaise, description: 'Retail Sales Revenue' },
      ];
      if (taxPaise > 0) {
        lines.push({ accountCode: '2200', debitPaise: 0, creditPaise: taxPaise, description: 'GST Output Tax' });
      }
      await financeCoreService.postBusinessEvent({
        sourceEventKey: `RETAIL_DISPATCH:${orderId}`,
        sourceType: 'RETAIL_ORDER',
        sourceId: orderId,
        eventType: 'RETAIL_REVENUE_RECOGNITION',
        description: `Revenue recognition for dispatched retail order ${dispatchedOrder.orderNumber}`,
        workerId,
        lines,
      });
    }

    return this.getRetailOrderDetail(orderId);
  }

  /**
   * Mark Shipment Delivered (and update Retail or Wholesale order status).
   */
  async markShipmentDelivered(
    workerId: string,
    shipmentId: string,
    input: { location: string; description: string }
  ) {
    const shipment = await prisma.$transaction(async (tx) => {
      const s = await tx.shipment.findUnique({
        where: { id: shipmentId },
        include: { fulfilmentOrder: true },
      });
      if (!s) throw makeDomainError('Shipment not found.', 404, 'ERR_SHIPMENT_NOT_FOUND');
      if (s.status === 'DELIVERED') return s;

      const updated = await tx.shipment.update({
        where: { id: shipmentId },
        data: {
          status: 'DELIVERED',
          actualDeliveryDate: new Date(),
          deliveredByWorkerId: workerId,
        },
        include: { fulfilmentOrder: true },
      });

      await tx.trackingEvent.create({
        data: {
          shipmentId,
          status: 'DELIVERED',
          location: input.location,
          description: input.description,
        },
      });

      await tx.fulfilmentOrder.update({
        where: { id: s.fulfilmentOrderId },
        data: { status: 'DELIVERED' },
      });

      if (s.fulfilmentOrder.retailOrderId) {
        await tx.retailOrder.update({
          where: { id: s.fulfilmentOrder.retailOrderId },
          data: { orderStatus: 'DELIVERED', fulfilmentStatus: 'FULFILLED' },
        });
      }
      if (s.fulfilmentOrder.wholesaleOrderId) {
        await tx.wholesaleOrder.update({
          where: { id: s.fulfilmentOrder.wholesaleOrderId },
          data: { orderStatus: 'DELIVERED', fulfilmentStatus: 'FULFILLED' },
        });
      }

      return updated;
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'SHIPMENT_DELIVERED',
      resourceType: 'Shipment',
      resourceId: shipmentId,
    });

    return shipment;
  }

  /**
   * Collect Cash-on-Delivery (COD) payment for a retail order.
   */
  async collectCodPayment(
    workerId: string,
    orderId: string,
    input: { amountPaise: number; transactionReference?: string; notes?: string | null }
  ): Promise<WorkerRetailOrderDetailDTO> {
    await prisma.$transaction(async (tx) => {
      const order = await tx.retailOrder.findUnique({ where: { id: orderId } });
      if (!order) throw makeDomainError('Retail order not found.', 404, 'ERR_ORDER_NOT_FOUND');
      if (order.paymentMethod !== 'COD') {
        throw makeDomainError('COD collection applies only to COD orders.', 400, 'ERR_NOT_COD_ORDER');
      }
      if (order.paymentStatus === 'PAID') {
        throw makeDomainError('COD payment already collected.', 409, 'ERR_ALREADY_PAID');
      }
      if (input.amountPaise !== order.totalAmountPaise) {
        throw makeDomainError(
          `COD amount (${input.amountPaise}) must match order total (${order.totalAmountPaise}).`,
          400,
          'ERR_COD_AMOUNT_MISMATCH'
        );
      }

      await tx.retailOrder.update({
        where: { id: orderId },
        data: {
          paymentStatus: 'PAID',
          codCollectedAt: new Date(),
          codCollectedByWorkerId: workerId,
        },
      });

      const ref = input.transactionReference || `COD-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`;
      const existingSim = await tx.paymentSimulation.findFirst({ where: { orderId, paymentMethod: 'COD' } });
      if (existingSim) {
        await tx.paymentSimulation.update({
          where: { id: existingSim.id },
          data: { status: 'SUCCESS', completedAt: new Date() },
        });
      } else {
        await tx.paymentSimulation.create({
          data: {
            orderId,
            paymentMethod: 'COD',
            amountPaise: input.amountPaise,
            status: 'SUCCESS',
            transactionReference: ref,
            completedAt: new Date(),
          },
        });
      }

      await tx.financialTransaction.create({
        data: {
          transactionNumber: `FTX-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`,
          transactionType: 'CUSTOMER_PAYMENT',
          amountPaise: BigInt(input.amountPaise),
          direction: 'CREDIT',
          referenceType: 'RETAIL_ORDER',
          referenceId: orderId,
          description: `COD collection for ${order.orderNumber}`,
          recordedByWorkerId: workerId,
        },
      });
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'COD_PAYMENT_COLLECTED',
      resourceType: 'RetailOrder',
      resourceId: orderId,
      details: { amountPaise: input.amountPaise },
    });

    return this.getRetailOrderDetail(orderId);
  }

  /**
   * Worker Pre-Dispatch Order Cancellation:
   * Releases committed/reserved stock and creates simulated refund if already PAID.
   */
  async cancelRetailOrder(workerId: string, orderId: string, reason: string): Promise<WorkerRetailOrderDetailDTO> {
    await prisma.$transaction(async (tx) => {
      const order = await tx.retailOrder.findUnique({
        where: { id: orderId },
        include: { items: true, payments: true },
      });
      if (!order) throw makeDomainError('Retail order not found.', 404, 'ERR_ORDER_NOT_FOUND');
      if (['SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED'].includes(order.orderStatus)) {
        throw makeDomainError(`Cannot cancel order in status ${order.orderStatus}.`, 409, 'ERR_CANNOT_CANCEL');
      }

      for (const item of order.items) {
        const uncancelled = item.quantity - item.cancelledQuantity - item.fulfilledQuantity;
        if (uncancelled > 0) {
          await inventoryCoreService.releaseCommittedStockTx(tx, workerId, {
            variantId: item.variantId,
            quantity: uncancelled,
            preferredPools: ['ONLINE', 'SHARED'],
            referenceType: 'ORDER_CANCELLATION',
            referenceId: orderId,
            reason: `Order ${order.orderNumber} cancelled: ${reason}`,
          });
          await tx.orderItem.update({
            where: { id: item.id },
            data: { cancelledQuantity: item.cancelledQuantity + uncancelled },
          });
        }
      }

      await tx.stockReservation.updateMany({
        where: { orderId, status: { in: ['PENDING', 'COMMITTED'] } },
        data: { status: 'RELEASED', releasedReason: `ORDER_CANCELLED: ${reason}` },
      });

      await tx.retailOrder.update({
        where: { id: orderId },
        data: {
          orderStatus: 'CANCELLED',
          cancelledAt: new Date(),
          cancellationReason: reason,
          cancelledByWorkerId: workerId,
        },
      });

      if (order.paymentStatus === 'PAID') {
        const paidSim = order.payments.find((p) => p.status === 'SUCCESS');
        const refundNumber = `REF-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`;
        await tx.refundRecord.create({
          data: {
            refundNumber,
            retailOrderId: orderId,
            paymentSimulationId: paidSim?.id ?? null,
            amountPaise: order.totalAmountPaise,
            refundMethod: 'ORIGINAL_PAYMENT',
            status: 'COMPLETED',
            transactionReference: `RFX-${randomUUID().slice(0, 8).toUpperCase()}`,
            approvedByWorkerId: workerId,
            completedAt: new Date(),
            notes: `Auto-refund on pre-dispatch cancellation: ${reason}`,
          },
        });
        await tx.retailOrder.update({
          where: { id: orderId },
          data: { paymentStatus: 'REFUNDED' },
        });
        await tx.financialTransaction.create({
          data: {
            transactionNumber: `FTX-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`,
            transactionType: 'CUSTOMER_REFUND',
            amountPaise: BigInt(order.totalAmountPaise),
            direction: 'DEBIT',
            referenceType: 'RETAIL_ORDER',
            referenceId: orderId,
            description: `Pre-dispatch cancellation refund for ${order.orderNumber}`,
            recordedByWorkerId: workerId,
          },
        });
      }
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'RETAIL_ORDER_CANCELLED',
      resourceType: 'RetailOrder',
      resourceId: orderId,
      details: { reason },
    });

    return this.getRetailOrderDetail(orderId);
  }
}

export const fulfilmentService = new FulfilmentService();
