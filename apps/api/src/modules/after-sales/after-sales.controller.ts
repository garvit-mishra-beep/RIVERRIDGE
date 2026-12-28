import { Request, Response, NextFunction } from 'express';
import { createErrorResponse } from '@riverridge/utilities';
import {
  executeRefundSchema,
  inspectReturnSchema,
  receiveReturnPackageSchema,
  rejectRequestSchema,
} from '@riverridge/validation';
import { afterSalesService } from './after-sales.service';

function handleErr(err: unknown, res: Response, next: NextFunction): void {
  const e = err as { statusCode?: number; code?: string; message?: string };
  if (e?.statusCode && e?.code) {
    res.status(e.statusCode).json(createErrorResponse(e.code, e.message || 'After-sales operation failed.'));
    return;
  }
  next(err);
}

export class AfterSalesController {
  async listReturns(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await afterSalesService.listReturns(req.query.status as string | undefined);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getReturn(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await afterSalesService.getReturn(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approve(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await afterSalesService.approveReturn(req.worker!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async reject(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = rejectRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await afterSalesService.rejectReturn(
        req.worker!.id,
        String(req.params.id),
        parsed.data.rejectionReason
      );
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async receive(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = receiveReturnPackageSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await afterSalesService.receiveReturnPackage(req.worker!.id, String(req.params.id), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async inspect(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = inspectReturnSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await afterSalesService.inspectReturn(req.worker!.id, String(req.params.id), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async refund(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = executeRefundSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await afterSalesService.executeRefund(req.worker!.id, String(req.params.id), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const afterSalesController = new AfterSalesController();
