import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { rawMaterialsController } from './raw-materials.controller';

export function createRawMaterialsRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  router.get('/', requirePermission('INVENTORY_READ'), rawMaterialsController.list);
  router.get('/batches', requirePermission('INVENTORY_READ'), rawMaterialsController.listBatches);
  router.get('/rolls', requirePermission('INVENTORY_READ'), rawMaterialsController.listRolls);
  router.get('/rolls/lookup/:rollCode', requirePermission('INVENTORY_READ'), rawMaterialsController.lookupRoll);
  router.get('/dye-lots', requirePermission('INVENTORY_READ'), rawMaterialsController.listDyeLots);
  router.get('/movements', requirePermission('INVENTORY_READ'), rawMaterialsController.listMovements);
  router.get('/reservations', requirePermission('INVENTORY_READ'), rawMaterialsController.listReservations);
  router.post('/reservations', requirePermission('RAW_MATERIALS_WRITE'), rawMaterialsController.reserve);
  router.post('/reservations/:id/release', requirePermission('RAW_MATERIALS_WRITE'), rawMaterialsController.releaseReservation);
  router.get('/transfers', requirePermission('INVENTORY_READ'), rawMaterialsController.listTransfers);
  router.post('/transfers', requirePermission('INVENTORY_TRANSFER'), rawMaterialsController.createTransfer);
  router.post('/transfers/:id/receive', requirePermission('INVENTORY_TRANSFER'), rawMaterialsController.receiveTransfer);
  router.get('/adjustments', requirePermission('INVENTORY_READ'), rawMaterialsController.listAdjustments);
  router.post('/adjustments', requirePermission('INVENTORY_ADJUST_REQUEST'), rawMaterialsController.createAdjustment);
  router.post('/adjustments/:id/approve', requirePermission('INVENTORY_ADJUST_APPROVE'), rawMaterialsController.approveAdjustment);
  router.get('/counts', requirePermission('INVENTORY_READ'), rawMaterialsController.listCounts);
  router.post('/counts', requirePermission('INVENTORY_COUNT_EXECUTE'), rawMaterialsController.createCount);
  router.post('/counts/:id/reconcile', requirePermission('INVENTORY_COUNT_APPROVE'), rawMaterialsController.reconcileCount);
  router.get('/supplier-returns', requirePermission('PROCUREMENT_READ'), rawMaterialsController.listSupplierReturns);
  router.post('/supplier-returns', requirePermission('RAW_MATERIALS_WRITE'), rawMaterialsController.createSupplierReturn);
  router.post('/supplier-returns/:id/dispatch', requirePermission('RAW_MATERIALS_WRITE'), rawMaterialsController.dispatchSupplierReturn);
  router.get('/:id/planning-snapshot', requirePermission('INVENTORY_READ'), rawMaterialsController.planningSnapshot);
  router.get('/:id', requirePermission('INVENTORY_READ'), rawMaterialsController.getOne);
  router.post('/', requirePermission('RAW_MATERIALS_WRITE'), rawMaterialsController.create);
  router.patch('/:id', requirePermission('RAW_MATERIALS_WRITE'), rawMaterialsController.update);

  return router;
}
