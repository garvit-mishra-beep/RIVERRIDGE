import { Request, Response, NextFunction } from 'express';
import { createErrorResponse } from '@riverridge/utilities';
import {
  createMaterialAdjustmentSchema,
  createMaterialCountSchema,
  createMaterialReservationSchema,
  createMaterialTransferSchema,
  createRawMaterialSchema,
  createSupplierReturnSchema,
  receiveMaterialTransferSchema,
  submitMaterialCountSchema,
  updateRawMaterialSchema,
} from '@riverridge/validation';
import { rawMaterialsService } from './raw-materials.service';
import { materialCoreService } from './material-core.service';

function jsonOk(res: Response, data: unknown, status = 200) {
  const safe = JSON.parse(JSON.stringify(data, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)));
  res.status(status).json({ success: true, data: safe });
}

function handleErr(err: unknown, res: Response, next: NextFunction): void {
  const e = err as { statusCode?: number; code?: string; message?: string };
  if (e?.statusCode && e?.code) {
    res.status(e.statusCode).json(createErrorResponse(e.code, e.message || 'Raw material operation failed.'));
    return;
  }
  next(err);
}

export class RawMaterialsController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const perms = (req as any).worker?.permissions ?? [];
      const includeCost = perms.includes('ACQUISITION_COST_READ') || perms.includes('SYSTEM_ADMIN');
      const data = await rawMaterialsService.listMaterials({
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 25,
        category: req.query.category as string | undefined,
        search: req.query.search as string | undefined,
        includeCost,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getOne(req: Request, res: Response, next: NextFunction) {
    try {
      const perms = (req as any).worker?.permissions ?? [];
      const includeCost = perms.includes('ACQUISITION_COST_READ') || perms.includes('SYSTEM_ADMIN');
      const data = await rawMaterialsService.getMaterial(String(req.params.id), includeCost);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createRawMaterialSchema.parse(req.body);
      const data = await rawMaterialsService.createMaterial(parsed);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = updateRawMaterialSchema.parse(req.body);
      const data = await rawMaterialsService.updateMaterial(String(req.params.id), parsed);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listBatches(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await rawMaterialsService.listBatches({
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 25,
        materialId: req.query.materialId as string | undefined,
        status: req.query.status as string | undefined,
        search: req.query.search as string | undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listRolls(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await rawMaterialsService.listRolls({
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 25,
        dyeLot: req.query.dyeLot as string | undefined,
        qualityStatus: req.query.qualityStatus as string | undefined,
        search: req.query.search as string | undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async lookupRoll(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await rawMaterialsService.lookupRollByCode(String(req.params.rollCode));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listDyeLots(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await rawMaterialsService.listDyeLots();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listMovements(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await rawMaterialsService.listMovements({
        materialId: req.query.materialId as string | undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 50,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listReservations(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await rawMaterialsService.listReservations();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async reserve(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createMaterialReservationSchema.parse(req.body);
      const workerId = (req as any).worker.id;
      const data = await rawMaterialsService.reserveMaterial(parsed, workerId);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async releaseReservation(req: Request, res: Response, next: NextFunction) {
    try {
      const workerId = (req as any).worker.id;
      const warehouseId = String(req.body?.warehouseId || '');
      const data = await rawMaterialsService.releaseReservation(String(req.params.id), warehouseId, workerId);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listTransfers(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await rawMaterialsService.listTransfers();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createTransfer(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createMaterialTransferSchema.parse(req.body);
      const workerId = (req as any).worker.id;
      const data = await rawMaterialsService.createAndDispatchTransfer(parsed, workerId);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async receiveTransfer(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = receiveMaterialTransferSchema.parse(req.body);
      const workerId = (req as any).worker.id;
      const data = await rawMaterialsService.receiveTransfer(String(req.params.id), parsed, workerId);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listAdjustments(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await rawMaterialsService.listAdjustments();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createAdjustment(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createMaterialAdjustmentSchema.parse(req.body);
      const workerId = (req as any).worker.id;
      const data = await rawMaterialsService.createAdjustment(parsed, workerId);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveAdjustment(req: Request, res: Response, next: NextFunction) {
    try {
      const workerId = (req as any).worker.id;
      const data = await rawMaterialsService.approveAdjustment(String(req.params.id), workerId);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listCounts(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await rawMaterialsService.listCounts();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createCount(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createMaterialCountSchema.parse(req.body);
      const workerId = (req as any).worker.id;
      const data = await rawMaterialsService.createCount(parsed, workerId);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async reconcileCount(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = submitMaterialCountSchema.parse(req.body);
      const workerId = (req as any).worker.id;
      const data = await rawMaterialsService.reconcileCount(String(req.params.id), parsed, workerId);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listSupplierReturns(_req: Request, res: Response, next: NextFunction) {
    try {
      const data = await rawMaterialsService.listSupplierReturns();
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createSupplierReturn(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createSupplierReturnSchema.parse(req.body);
      const workerId = (req as any).worker.id;
      const data = await rawMaterialsService.createSupplierReturn(parsed, workerId);
      jsonOk(res, data, 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async dispatchSupplierReturn(req: Request, res: Response, next: NextFunction) {
    try {
      const workerId = (req as any).worker.id;
      const warehouseId = String(req.body?.warehouseId || '');
      const data = await rawMaterialsService.dispatchSupplierReturn(String(req.params.id), warehouseId, workerId);
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async planningSnapshot(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await materialCoreService.getMaterialPlanningSnapshot(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const rawMaterialsController = new RawMaterialsController();
