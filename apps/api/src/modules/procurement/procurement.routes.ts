import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { procurementController } from './procurement.controller';

export function createProcurementRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  router.get('/dashboard', requirePermission('PROCUREMENT_READ'), procurementController.dashboard);

  router.get('/requisitions', requirePermission('PROCUREMENT_READ'), procurementController.listRequisitions);
  router.post('/requisitions', requirePermission('PROCUREMENT_WRITE'), procurementController.createRequisition);
  router.post('/requisitions/:id/submit', requirePermission('PROCUREMENT_WRITE'), procurementController.submitRequisition);
  router.post('/requisitions/:id/approve', requirePermission('PROCUREMENT_APPROVE'), procurementController.approveRequisition);
  router.post('/requisitions/:id/reject', requirePermission('PROCUREMENT_APPROVE'), procurementController.rejectRequisition);

  router.get('/rfqs', requirePermission('PROCUREMENT_READ'), procurementController.listRfqs);
  router.post('/rfqs', requirePermission('PROCUREMENT_WRITE'), procurementController.createRfq);

  router.get('/quotations', requirePermission('PROCUREMENT_READ'), procurementController.listQuotations);
  router.post('/quotations', requirePermission('PROCUREMENT_WRITE'), procurementController.createQuotation);
  router.get('/quotations/compare', requirePermission('PROCUREMENT_READ'), procurementController.compareQuotations);

  router.get('/purchase-orders', requirePermission('PROCUREMENT_READ'), procurementController.listPOs);
  router.get('/purchase-orders/:id', requirePermission('PROCUREMENT_READ'), procurementController.getPO);
  router.post('/purchase-orders', requirePermission('PROCUREMENT_WRITE'), procurementController.createPO);
  router.post('/purchase-orders/:id/submit', requirePermission('PROCUREMENT_WRITE'), procurementController.submitPO);
  router.post('/purchase-orders/:id/approve', requirePermission('PROCUREMENT_APPROVE'), procurementController.approvePO);
  router.patch('/purchase-orders/:id/amend', requirePermission('PROCUREMENT_APPROVE'), procurementController.amendPO);
  router.post('/purchase-orders/:id/cancel', requirePermission('PROCUREMENT_APPROVE'), procurementController.cancelPO);

  router.get('/receipts', requirePermission('PROCUREMENT_READ'), procurementController.listReceipts);
  router.post('/purchase-orders/:poId/receive', requirePermission('PROCUREMENT_WRITE'), procurementController.createReceipt);

  router.get('/inspections', requirePermission('QUALITY_READ'), procurementController.listPendingInspections);
  router.post('/inspections/batches/:batchId', requirePermission('QUALITY_APPROVE'), procurementController.inspectBatch);

  router.get('/invoices', requirePermission('ACQUISITION_COST_READ'), procurementController.listInvoices);
  router.post('/invoices', requirePermission('PROCUREMENT_WRITE'), procurementController.createInvoice);
  router.post('/invoices/:id/approve', requirePermission('SUPPLIER_INVOICE_APPROVE'), procurementController.approveInvoice);
  router.post('/invoices/:id/pay', requirePermission('SUPPLIER_PAYMENT_EXECUTE'), procurementController.executePayment);

  return router;
}
