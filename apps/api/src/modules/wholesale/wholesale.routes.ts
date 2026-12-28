import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { wholesaleController } from './wholesale.controller';

export function createWholesaleRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  router.get('/buyers', requirePermission('WHOLESALE_READ'), wholesaleController.listBuyers);
  router.post('/buyers', requirePermission('WHOLESALE_WRITE'), wholesaleController.createBuyer);
  router.get('/orders', requirePermission('WHOLESALE_READ'), wholesaleController.listOrders);
  router.get('/orders/:id', requirePermission('WHOLESALE_READ'), wholesaleController.getOrder);
  router.post('/orders', requirePermission('WHOLESALE_WRITE'), wholesaleController.createOrder);
  router.post('/orders/:id/confirm', requirePermission('WHOLESALE_APPROVE'), wholesaleController.confirmOrder);
  router.post('/orders/:id/dispatch', requirePermission('FULFILMENT_DISPATCH'), wholesaleController.dispatchOrder);
  router.post('/orders/:id/payment', requirePermission('WHOLESALE_WRITE'), wholesaleController.recordPayment);
  router.post('/orders/:id/cancel', requirePermission('WHOLESALE_WRITE'), wholesaleController.cancelOrder);

  return router;
}
