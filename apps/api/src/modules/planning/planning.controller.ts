import { Request, Response, NextFunction } from 'express';
import { createErrorResponse } from '@riverridge/utilities';
import {
  cancelProductionOrderSchema,
  createShiftCalendarSchema,
  overrideRecommendationSchema,
  releaseProductionOrderSchema,
  runPlanningSchema,
} from '@riverridge/validation';
import { planningService } from './planning.service';

function jsonOk(res: Response, data: unknown, status = 200) {
  const safe = JSON.parse(JSON.stringify(data, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)));
  res.status(status).json({ success: true, data: safe });
}

function handleErr(err: unknown, res: Response, next: NextFunction): void {
  const e = err as { statusCode?: number; code?: string; message?: string };
  if (e?.statusCode && e?.code) {
    res.status(e.statusCode).json(createErrorResponse(e.code, e.message || 'Planning operation failed.'));
    return;
  }
  next(err);
}

export class PlanningController {
  async dashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const perms = (req as any).worker?.permissions ?? [];
      const includeCosts = perms.includes('ENGINEERING_COST_READ') || perms.includes('FINANCE_READ') || perms.includes('SYSTEM_ADMIN');
      jsonOk(res, await planningService.getDashboard(includeCosts));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async demand(req: Request, res: Response, next: NextFunction) {
    try {
      const horizonDays = req.query.horizonDays ? Number(req.query.horizonDays) : 30;
      jsonOk(res, await planningService.getDemandAndNetting(horizonDays));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listRuns(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await planningService.listPlanningRuns());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async runPlanning(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = runPlanningSchema.parse(req.body ?? {});
      jsonOk(res, await planningService.executePlanningRun(parsed, (req as any).worker.id), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveRun(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await planningService.approvePlanningRun(String(req.params.id), (req as any).worker.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listRecommendations(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await planningService.listRecommendations());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async overrideRecommendation(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = overrideRecommendationSchema.parse(req.body);
      jsonOk(res, await planningService.overrideRecommendation(String(req.params.id), parsed, (req as any).worker.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async capacity(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await planningService.getCapacityOverview());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createCalendar(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createShiftCalendarSchema.parse(req.body);
      jsonOk(res, await planningService.createShiftCalendar(parsed), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listOrders(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await planningService.listProductionOrders());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async releaseOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = releaseProductionOrderSchema.parse(req.body);
      jsonOk(res, await planningService.releaseProductionOrder(parsed, (req as any).worker.id), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async cancelOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = cancelProductionOrderSchema.parse(req.body);
      jsonOk(res, await planningService.cancelProductionOrder(String(req.params.id), parsed, (req as any).worker.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async handoff(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await planningService.getProductionOrderHandoff(String(req.params.id)));
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const planningController = new PlanningController();
