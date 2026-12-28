import { Router } from 'express';
import { WorkerAdminController } from './worker.admin.controller';
import { requireWorkerAuth, requirePermission } from '../../middleware/auth';

export function createWorkerAdminRouter(): Router {
  const router = Router();
  const controller = new WorkerAdminController();

  // All endpoints require valid Worker authentication
  router.use(requireWorkerAuth);

  // 1. Worker Account Administration
  router.get('/workers', requirePermission('WORKERS_MANAGE'), controller.listWorkers);
  router.post('/workers', requirePermission('WORKERS_MANAGE'), controller.createWorker);
  router.get('/workers/:id', requirePermission('WORKERS_MANAGE'), controller.getWorker);
  router.patch('/workers/:id', requirePermission('WORKERS_MANAGE'), controller.updateWorker);
  router.patch('/workers/:id/status', requirePermission('WORKERS_MANAGE'), controller.updateWorkerStatus);
  router.post('/workers/:id/reset-password', requirePermission('WORKERS_MANAGE'), controller.adminResetPassword);
  router.post('/workers/:id/revoke-sessions', requirePermission('WORKERS_MANAGE'), controller.revokeWorkerSessions);

  // 2. Role & Permission Management
  router.get('/roles', controller.listRoles);
  router.post('/roles', requirePermission('WORKERS_MANAGE'), controller.createRole);
  router.patch('/roles/:id', requirePermission('WORKERS_MANAGE'), controller.updateRole);
  router.put('/roles/:id/permissions', requirePermission('WORKERS_MANAGE'), controller.updateRolePermissions);

  // 3. Permission Catalog
  router.get('/permissions', controller.listPermissions);

  return router;
}
