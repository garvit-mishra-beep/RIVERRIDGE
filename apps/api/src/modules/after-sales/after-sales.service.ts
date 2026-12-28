import { prisma } from '../../lib/prisma';
import { recordAuditEvent } from '../../lib/audit';
import { randomUUID } from 'crypto';
import { inventoryCoreService, makeDomainError } from '../inventory/inventory-core.service';
import type { WorkerReturnRequestDTO } from '@riverridge/shared-types';

function formatInr(paise: number): string {
  return `₹${(paise / 100).toLocaleString('en-IN')}`;
}

export class AfterSalesService {
  async listReturns(status?: string): Promise<WorkerReturnRequestDTO[]> {
    const rows = await prisma.returnRequest.findMany({
      where: status ? { status: status as any } : undefined,
      orderBy: { requestedAt: 'desc' },
      take: 100,
      include: {
        retailOrder: { select: { orderNumber: true } },
        customer: { select: { firstName: true, lastName: true, email: true } },
        items: { include: { orderItem: true } },
        receipts: { take: 1, orderBy: { receivedDate: 'desc' }, include: { warehouse: true } },
        refunds: true,
      },
    });
    return rows.map((r) => this.mapReturn(r));
  }

  async getReturn(returnId: string): Promise<WorkerReturnRequestDTO> {
    const r = await prisma.returnRequest.findUnique({
      where: { id: returnId },
      include: {
        retailOrder: { select: { orderNumber: true } },
        customer: { select: { firstName: true, lastName: true, email: true } },
        items: { include: { orderItem: true } },
        receipts: { take: 1, orderBy: { receivedDate: 'desc' }, include: { warehouse: true } },
        refunds: true,
      },
    });
    if (!r) throw makeDomainError('Return request not found.', 404, 'ERR_RETURN_NOT_FOUND');
    return this.mapReturn(r);
  }

  private mapReturn(r: any): WorkerReturnRequestDTO {
    const rec = r.receipts?.[0];
    return {
      id: r.id,
      returnNumber: r.returnNumber,
      retailOrderId: r.retailOrderId,
      orderNumber: r.retailOrder.orderNumber,
      customerName: `${r.customer.firstName} ${r.customer.lastName}`.trim(),
      customerEmail: r.customer.email,
      status: r.status,
      returnType: r.returnType,
      reason: r.reason,
      requestedAt: r.requestedAt.toISOString(),
      approvedAt: r.approvedAt?.toISOString() ?? null,
      rejectedAt: r.rejectedAt?.toISOString() ?? null,
      rejectionReason: r.rejectionReason ?? null,
      items: r.items.map((i: any) => ({
        id: i.id,
        orderItemId: i.orderItemId,
        sku: i.orderItem.sku,
        productName: i.orderItem.productName,
        quantity: i.quantity,
        reason: i.reason,
        conditionReported: i.conditionReported,
      })),
      receipt: rec
        ? {
            id: rec.id,
            receiptNumber: rec.receiptNumber,
            warehouseCode: rec.warehouse.code,
            receivedQuantity: rec.receivedQuantity,
            quarantineStatus: rec.quarantineStatus,
            receivedDate: rec.receivedDate.toISOString(),
          }
        : null,
      refunds: (r.refunds || []).map((rf: any) => ({
        id: rf.id,
        refundNumber: rf.refundNumber,
        amountPaise: rf.amountPaise,
        amountInr: formatInr(rf.amountPaise),
        status: rf.status,
        transactionReference: rf.transactionReference,
      })),
    };
  }

