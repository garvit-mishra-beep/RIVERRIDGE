import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { afterSalesController } from './after-sales.controller';

export function createAfterSalesRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  router.get('/', requirePermission('RETURNS_READ'), afterSalesController.listReturns);
  router.get('/:id', requirePermission('RETURNS_READ'), afterSalesController.getReturn);
  router.post('/:id/approve', requirePermission('RETURNS_MANAGE'), afterSalesController.approve);
  router.post('/:id/reject', requirePermission('RETURNS_MANAGE'), afterSalesController.reject);
  router.post('/:id/receive', requirePermission('RETURNS_MANAGE'), afterSalesController.receive);
  router.post('/:id/inspect', requirePermission('RETURNS_MANAGE'), afterSalesController.inspect);
  router.post('/:id/refund', requirePermission('REFUNDS_EXECUTE'), afterSalesController.refund);

  return router;
}
