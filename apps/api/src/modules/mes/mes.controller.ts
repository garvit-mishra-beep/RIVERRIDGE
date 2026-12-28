import { Request, Response, NextFunction } from 'express';
import {
  assignMachineSchema,
  assignWorkforceSchema,
  createBundleSchema,
  createCuttingRecordSchema,
  createFgReceiptSchema,
  createMaintenanceSchema,
  createMesInspectionSchema,
  createPackagingSchema,
  createProductionBatchSchema,
  createProductionExceptionSchema,
  createRemnantSchema,
  executeReworkSchema,
  issueMaterialSchema,
  mergeBundlesSchema,
  recordDowntimeSchema,
  recordMaterialConsumptionSchema,
  reinspectReworkSchema,
  returnUnusedMaterialSchema,
  splitBundleSchema,
  wipTransferSchema,
  workOrderOutputSchema,
} from '@riverridge/validation';
import { mesCoreService } from './mes-core.service';
import { mesMaterialsService } from './mes-materials.service';
import { mesResourcesService } from './mes-resources.service';
import { mesQualityReceiptService } from './mes-quality-receipt.service';

function jsonOk(res: Response, data: unknown, status = 200) {
  const safe = JSON.parse(JSON.stringify(data, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)));
  res.status(status).json({ success: true, data: safe });
}

function handleErr(err: unknown, res: Response, next: NextFunction) {
  const e = err as { statusCode?: number; code?: string; message?: string; issues?: unknown };
  if (e?.issues) {
    res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid request payload.', details: e.issues } });
    return;
  }
  if (e?.statusCode) {
    res.status(e.statusCode).json({ success: false, error: { code: e.code ?? 'MES_ERROR', message: e.message ?? 'Manufacturing error' } });
    return;
  }
  next(err);
}

