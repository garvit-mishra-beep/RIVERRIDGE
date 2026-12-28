import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { suppliersController } from './suppliers.controller';

export function createSuppliersRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  router.get('/', requirePermission('PROCUREMENT_READ'), suppliersController.list);
  router.get('/:id', requirePermission('PROCUREMENT_READ'), suppliersController.getOne);
  router.post('/', requirePermission('SUPPLIERS_WRITE'), suppliersController.create);
  router.patch('/:id', requirePermission('SUPPLIERS_WRITE'), suppliersController.update);
  router.delete('/:id', requirePermission('SUPPLIERS_WRITE'), suppliersController.remove);
  router.put('/:id/materials', requirePermission('SUPPLIERS_WRITE'), suppliersController.upsertMaterial);

  return router;
}
