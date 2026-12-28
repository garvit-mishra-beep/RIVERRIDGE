import { Router } from 'express';
import { DashboardController } from './dashboard.controller';
import { requireWorkerAuth } from '../../middleware/auth';

export function createDashboardRouter(): Router {
  const router = Router();
  const controller = new DashboardController();

  // All worker dashboard endpoints enforce worker authentication and loopback boundary
  router.use(requireWorkerAuth);

  router.get('/summary', controller.getSummary);
  router.get('/sales', controller.getSalesPerformance);
  router.get('/inventory', controller.getInventoryAllocation);
  router.get('/production', controller.getProductionOverview);
  router.get('/recent-orders', controller.getRecentOrders);
  router.get('/alerts', controller.getAlerts);
  router.post('/alerts/:id/acknowledge', controller.acknowledgeAlert);
  router.get('/search', controller.search);

  return router;
}
