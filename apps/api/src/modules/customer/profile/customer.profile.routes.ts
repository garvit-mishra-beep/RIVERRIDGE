import { Router } from 'express';
import { CustomerProfileController } from './customer.profile.controller';
import { requireCustomerAuth } from '../../../middleware/auth';

export function createCustomerProfileRouter(): Router {
  const router = Router();
  const controller = new CustomerProfileController();

  router.use(requireCustomerAuth);

  router.get('/', controller.getProfile);
  router.patch('/', controller.updateProfile);
  router.get('/dashboard', controller.getDashboard);

  return router;
}
