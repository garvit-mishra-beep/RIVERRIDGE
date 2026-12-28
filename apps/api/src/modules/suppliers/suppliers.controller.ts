import { Request, Response, NextFunction } from 'express';
import { createErrorResponse } from '@riverridge/utilities';
import {
  createSupplierSchema,
  updateSupplierSchema,
  upsertSupplierMaterialSchema,
} from '@riverridge/validation';
import { suppliersService } from './suppliers.service';

function jsonOk(res: Response, data: unknown, status = 200) {
  const safe = JSON.parse(JSON.stringify(data, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)));
  res.status(status).json({ success: true, data: safe });
}

function handleErr(err: unknown, res: Response, next: NextFunction): void {
  const e = err as { statusCode?: number; code?: string; message?: string };
  if (e?.statusCode && e?.code) {
    res.status(e.statusCode).json(createErrorResponse(e.code, e.message || 'Supplier operation failed.'));
    return;
  }
  next(err);
}

export class SuppliersController {
  async list(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await suppliersService.listSuppliers({
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 25,
        search: req.query.search as string | undefined,
        status: req.query.status as string | undefined,
      });
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getOne(req: Request, res: Response, next: NextFunction) {
    try {
      const perms = (req as any).worker?.permissions ?? [];
      const includePricing = perms.includes('ACQUISITION_COST_READ') || perms.includes('SYSTEM_ADMIN');
      const data = await suppliersService.getSupplier(String(req.params.id), includePricing);
      jsonOk(res, data);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async create(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createSupplierSchema.parse(req.body);
      const data = await suppliersService.createSupplier(parsed);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async update(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = updateSupplierSchema.parse(req.body);
      const data = await suppliersService.updateSupplier(String(req.params.id), parsed);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async remove(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await suppliersService.deleteSupplier(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async upsertMaterial(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = upsertSupplierMaterialSchema.parse(req.body);
      const data = await suppliersService.upsertSupplierMaterial(String(req.params.id), parsed);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const suppliersController = new SuppliersController();
