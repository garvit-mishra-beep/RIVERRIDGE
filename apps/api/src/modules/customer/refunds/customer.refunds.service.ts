import { prisma } from '../../../lib/prisma';
import { RefundRecordDTO } from '@riverridge/shared-types';
import { formatPaise } from '../../../lib/format';

export class CustomerRefundsService {
  async listRefunds(customerId: string): Promise<RefundRecordDTO[]> {
    const refunds = await prisma.refundRecord.findMany({
      where: {
        retailOrder: { customerId },
      },
      include: {
        retailOrder: true,
        returnRequest: true,
      },
      orderBy: { initiatedAt: 'desc' },
    });

    return refunds.map(this.toDTO);
  }

  async getRefundByNumber(customerId: string, refundNumber: string): Promise<RefundRecordDTO> {
    const refund = await prisma.refundRecord.findUnique({
      where: { refundNumber },
      include: {
        retailOrder: true,
        returnRequest: true,
      },
    });

    if (!refund || refund.retailOrder.customerId !== customerId) {
      const err = new Error('Refund record not found or does not belong to the current customer.');
      (err as any).statusCode = 404;
      (err as any).code = 'ERR_REFUND_NOT_FOUND';
      throw err;
    }

    return this.toDTO(refund);
  }

  private toDTO(refund: any): RefundRecordDTO {
    return {
      id: refund.id,
      refundNumber: refund.refundNumber,
      retailOrderId: refund.retailOrderId,
      orderNumber: refund.retailOrder.orderNumber,
      returnRequestId: refund.returnRequestId,
      returnNumber: refund.returnRequest?.returnNumber || null,
      amountPaise: refund.amountPaise,
      amountInr: formatPaise(refund.amountPaise),
      refundMethod: refund.refundMethod,
      status: refund.status,
      transactionReference: refund.transactionReference,
      initiatedAt: refund.initiatedAt.toISOString(),
      completedAt: refund.completedAt ? refund.completedAt.toISOString() : null,
    };
  }
}
