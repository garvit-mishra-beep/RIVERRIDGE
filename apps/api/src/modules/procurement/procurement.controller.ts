import { Request, Response, NextFunction } from 'express';
import { createErrorResponse } from '@riverridge/utilities';
import {
  amendPurchaseOrderSchema,
  createGoodsReceiptSchema,
  createPurchaseOrderSchema,
  createQuotationSchema,
  createRequisitionSchema,
  createRfqSchema,
  createSupplierInvoiceSchema,
  createSupplierPaymentSchema,
  inspectMaterialBatchSchema,
  rejectRequisitionSchema,
} from '@riverridge/validation';
import { procurementService } from './procurement.service';

function jsonOk(res: Response, data: unknown, status = 200) {
  const safe = JSON.parse(JSON.stringify(data, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)));
  res.status(status).json({ success: true, data: safe });
}

function handleErr(err: unknown, res: Response, next: NextFunction): void {
  const e = err as { statusCode?: number; code?: string; message?: string };
  if (e?.statusCode && e?.code) {
    res.status(e.statusCode).json(createErrorResponse(e.code, e.message || 'Procurement operation failed.'));
    return;
  }
  next(err);
}

export class ProcurementController {
  async dashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const perms = (req as any).worker?.permissions ?? [];
      const includeFinancials = perms.includes('ACQUISITION_COST_READ') || perms.includes('FINANCE_READ') || perms.includes('SYSTEM_ADMIN');
      const data = await procurementService.getDashboardSummary(includeFinancials);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listRequisitions(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.listRequisitions();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createRequisition(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createRequisitionSchema.parse(req.body);
      const data = await procurementService.createRequisition(parsed, (req as any).worker.id);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async submitRequisition(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.submitRequisition(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveRequisition(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.approveRequisition(String(req.params.id), (req as any).worker.id);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async rejectRequisition(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = rejectRequisitionSchema.parse(req.body);
      const data = await procurementService.rejectRequisition(String(req.params.id), parsed.reason);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listRfqs(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.listRfqs();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createRfq(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createRfqSchema.parse(req.body);
      const data = await procurementService.createRfq(parsed, (req as any).worker.id);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listQuotations(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.listQuotations({
        rfqId: req.query.rfqId as string | undefined,
        materialId: req.query.materialId as string | undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createQuotation(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createQuotationSchema.parse(req.body);
      const data = await procurementService.createQuotation(parsed);
      jsonOk(res, data, 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async compareQuotations(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.compareQuotations({
        rfqId: req.query.rfqId as string | undefined,
        materialId: req.query.materialId as string | undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listPOs(req: Request, res: Response, next: NextFunction) {
    try {
      const perms = (req as any).worker?.permissions ?? [];
      const includeFinancials = perms.includes('ACQUISITION_COST_READ') || perms.includes('FINANCE_READ') || perms.includes('SYSTEM_ADMIN');
      const data = await procurementService.listPurchaseOrders({
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 25,
        status: req.query.status as string | undefined,
        search: req.query.search as string | undefined,
        includeFinancials,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getPO(req: Request, res: Response, next: NextFunction) {
    try {
      const perms = (req as any).worker?.permissions ?? [];
      const includeFinancials = perms.includes('ACQUISITION_COST_READ') || perms.includes('FINANCE_READ') || perms.includes('SYSTEM_ADMIN');
      const data = await procurementService.getPurchaseOrder(String(req.params.id), includeFinancials);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createPO(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createPurchaseOrderSchema.parse(req.body);
      const data = await procurementService.createPurchaseOrder(parsed, (req as any).worker.id);
      jsonOk(res, data, 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async submitPO(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.submitPurchaseOrder(String(req.params.id));
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approvePO(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.approvePurchaseOrder(String(req.params.id), (req as any).worker.id);
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async amendPO(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = amendPurchaseOrderSchema.parse(req.body);
      const data = await procurementService.amendPurchaseOrder(String(req.params.id), parsed);
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async cancelPO(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.cancelPurchaseOrder(String(req.params.id));
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listReceipts(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.listGoodsReceipts();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createReceipt(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createGoodsReceiptSchema.parse(req.body);
      const data = await procurementService.createGoodsReceipt(String(req.params.poId), parsed, (req as any).worker.id);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listPendingInspections(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.listPendingInspections();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async inspectBatch(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = inspectMaterialBatchSchema.parse(req.body);
      const data = await procurementService.inspectBatch(String(req.params.batchId), parsed, (req as any).worker.id);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listInvoices(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.listInvoices();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createSupplierInvoiceSchema.parse(req.body);
      const data = await procurementService.createInvoice(parsed);
      jsonOk(res, data, 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveInvoice(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await procurementService.approveInvoice(String(req.params.id), (req as any).worker.id);
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async executePayment(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createSupplierPaymentSchema.parse(req.body);
      const data = await procurementService.executePayment(String(req.params.id), parsed, (req as any).worker.id);
      jsonOk(res, data, 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const procurementController = new ProcurementController();
