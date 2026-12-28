import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { inventoryController } from './inventory.controller';

export function createInventoryRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  // Overview & Stock Queries
  router.get('/overview', requirePermission('INVENTORY_READ'), inventoryController.getOverview);
  router.get('/stock', requirePermission('INVENTORY_READ'), inventoryController.listStock);
  router.get('/stock/:id', requirePermission('INVENTORY_READ'), inventoryController.getSkuDetail);
  router.patch('/stock/:stockId/threshold', requirePermission('INVENTORY_TRANSFER'), inventoryController.updateThreshold);

  // 3-Pool Transfers & Reallocation Approvals
  router.post('/pools/transfer', requirePermission('INVENTORY_TRANSFER'), inventoryController.transferBetweenPools);
  router.get('/reallocations', requirePermission('INVENTORY_READ'), inventoryController.listPoolReallocations);
  router.post(
    '/reallocations/:id/approve',
    requirePermission('INVENTORY_ADJUST_APPROVE'),
    inventoryController.approvePoolReallocation
  );
  router.post(
    '/reallocations/:id/reject',
    requirePermission('INVENTORY_ADJUST_APPROVE'),
    inventoryController.rejectPoolReallocation
  );

  // Inter-Warehouse Transfers
  router.get('/transfers', requirePermission('INVENTORY_READ'), inventoryController.listTransfers);
  router.get('/transfers/:id', requirePermission('INVENTORY_READ'), inventoryController.getTransfer);
  router.post('/transfers', requirePermission('INVENTORY_TRANSFER'), inventoryController.createTransfer);
  router.post('/transfers/:id/submit', requirePermission('INVENTORY_TRANSFER'), inventoryController.submitTransfer);
  router.post('/transfers/:id/approve', requirePermission('INVENTORY_TRANSFER'), inventoryController.approveTransfer);
  router.post('/transfers/:id/dispatch', requirePermission('INVENTORY_TRANSFER'), inventoryController.dispatchTransfer);
  router.post('/transfers/:id/receive', requirePermission('INVENTORY_TRANSFER'), inventoryController.receiveTransfer);
  router.post('/transfers/:id/cancel', requirePermission('INVENTORY_TRANSFER'), inventoryController.cancelTransfer);

  // Adjustments & Quarantine / Non-Saleable Disposition
  router.get('/adjustments', requirePermission('INVENTORY_READ'), inventoryController.listAdjustments);
  router.post('/adjustments', inventoryController.requestAdjustment);
  router.post(
    '/adjustments/:id/approve',
    requirePermission('INVENTORY_ADJUST_APPROVE'),
    inventoryController.approveAdjustment
  );
  router.post(
    '/adjustments/:id/reject',
    requirePermission('INVENTORY_ADJUST_APPROVE'),
    inventoryController.rejectAdjustment
  );
  router.post(
    '/adjustments/:id/reverse',
    requirePermission('INVENTORY_ADJUST_APPROVE'),
    inventoryController.reverseAdjustment
  );

  // Physical & Cycle Stock Counts
  router.get('/counts', requirePermission('INVENTORY_READ'), inventoryController.listCounts);
  router.get('/counts/:id', requirePermission('INVENTORY_READ'), inventoryController.getCount);
  router.post('/counts', requirePermission('INVENTORY_COUNT_EXECUTE'), inventoryController.createCount);
  router.post('/counts/:id/items', requirePermission('INVENTORY_COUNT_EXECUTE'), inventoryController.recordCountItems);
  router.post('/counts/:id/submit', requirePermission('INVENTORY_COUNT_EXECUTE'), inventoryController.submitCount);
  router.post('/counts/:id/approve', requirePermission('INVENTORY_COUNT_APPROVE'), inventoryController.approveCount);

  // Ledger, Reservations, Alerts & Reports
  router.get('/movements', requirePermission('INVENTORY_READ'), inventoryController.listMovements);
  router.get('/reservations', requirePermission('INVENTORY_READ'), inventoryController.listReservations);
  router.get('/alerts', requirePermission('INVENTORY_READ'), inventoryController.listAlerts);
  router.get('/reports', requirePermission('INVENTORY_REPORTS_READ'), inventoryController.getReports);

  return router;
}

export function createWarehouseRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  router.get('/', requirePermission('INVENTORY_READ'), inventoryController.listWarehouses);
  router.get('/:id', requirePermission('INVENTORY_READ'), inventoryController.getWarehouse);
  router.post('/', requirePermission('WAREHOUSE_MANAGE'), inventoryController.createWarehouse);
  router.patch('/:id', requirePermission('WAREHOUSE_MANAGE'), inventoryController.updateWarehouse);
  router.post('/:id/zones', requirePermission('WAREHOUSE_MANAGE'), inventoryController.createStorageZone);
  router.patch('/zones/:zoneId', requirePermission('WAREHOUSE_MANAGE'), inventoryController.updateStorageZone);

  return router;
}
