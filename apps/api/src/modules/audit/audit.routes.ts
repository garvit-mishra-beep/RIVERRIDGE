import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { auditController } from './audit.controller';

export function createAuditRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  router.get('/logs', requirePermission('AUDIT_READ'), auditController.listLogs);
  router.get('/export.csv', requirePermission('AUDIT_READ'), auditController.exportCsv);

  return router;
}
