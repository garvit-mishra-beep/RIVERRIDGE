import { Router } from 'express';
import { CustomerRefundsController } from './customer.refunds.controller';
import { requireCustomerAuth } from '../../../middleware/auth';

export function createCustomerRefundsRouter(): Router {
  const router = Router();
  const controller = new CustomerRefundsController();

  router.use(requireCustomerAuth);

  router.get('/', controller.listRefunds);
  router.get('/:refundNumber', controller.getRefundByNumber);

  return router;
}
