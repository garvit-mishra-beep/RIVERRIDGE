import { Router } from 'express';
import { CheckoutController } from './checkout.controller';
import { requireCustomerAuth } from '../../middleware/auth';

export function createCheckoutRouter(): Router {
  const router = Router();
  const controller = new CheckoutController();

  router.use(requireCustomerAuth);

  router.post('/initiate', controller.initiate);
  router.get('/:checkoutSessionId', controller.getSession);
  router.post('/:checkoutSessionId/quote', controller.quote);
  router.post('/:checkoutSessionId/reserve', controller.reserve);
  router.post('/:checkoutSessionId/release', controller.release);

  return router;
}
