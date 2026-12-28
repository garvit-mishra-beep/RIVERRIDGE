import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { planningController } from './planning.controller';

export function createPlanningRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  router.get('/dashboard', requirePermission('PLANNING_READ'), planningController.dashboard);
  router.get('/demand', requirePermission('PLANNING_READ'), planningController.demand);
  router.get('/runs', requirePermission('PLANNING_READ'), planningController.listRuns);
  router.post('/runs', requirePermission('PLANNING_WRITE'), planningController.runPlanning);
  router.post('/runs/:id/approve', requirePermission('PLANNING_APPROVE'), planningController.approveRun);

  router.get('/recommendations', requirePermission('PLANNING_READ'), planningController.listRecommendations);
  router.post('/recommendations/:id/override', requirePermission('PLANNING_WRITE'), planningController.overrideRecommendation);

  router.get('/capacity', requirePermission('PLANNING_READ'), planningController.capacity);
  router.post('/calendars', requirePermission('PLANNING_WRITE'), planningController.createCalendar);

  router.get('/orders', requirePermission('PLANNING_READ'), planningController.listOrders);
  router.post('/orders/release', requirePermission('PLANNING_RELEASE'), planningController.releaseOrder);
  router.post('/orders/:id/cancel', requirePermission('PLANNING_APPROVE'), planningController.cancelOrder);
  router.get('/orders/:id/handoff', requirePermission('PLANNING_READ'), planningController.handoff);

  return router;
}
