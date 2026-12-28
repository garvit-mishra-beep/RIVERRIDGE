import { Request, Response, NextFunction } from 'express';
import { createSuccessResponse } from '@riverridge/utilities';
import { auditService } from './audit.service';

export const auditController = {
  async listLogs(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await auditService.listLogs({
        page: req.query.page ? Number(req.query.page) : undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        actorType: typeof req.query.actorType === 'string' ? req.query.actorType : undefined,
        action: typeof req.query.action === 'string' ? req.query.action : undefined,
        resourceType: typeof req.query.resourceType === 'string' ? req.query.resourceType : undefined,
        dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
        dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
      });

      res.json(createSuccessResponse(data, { requestId: req.headers['x-request-id'] as string }));
    } catch (error) {
      next(error);
    }
  },

  async exportCsv(req: Request, res: Response, next: NextFunction) {
    try {
      const csv = await auditService.exportCsv({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        actorType: typeof req.query.actorType === 'string' ? req.query.actorType : undefined,
        action: typeof req.query.action === 'string' ? req.query.action : undefined,
        resourceType: typeof req.query.resourceType === 'string' ? req.query.resourceType : undefined,
        dateFrom: typeof req.query.dateFrom === 'string' ? req.query.dateFrom : undefined,
        dateTo: typeof req.query.dateTo === 'string' ? req.query.dateTo : undefined,
      });

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="riverridge-audit-logs.csv"');
      res.status(200).send(csv);
    } catch (error) {
      next(error);
    }
  },
};
