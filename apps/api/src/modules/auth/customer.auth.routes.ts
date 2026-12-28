import { Router } from 'express';
import { CustomerAuthController } from './customer.auth.controller';
import { requireCustomerAuth } from '../../middleware/auth';
import { authRateLimiter } from '../../middleware/rate-limiter';

export function createCustomerAuthRouter(): Router {
  const router = Router();
  const controller = new CustomerAuthController();

  router.post('/register', authRateLimiter, controller.register);
  router.post('/login', authRateLimiter, controller.login);
  router.post('/logout', requireCustomerAuth, controller.logout);
  router.get('/me', requireCustomerAuth, controller.getMe);
  router.post('/password', requireCustomerAuth, authRateLimiter, controller.changePassword);

  return router;
}
