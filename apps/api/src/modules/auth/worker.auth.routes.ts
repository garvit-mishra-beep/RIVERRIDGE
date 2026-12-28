import { Router } from 'express';
import { WorkerAuthController } from './worker.auth.controller';
import { requireWorkerAuth } from '../../middleware/auth';
import { authRateLimiter } from '../../middleware/rate-limiter';

export function createWorkerAuthRouter(): Router {
  const router = Router();
  const controller = new WorkerAuthController();

  router.post('/login', authRateLimiter, controller.login);
  router.post('/logout', requireWorkerAuth, controller.logout);
  router.get('/me', requireWorkerAuth, controller.getMe);
  router.post('/password', requireWorkerAuth, authRateLimiter, controller.changePassword);

  return router;
}
