import { Request, Response, NextFunction } from 'express';
import { createErrorResponse } from '@riverridge/utilities';
import {
  createWholesaleBuyerSchema,
  createWholesaleOrderSchema,
  dispatchOrderSchema,
  recordWholesalePaymentSchema,
  workerCancelOrderSchema,
} from '@riverridge/validation';
import { wholesaleService } from './wholesale.service';

function handleErr(err: unknown, res: Response, next: NextFunction): void {
  const e = err as { statusCode?: number; code?: string; message?: string };
  if (e?.statusCode && e?.code) {
    res.status(e.statusCode).json(createErrorResponse(e.code, e.message || 'Wholesale operation failed.'));
    return;
  }
  next(err);
}

export class WholesaleController {
  async listBuyers(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await wholesaleService.listBuyers();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createBuyer(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createWholesaleBuyerSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await wholesaleService.createBuyer(req.worker!.id, parsed.data);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await wholesaleService.listOrders(req.query.status as string | undefined);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await wholesaleService.getOrder(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createWholesaleOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await wholesaleService.createOrder(req.worker!.id, parsed.data);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async confirmOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await wholesaleService.confirmOrder(req.worker!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async dispatchOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = dispatchOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await wholesaleService.dispatchOrder(req.worker!.id, String(req.params.id), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async recordPayment(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = recordWholesalePaymentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await wholesaleService.recordPayment(req.worker!.id, String(req.params.id), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async cancelOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = workerCancelOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await wholesaleService.cancelOrder(req.worker!.id, String(req.params.id), parsed.data.reason);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const wholesaleController = new WholesaleController();