export class MesController {
  async dashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const perms = (req as any).worker?.permissions ?? [];
      const includeCosts = perms.includes('MANUFACTURING_COST_READ') || perms.includes('SYSTEM_ADMIN');
      const data = await mesCoreService.getDashboard(includeCosts);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listOrders(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ success: true, data: await mesCoreService.listProductionOrders() });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async readiness(req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ success: true, data: await mesCoreService.checkProductionReadiness(String(req.params.id)) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async startOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await mesCoreService.startProductionOrder(String(req.params.id), (req as any).worker!.id);
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async closeOrder(req: Request, res: Response, next: NextFunction) {
    try {
      const warehouseId = String(req.body?.warehouseId ?? '');
      if (!warehouseId) {
        res.status(400).json({ success: false, error: { code: 'WAREHOUSE_REQUIRED', message: 'warehouseId is required to close order.' } });
        return;
      }
      const data = await mesCoreService.closeProductionOrder(String(req.params.id), warehouseId, (req as any).worker!.id);
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listBatches(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ success: true, data: await mesCoreService.listBatches() });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createBatch(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createProductionBatchSchema.parse(req.body);
      const data = await mesCoreService.createProductionBatch(input, (req as any).worker!.id);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getBatch(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await mesCoreService.getBatchDetail(String(req.params.id)));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async generateWorkOrders(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json({ success: true, data: await mesCoreService.generateWorkOrders(String(req.params.id)) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listWorkOrders(req: Request, res: Response, next: NextFunction) {
    try {
      const batchId = req.query.batchId ? String(req.query.batchId) : undefined;
      res.json({ success: true, data: await mesCoreService.listWorkOrders(batchId) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async startWorkOrder(req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ success: true, data: await mesCoreService.startWorkOrder(String(req.params.id)) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async pauseWorkOrder(req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ success: true, data: await mesCoreService.pauseWorkOrder(String(req.params.id)) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async resumeWorkOrder(req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ success: true, data: await mesCoreService.resumeWorkOrder(String(req.params.id)) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async recordWorkOrderOutput(req: Request, res: Response, next: NextFunction) {
    try {
      const input = workOrderOutputSchema.parse(req.body);
      res.json({ success: true, data: await mesCoreService.recordWorkOrderOutput(String(req.params.id), input) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async transferWip(req: Request, res: Response, next: NextFunction) {
    try {
      const input = wipTransferSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesCoreService.transferWip(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listMaterialIssues(req: Request, res: Response, next: NextFunction) {
    try {
      const poId = req.query.productionOrderId ? String(req.query.productionOrderId) : undefined;
      res.json({ success: true, data: await mesMaterialsService.listMaterialIssues(poId) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async issueMaterial(req: Request, res: Response, next: NextFunction) {
    try {
      const input = issueMaterialSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesMaterialsService.issueMaterial(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async recordConsumption(req: Request, res: Response, next: NextFunction) {
    try {
      const input = recordMaterialConsumptionSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesMaterialsService.recordConsumption(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async returnMaterial(req: Request, res: Response, next: NextFunction) {
    try {
      const input = returnUnusedMaterialSchema.parse(req.body);
      res.json({ success: true, data: await mesMaterialsService.returnUnusedMaterial(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createCutting(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createCuttingRecordSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesMaterialsService.createCuttingRecord(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listBundles(req: Request, res: Response, next: NextFunction) {
    try {
      const batchId = req.query.manufacturingBatchId ? String(req.query.manufacturingBatchId) : undefined;
      res.json({ success: true, data: await mesMaterialsService.listBundles(batchId) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createBundle(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createBundleSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesMaterialsService.createBundle(input) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async splitBundle(req: Request, res: Response, next: NextFunction) {
    try {
      const input = splitBundleSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesMaterialsService.splitBundle(String(req.params.id), input.splitQuantity, input.locationCode) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async mergeBundles(req: Request, res: Response, next: NextFunction) {
    try {
      const input = mergeBundlesSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesMaterialsService.mergeBundles(input.bundleIds, input.locationCode) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createRemnant(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createRemnantSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesMaterialsService.createRemnant(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listWorkforce(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ success: true, data: await mesResourcesService.listWorkforce() });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async assignWorkforce(req: Request, res: Response, next: NextFunction) {
    try {
      const input = assignWorkforceSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesResourcesService.assignWorkforce(input) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listMachines(_req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ success: true, data: await mesResourcesService.listMachines() });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async assignMachine(req: Request, res: Response, next: NextFunction) {
    try {
      const input = assignMachineSchema.parse(req.body);
      res.json({ success: true, data: await mesResourcesService.assignMachine(input) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async recordDowntime(req: Request, res: Response, next: NextFunction) {
    try {
      const input = recordDowntimeSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesResourcesService.recordDowntime(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createMaintenance(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createMaintenanceSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesResourcesService.createMaintenance(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async completeMaintenance(req: Request, res: Response, next: NextFunction) {
    try {
      res.json({ success: true, data: await mesResourcesService.completeMaintenance(String(req.params.id), (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createException(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createProductionExceptionSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesCoreService.createException(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createInspection(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createMesInspectionSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesQualityReceiptService.createInspection(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async executeRework(req: Request, res: Response, next: NextFunction) {
    try {
      const input = executeReworkSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesQualityReceiptService.executeRework(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async reinspectRework(req: Request, res: Response, next: NextFunction) {
    try {
      const input = reinspectReworkSchema.parse(req.body);
      res.json({ success: true, data: await mesQualityReceiptService.reinspectRework(String(req.params.id), input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createPackaging(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createPackagingSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesQualityReceiptService.createPackaging(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async receiveFinishedGoods(req: Request, res: Response, next: NextFunction) {
    try {
      const input = createFgReceiptSchema.parse(req.body);
      res.status(201).json({ success: true, data: await mesQualityReceiptService.receiveFinishedGoods(input, (req as any).worker!.id) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async calculateCost(req: Request, res: Response, next: NextFunction) {
    try {
      res.status(201).json({ success: true, data: await mesQualityReceiptService.calculateBatchCost(String(req.params.id)) });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async batchTraceability(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await mesQualityReceiptService.getBatchTraceability(String(req.params.id)));
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const mesController = new MesController();
