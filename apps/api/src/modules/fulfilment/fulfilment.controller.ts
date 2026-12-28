import { Request, Response, NextFunction } from 'express';
import { createErrorResponse } from '@riverridge/utilities';
import {
  collectCodSchema,
  dispatchOrderSchema,
  fulfilmentPickPackSchema,
  shipmentDeliveredSchema,
  workerCancelOrderSchema,
} from '@riverridge/validation';
import { fulfilmentService } from './fulfilment.service';

function handleErr(err: unknown, res: Response, next: NextFunction): void {
  const e = err as { statusCode?: number; code?: string; message?: string };
  if (e?.statusCode && e?.code) {
    res.status(e.statusCode).json(createErrorResponse(e.code, e.message || 'Fulfilment operation failed.'));
    return;
  }
  next(err);
}

export class FulfilmentController {
  async listOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await fulfilmentService.listRetailOrders({
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 25,
        status: req.query.status as string | undefined,
        fulfilmentStatus: req.query.fulfilmentStatus as string | undefined,
        search: req.query.search as string | undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await fulfilmentService.getRetailOrderDetail(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async pickPack(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = fulfilmentPickPackSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await fulfilmentService.pickPackRetailOrder(req.worker!.id, String(req.params.id), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async dispatch(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = dispatchOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await fulfilmentService.dispatchRetailOrder(req.worker!.id, String(req.params.id), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async deliverShipment(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = shipmentDeliveredSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await fulfilmentService.markShipmentDelivered(
        req.worker!.id,
        String(req.params.shipmentId),
        parsed.data
      );
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async collectCod(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = collectCodSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await fulfilmentService.collectCodPayment(req.worker!.id, String(req.params.id), parsed.data);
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
      const data = await fulfilmentService.cancelRetailOrder(
        req.worker!.id,
        String(req.params.id),
        parsed.data.reason
      );
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const fulfilmentController = new FulfilmentController();
