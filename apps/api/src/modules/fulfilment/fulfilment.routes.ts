import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { fulfilmentController } from './fulfilment.controller';

export function createFulfilmentRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  router.get('/orders', requirePermission('FULFILMENT_READ'), fulfilmentController.listOrders);
  router.get('/orders/:id', requirePermission('FULFILMENT_READ'), fulfilmentController.getOrder);
  router.post('/orders/:id/pick-pack', requirePermission('FULFILMENT_PICK_PACK'), fulfilmentController.pickPack);
  router.post('/orders/:id/dispatch', requirePermission('FULFILMENT_DISPATCH'), fulfilmentController.dispatch);
  router.post('/orders/:id/cod-collect', requirePermission('COD_COLLECT'), fulfilmentController.collectCod);
  router.post('/orders/:id/cancel', requirePermission('ORDERS_WRITE'), fulfilmentController.cancelOrder);
  router.post('/shipments/:shipmentId/deliver', requirePermission('FULFILMENT_DISPATCH'), fulfilmentController.deliverShipment);

  return router;
}
