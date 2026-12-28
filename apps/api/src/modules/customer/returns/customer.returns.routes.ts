import { Router } from 'express';
import { CustomerReturnsController } from './customer.returns.controller';
import { requireCustomerAuth } from '../../../middleware/auth';

export function createCustomerReturnsRouter(): Router {
  const router = Router();
  const controller = new CustomerReturnsController();

  router.use(requireCustomerAuth);

  router.get('/', controller.listReturns);
  router.get('/:returnNumber', controller.getReturnByNumber);
  router.get('/order/:orderNumber/eligibility', controller.getEligibility);
  router.post('/order/:orderNumber', controller.createReturn);
  router.post('/order/:orderNumber/exchange', controller.createExchange);

  return router;
}
