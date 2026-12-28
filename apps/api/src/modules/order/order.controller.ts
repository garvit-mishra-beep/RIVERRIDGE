import { Request, Response, NextFunction } from 'express';
import { OrderService } from './order.service';
import { orderQuerySchema, cancelOrderSchema } from '@riverridge/validation';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] || '';
  return param || '';
}

export class OrderController {
  private orderService: OrderService;

  constructor() {
    this.orderService = new OrderService();
  }

  listOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const parseResult = orderQuerySchema.safeParse(req.query);
      const query = parseResult.success ? parseResult.data : { page: 1, limit: 10 };

      const result = await this.orderService.listOrders(customerId, query);
      res.json(createSuccessResponse(result.orders, { pagination: result.pagination }));
    } catch (err) {
      next(err);
    }
  };

  getOrderByNumber = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const orderNumber = getParam(req.params.orderNumber);
      const order = await this.orderService.getOrderByNumber(customerId, orderNumber);
      res.status(200).json(createSuccessResponse(order));
    } catch (err) {
      next(err);
    }
  };

  getOrderTracking = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const orderNumber = getParam(req.params.orderNumber);
      const tracking = await this.orderService.getOrderTracking(customerId, orderNumber);
      res.json(createSuccessResponse(tracking));
    } catch (err) {
      next(err);
    }
  };

  getOrderDocument = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const orderNumber = getParam(req.params.orderNumber);
      const document = await this.orderService.getOrderDocument(customerId, orderNumber);
      res.json(createSuccessResponse(document));
    } catch (err) {
      next(err);
    }
  };

  buyAgain = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const orderNumber = getParam(req.params.orderNumber);
      const result = await this.orderService.buyAgain(customerId, orderNumber);
      res.json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };

  requestCancellation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const orderNumber = getParam(req.params.orderNumber);
      const parseResult = cancelOrderSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse('ERR_VALIDATION', 'Invalid cancellation request data.', {
            details: parseResult.error.issues,
          })
        );
        return;
      }

      const result = await this.orderService.requestCancellation(customerId, orderNumber, parseResult.data);
      res.json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };
}
