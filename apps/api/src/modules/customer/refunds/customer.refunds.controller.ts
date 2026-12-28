import { Request, Response, NextFunction } from 'express';
import { CustomerRefundsService } from './customer.refunds.service';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] || '';
  return param || '';
}

export class CustomerRefundsController {
  private service: CustomerRefundsService;

  constructor() {
    this.service = new CustomerRefundsService();
  }

  listRefunds = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const refunds = await this.service.listRefunds(customerId);
      res.json(createSuccessResponse(refunds));
    } catch (err) {
      next(err);
    }
  };

  getRefundByNumber = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const refundNumber = getParam(req.params.refundNumber);
      const refund = await this.service.getRefundByNumber(customerId, refundNumber);
      res.json(createSuccessResponse(refund));
    } catch (err) {
      next(err);
    }
  };
}
