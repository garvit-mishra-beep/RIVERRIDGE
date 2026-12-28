import { Router } from 'express';
import { OrderController } from './order.controller';
import { CustomerReturnsController } from '../customer/returns/customer.returns.controller';
import { requireCustomerAuth } from '../../middleware/auth';

export function createOrderRouter(): Router {
  const router = Router();
  const controller = new OrderController();
  const returnsController = new CustomerReturnsController();

  router.use(requireCustomerAuth);

  router.get('/', controller.listOrders);
  router.get('/:orderNumber', controller.getOrderByNumber);
  router.get('/:orderNumber/tracking', controller.getOrderTracking);
  router.get('/:orderNumber/document', controller.getOrderDocument);
  router.post('/:orderNumber/buy-again', controller.buyAgain);
  router.post('/:orderNumber/cancel', controller.requestCancellation);

  // Return and exchange routes under /orders
  router.get('/:orderNumber/returns/eligibility', returnsController.getEligibility);
  router.post('/:orderNumber/returns', returnsController.createReturn);
  router.post('/:orderNumber/exchanges', returnsController.createExchange);

  return router;
}