  async approveReturn(workerId: string, returnId: string): Promise<WorkerReturnRequestDTO> {
    const r = await prisma.returnRequest.findUnique({ where: { id: returnId } });
    if (!r) throw makeDomainError('Return request not found.', 404, 'ERR_RETURN_NOT_FOUND');
    if (r.status !== 'REQUESTED') {
      throw makeDomainError(`Cannot approve return in status ${r.status}.`, 409, 'ERR_INVALID_STATE');
    }
    await prisma.returnRequest.update({
      where: { id: returnId },
      data: { status: 'APPROVED', approvedAt: new Date(), approvedByWorkerId: workerId },
    });
    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'RETURN_REQUEST_APPROVED',
      resourceType: 'ReturnRequest',
      resourceId: returnId,
    });
    return this.getReturn(returnId);
  }

  async rejectReturn(workerId: string, returnId: string, rejectionReason: string): Promise<WorkerReturnRequestDTO> {
    const r = await prisma.returnRequest.findUnique({ where: { id: returnId } });
    if (!r) throw makeDomainError('Return request not found.', 404, 'ERR_RETURN_NOT_FOUND');
    if (r.status !== 'REQUESTED') {
      throw makeDomainError(`Cannot reject return in status ${r.status}.`, 409, 'ERR_INVALID_STATE');
    }
    await prisma.returnRequest.update({
      where: { id: returnId },
      data: {
        status: 'REJECTED',
        rejectedAt: new Date(),
        rejectedByWorkerId: workerId,
        rejectionReason,
      },
    });
    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'RETURN_REQUEST_REJECTED',
      resourceType: 'ReturnRequest',
      resourceId: returnId,
      details: { rejectionReason },
    });
    return this.getReturn(returnId);
  }

  /**
   * Receive physical return package into Quarantine (NEVER directly into saleable stock!).
   */
  async receiveReturnPackage(
    workerId: string,
    returnId: string,
    input: { warehouseId: string; receivedQuantity: number; notes?: string | null }
  ): Promise<WorkerReturnRequestDTO> {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM return_requests WHERE id = ${returnId} FOR UPDATE`;
      const r = await tx.returnRequest.findUnique({
        where: { id: returnId },
        include: { items: { include: { orderItem: true } } },
      });
      if (!r) throw makeDomainError('Return request not found.', 404, 'ERR_RETURN_NOT_FOUND');
      if (!['APPROVED', 'PICKED_UP'].includes(r.status)) {
        throw makeDomainError(`Return must be APPROVED before receiving (current: ${r.status}).`, 409, 'ERR_INVALID_STATE');
      }

      const receiptNumber = `RREC-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 5).toUpperCase()}`;
      await tx.returnReceipt.create({
        data: {
          receiptNumber,
          returnRequestId: returnId,
          warehouseId: input.warehouseId,
          receivedQuantity: input.receivedQuantity,
          receivedByWorkerId: workerId,
          quarantineStatus: 'QUARANTINED',
        },
      });

      // Put returned items into Quarantine
      let rem = input.receivedQuantity;
      for (const item of r.items) {
        if (rem <= 0) break;
        const qty = Math.min(rem, item.quantity);
        await inventoryCoreService.receiveReturnToQuarantineTx(tx, workerId, {
          variantId: item.orderItem.variantId,
          warehouseId: input.warehouseId,
          quantity: qty,
          returnRequestId: returnId,
          returnNumber: r.returnNumber,
        });
        rem -= qty;
      }

      await tx.returnRequest.update({
        where: { id: returnId },
        data: { status: 'RECEIVED', ...(input.notes ? { notes: input.notes } : {}) },
      });
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'RETURN_PACKAGE_RECEIVED_QUARANTINE',
      resourceType: 'ReturnRequest',
      resourceId: returnId,
    });

    return this.getReturn(returnId);
  }

  /**
   * Inspect quarantined return items and disposition to RESTOCK / DAMAGED / SCRAP.
   */
  async inspectReturn(
    workerId: string,
    returnId: string,
    input: {
      returnItemId: string;
      restockApprovedQuantity: number;
      damagedQuantity: number;
      scrapQuantity: number;
      disposition: 'RESTOCK_SHARED' | 'RESTOCK_ONLINE' | 'SCRAP' | 'DISPOSE';
    }
  ): Promise<WorkerReturnRequestDTO> {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM return_requests WHERE id = ${returnId} FOR UPDATE`;
      const r = await tx.returnRequest.findUnique({
        where: { id: returnId },
        include: {
          receipts: { take: 1, orderBy: { receivedDate: 'desc' } },
          items: { include: { orderItem: true } },
        },
      });
      if (!r) throw makeDomainError('Return request not found.', 404, 'ERR_RETURN_NOT_FOUND');
      if (r.status !== 'RECEIVED') {
        throw makeDomainError(`Return must be RECEIVED before inspection (current: ${r.status}).`, 409, 'ERR_INVALID_STATE');
      }
      const receipt = r.receipts[0];
      if (!receipt) throw makeDomainError('Return receipt missing.', 404, 'ERR_RECEIPT_NOT_FOUND');

      const item = r.items.find((i) => i.id === input.returnItemId);
      if (!item) throw makeDomainError('Return item not found.', 404, 'ERR_RETURN_ITEM_NOT_FOUND');

      const total = input.restockApprovedQuantity + input.damagedQuantity + input.scrapQuantity;
      if (total > item.quantity) {
        throw makeDomainError(`Inspection total (${total}) exceeds return item qty (${item.quantity}).`, 400, 'ERR_INVALID_INSPECTION_QTY');
      }
      if (item.orderItem.returnedQuantity + total > item.orderItem.quantity) {
        throw makeDomainError(
          `Returned quantity (${item.orderItem.returnedQuantity + total}) exceeds ordered quantity (${item.orderItem.quantity}).`,
          409,
          'ERR_RETURN_EXCEEDS_ORDER_QTY'
        );
      }

      await tx.returnInspection.create({
        data: {
          returnReceiptId: receipt.id,
          returnItemId: item.id,
          inspectorWorkerId: workerId,
          restockApprovedQuantity: input.restockApprovedQuantity,
          damagedQuantity: input.damagedQuantity,
          scrapQuantity: input.scrapQuantity,
          disposition: input.disposition,
        },
      });

      await inventoryCoreService.dispositionReturnQuarantineTx(tx, workerId, {
        variantId: item.orderItem.variantId,
        warehouseId: receipt.warehouseId,
        restockQty: input.restockApprovedQuantity,
        damagedQty: input.damagedQuantity,
        scrapQty: input.scrapQuantity,
        restockPool: input.disposition === 'RESTOCK_ONLINE' ? 'ONLINE' : 'SHARED',
        returnRequestId: returnId,
        returnNumber: r.returnNumber,
      });

      await tx.orderItem.update({
        where: { id: item.orderItemId },
        data: { returnedQuantity: item.orderItem.returnedQuantity + total },
      });

      await tx.returnReceipt.update({
        where: { id: receipt.id },
        data: { quarantineStatus: 'INSPECTED' },
      });

      await tx.returnRequest.update({
        where: { id: returnId },
        data: { status: 'INSPECTED' },
      });
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'RETURN_INSPECTED_DISPOSITIONED',
      resourceType: 'ReturnRequest',
      resourceId: returnId,
      details: input,
    });

    return this.getReturn(returnId);
  }

  /**
   * Execute simulated refund for an inspected/approved return (idempotent + bounded <= order total).
   */
  async executeRefund(
    workerId: string,
    returnId: string,
    input: { amountPaise?: number; refundMethod?: string; idempotencyKey?: string; notes?: string | null }
  ): Promise<WorkerReturnRequestDTO> {
    if (input.idempotencyKey) {
      const existing = await prisma.refundRecord.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
      if (existing) return this.getReturn(returnId);
    }

    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM return_requests WHERE id = ${returnId} FOR UPDATE`;
      const r = await tx.returnRequest.findUnique({
        where: { id: returnId },
        include: {
          retailOrder: { include: { refunds: true, payments: true } },
          items: { include: { orderItem: true } },
        },
      });
      if (!r) throw makeDomainError('Return request not found.', 404, 'ERR_RETURN_NOT_FOUND');
      if (!['INSPECTED', 'RECEIVED', 'APPROVED'].includes(r.status)) {
        throw makeDomainError(`Cannot refund return in status ${r.status}.`, 409, 'ERR_INVALID_STATE');
      }

      const defaultAmount = r.items.reduce((s, i) => s + i.orderItem.unitPricePaise * i.quantity, 0);
      const refundAmount = input.amountPaise ?? Math.min(defaultAmount, r.retailOrder.totalAmountPaise);
      const alreadyRefunded = r.retailOrder.refunds
        .filter((rf) => rf.status === 'COMPLETED')
        .reduce((s, rf) => s + rf.amountPaise, 0);

      if (alreadyRefunded + refundAmount > r.retailOrder.totalAmountPaise) {
        throw makeDomainError(
          `Refund (${refundAmount}) plus prior refunds (${alreadyRefunded}) exceeds order total (${r.retailOrder.totalAmountPaise}).`,
          400,
          'ERR_REFUND_EXCEEDS_ORDER_TOTAL'
        );
      }

      const paidSim = r.retailOrder.payments.find((p) => p.status === 'SUCCESS');
      const refundNumber = `REF-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`;

      await tx.refundRecord.create({
        data: {
          refundNumber,
          retailOrderId: r.retailOrderId,
          returnRequestId: returnId,
          paymentSimulationId: paidSim?.id ?? null,
          amountPaise: refundAmount,
          refundMethod: input.refundMethod ?? 'ORIGINAL_PAYMENT',
          status: 'COMPLETED',
          transactionReference: `RFX-${randomUUID().slice(0, 8).toUpperCase()}`,
          idempotencyKey: input.idempotencyKey ?? null,
          approvedByWorkerId: workerId,
          completedAt: new Date(),
          notes: input.notes ?? null,
        },
      });

      await tx.retailOrder.update({
        where: { id: r.retailOrderId },
        data: {
          paymentStatus: 'REFUNDED',
        },
      });

      await tx.returnRequest.update({
        where: { id: returnId },
        data: { status: 'REFUNDED' },
      });

      await tx.financialTransaction.create({
        data: {
          transactionNumber: `FTX-${Date.now().toString().slice(-6)}-${randomUUID().slice(0, 6).toUpperCase()}`,
          transactionType: 'CUSTOMER_REFUND',
          amountPaise: BigInt(refundAmount),
          direction: 'DEBIT',
          referenceType: 'RETURN_REQUEST',
          referenceId: returnId,
          description: `Simulated refund ${refundNumber} for ${r.returnNumber}`,
          recordedByWorkerId: workerId,
        },
      });
    });

    await recordAuditEvent({
      actorType: 'WORKER',
      actorId: workerId,
      action: 'REFUND_EXECUTED',
      resourceType: 'ReturnRequest',
      resourceId: returnId,
    });

    return this.getReturn(returnId);
  }
}

export const afterSalesService = new AfterSalesService();
