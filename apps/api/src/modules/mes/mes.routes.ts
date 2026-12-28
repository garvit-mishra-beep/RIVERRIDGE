import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { mesController } from './mes.controller';

export function createMesRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  // Dashboard & Production Orders
  router.get('/dashboard', requirePermission('MANUFACTURING_READ'), mesController.dashboard);
  router.get('/orders', requirePermission('MANUFACTURING_READ'), mesController.listOrders);
  router.get('/orders/:id/readiness', requirePermission('MANUFACTURING_READ'), mesController.readiness);
  router.post('/orders/:id/start', requirePermission('MANUFACTURING_START'), mesController.startOrder);
  router.post('/orders/:id/close', requirePermission('MANUFACTURING_CLOSE'), mesController.closeOrder);

  // Production Batches & Work Orders
  router.get('/batches', requirePermission('MANUFACTURING_READ'), mesController.listBatches);
  router.post('/batches', requirePermission('MANUFACTURING_WRITE'), mesController.createBatch);
  router.get('/batches/:id', requirePermission('MANUFACTURING_READ'), mesController.getBatch);
  router.post('/batches/:id/work-orders', requirePermission('MANUFACTURING_WRITE'), mesController.generateWorkOrders);
  router.get('/batches/:id/traceability', requirePermission('MANUFACTURING_READ'), mesController.batchTraceability);
  router.post('/batches/:id/cost', requirePermission('MANUFACTURING_COST_READ'), mesController.calculateCost);

  router.get('/work-orders', requirePermission('MANUFACTURING_READ'), mesController.listWorkOrders);
  router.post('/work-orders/:id/start', requirePermission('MANUFACTURING_WRITE'), mesController.startWorkOrder);
  router.post('/work-orders/:id/pause', requirePermission('MANUFACTURING_WRITE'), mesController.pauseWorkOrder);
  router.post('/work-orders/:id/resume', requirePermission('MANUFACTURING_WRITE'), mesController.resumeWorkOrder);
  router.post('/work-orders/:id/output', requirePermission('MANUFACTURING_WRITE'), mesController.recordWorkOrderOutput);
  router.post('/wip/transfer', requirePermission('MANUFACTURING_WRITE'), mesController.transferWip);

  // Materials, Cutting, Bundles & Remnants
  router.get('/materials/issues', requirePermission('MANUFACTURING_READ'), mesController.listMaterialIssues);
  router.post('/materials/issue', requirePermission('MANUFACTURING_ISSUE'), mesController.issueMaterial);
  router.post('/materials/consume', requirePermission('MANUFACTURING_WRITE'), mesController.recordConsumption);
  router.post('/materials/return', requirePermission('MANUFACTURING_ISSUE'), mesController.returnMaterial);
  router.post('/cutting', requirePermission('MANUFACTURING_CUTTING'), mesController.createCutting);
  router.get('/bundles', requirePermission('MANUFACTURING_READ'), mesController.listBundles);
  router.post('/bundles', requirePermission('MANUFACTURING_CUTTING'), mesController.createBundle);
  router.post('/bundles/:id/split', requirePermission('MANUFACTURING_CUTTING'), mesController.splitBundle);
  router.post('/bundles/merge', requirePermission('MANUFACTURING_CUTTING'), mesController.mergeBundles);
  router.post('/remnants', requirePermission('MANUFACTURING_CUTTING'), mesController.createRemnant);

  // Workforce, Machines, Downtime, Maintenance & Exceptions
  router.get('/workforce', requirePermission('MANUFACTURING_READ'), mesController.listWorkforce);
  router.post('/workforce/assign', requirePermission('WORKFORCE_MANAGE'), mesController.assignWorkforce);
  router.get('/machines', requirePermission('MANUFACTURING_READ'), mesController.listMachines);
  router.post('/machines/assign', requirePermission('MACHINE_MANAGE'), mesController.assignMachine);
  router.post('/machines/downtime', requirePermission('MACHINE_MANAGE'), mesController.recordDowntime);
  router.post('/machines/maintenance', requirePermission('MACHINE_MANAGE'), mesController.createMaintenance);
  router.post('/machines/maintenance/:id/complete', requirePermission('MACHINE_MANAGE'), mesController.completeMaintenance);
  router.post('/exceptions', requirePermission('MANUFACTURING_WRITE'), mesController.createException);

  // Quality Inspections, Rework, Packaging & Finished Goods Receipts
  router.post('/quality/inspections', requirePermission('QUALITY_APPROVE'), mesController.createInspection);
  router.post('/quality/rework', requirePermission('MANUFACTURING_REWORK'), mesController.executeRework);
  router.post('/quality/rework/:id/reinspect', requirePermission('QUALITY_APPROVE'), mesController.reinspectRework);
  router.post('/packaging', requirePermission('MANUFACTURING_WRITE'), mesController.createPackaging);
  router.post('/receipts', requirePermission('MANUFACTURING_RECEIPT'), mesController.receiveFinishedGoods);

  return router;
}
