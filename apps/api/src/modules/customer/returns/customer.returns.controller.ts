import { Request, Response, NextFunction } from 'express';
import { CustomerReturnsService } from './customer.returns.service';
import { createReturnRequestSchema, createExchangeRequestSchema } from '@riverridge/validation';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] || '';
  return param || '';
}

export class CustomerReturnsController {
  private service: CustomerReturnsService;

  constructor() {
    this.service = new CustomerReturnsService();
  }

  getEligibility = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }
      const orderNumber = getParam(req.params.orderNumber);

      const eligibility = await this.service.getReturnEligibility(customerId, orderNumber);
      res.json(createSuccessResponse(eligibility));
    } catch (err) {
      next(err);
    }
  };

  createReturn = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }
      const orderNumber = getParam(req.params.orderNumber);

      const parseResult = createReturnRequestSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse('ERR_VALIDATION', 'Invalid return request fields.', {
            details: parseResult.error.issues,
          })
        );
        return;
      }

      const returnReq = await this.service.createReturnRequest(customerId, orderNumber, parseResult.data);
      res.status(201).json(createSuccessResponse(returnReq));
    } catch (err: any) {
      if (err?.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
        res.status(err.statusCode).json(createErrorResponse(err.code || 'ERR_BAD_REQUEST', err.message));
        return;
      }
      next(err);
    }
  };

  createExchange = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }
      const orderNumber = getParam(req.params.orderNumber);

      const parseResult = createExchangeRequestSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse('ERR_VALIDATION', 'Invalid exchange request fields.', {
            details: parseResult.error.issues,
          })
        );
        return;
      }

      const exchangeReq = await this.service.createExchangeRequest(customerId, orderNumber, parseResult.data);
      res.status(201).json(createSuccessResponse(exchangeReq));
    } catch (err: any) {
      if (err?.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
        res.status(err.statusCode).json(createErrorResponse(err.code || 'ERR_BAD_REQUEST', err.message));
        return;
      }
      next(err);
    }
  };

  listReturns = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }
      const returns = await this.service.listCustomerReturns(customerId);
      res.json(createSuccessResponse(returns));
    } catch (err) {
      next(err);
    }
  };

  getReturnByNumber = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }
      const returnNumber = getParam(req.params.returnNumber);

      const returnReq = await this.service.getReturnByNumber(customerId, returnNumber);
      res.json(createSuccessResponse(returnReq));
    } catch (err) {
      next(err);
    }
  };
}
