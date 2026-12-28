import { Request, Response, NextFunction } from 'express';
import { DashboardService } from './dashboard.service';
import { dashboardDateFilterSchema, dashboardSearchSchema } from '@riverridge/validation';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';

export class DashboardController {
  private service: DashboardService;

  constructor() {
    this.service = new DashboardService();
  }

  getSummary = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const worker = req.worker;
      if (!worker) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.'));
        return;
      }

      const parseResult = dashboardDateFilterSchema.safeParse(req.query);
      const query = parseResult.success ? parseResult.data : {};

      const summary = await this.service.getDashboardSummary(worker, query);
      res.json(createSuccessResponse(summary));
    } catch (err: any) {
      next(err);
    }
  };

  getSalesPerformance = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const worker = req.worker;
      if (!worker) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.'));
        return;
      }

      const parseResult = dashboardDateFilterSchema.safeParse(req.query);
      const query = parseResult.success ? parseResult.data : {};

      const points = await this.service.getSalesPerformance(worker, query);
      const summary = await this.service.getDashboardSummary(worker, query);
      res.json(createSuccessResponse({ summary: summary.sales, points }));
    } catch (err: any) {
      if (err.message === 'FORBIDDEN_FINANCE_ACCESS') {
        res.status(403).json(createErrorResponse('ERR_FORBIDDEN', 'Forbidden: Missing financial reporting permission.'));
        return;
      }
      next(err);
    }
  };

  getInventoryAllocation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const worker = req.worker;
      if (!worker) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.'));
        return;
      }

      const inventory = await this.service.getInventoryAllocation(worker);
      res.json(createSuccessResponse(inventory));
    } catch (err: any) {
      if (err.message === 'FORBIDDEN_INVENTORY_ACCESS') {
        res.status(403).json(createErrorResponse('ERR_FORBIDDEN', 'Forbidden: Missing inventory reporting permission.'));
        return;
      }
      next(err);
    }
  };

  getProductionOverview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const worker = req.worker;
      if (!worker) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.'));
        return;
      }

      const production = await this.service.getProductionOverview(worker);
      res.json(createSuccessResponse(production));
    } catch (err: any) {
      if (err.message === 'FORBIDDEN_PRODUCTION_ACCESS') {
        res.status(403).json(createErrorResponse('ERR_FORBIDDEN', 'Forbidden: Missing manufacturing reporting permission.'));
        return;
      }
      next(err);
    }
  };

  getRecentOrders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const worker = req.worker;
      if (!worker) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.'));
        return;
      }

      const limit = Number(req.query.limit) || 10;
      const orders = await this.service.getRecentOrders(worker, limit);
      res.json(createSuccessResponse(orders));
    } catch (err: any) {
      if (err.message === 'FORBIDDEN_ORDERS_ACCESS') {
        res.status(403).json(createErrorResponse('ERR_FORBIDDEN', 'Forbidden: Missing orders reporting permission.'));
        return;
      }
      next(err);
    }
  };

  getAlerts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const worker = req.worker;
      if (!worker) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.'));
        return;
      }

      const alerts = await this.service.getOperationalAlerts(worker);
      res.json(createSuccessResponse(alerts));
    } catch (err: any) {
      next(err);
    }
  };

  acknowledgeAlert = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const worker = req.worker;
      if (!worker) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.'));
        return;
      }

      const { id } = req.params;
      const alertId = Array.isArray(id) ? id[0] : (id as string);
      const acknowledged = await this.service.acknowledgeAlert(
        worker,
        alertId,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse({ id: alertId, acknowledged }));
    } catch (err: any) {
      if (err.message === 'FORBIDDEN_ALERT_ACCESS') {
        res.status(403).json(createErrorResponse('ERR_FORBIDDEN', 'Forbidden: Missing domain permission to acknowledge this alert.'));
        return;
      }
      if (err.message === 'ALERT_NOT_FOUND') {
        res.status(404).json(createErrorResponse('ERR_NOT_FOUND', 'Operational alert not found.'));
        return;
      }
      next(err);
    }
  };

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const worker = req.worker;
      if (!worker) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Worker authentication required.'));
        return;
      }

      const parseResult = dashboardSearchSchema.safeParse(req.query);
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse('ERR_VALIDATION', 'Invalid search query.', {
            details: parseResult.error.issues,
          })
        );
        return;
      }

      const results = await this.service.searchWorkspace(worker, parseResult.data.q, parseResult.data.limit);
      res.json(createSuccessResponse({ query: parseResult.data.q, totalMatches: results.length, results }));
    } catch (err: any) {
      next(err);
    }
  };
}
