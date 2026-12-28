import { Router } from 'express';
import { PaymentController } from './payment.controller';
import { requireCustomerAuth } from '../../middleware/auth';

export function createPaymentRouter(): Router {
  const router = Router();
  const controller = new PaymentController();

  router.use(requireCustomerAuth);

  router.post('/:checkoutSessionId', controller.processPayment);

  return router;
}
