import { Request, Response, NextFunction } from 'express';
import { createErrorResponse } from '@riverridge/utilities';
import {
  createStockAdjustmentSchema,
  createStockCountSchema,
  createStockTransferSchema,
  createStorageZoneSchema,
  createWarehouseSchema,
  poolTransferSchema,
  receiveStockTransferSchema,
  recordStockCountItemsSchema,
  rejectRequestSchema,
  updateStorageZoneSchema,
  updateThresholdSchema,
  updateWarehouseSchema,
} from '@riverridge/validation';
import { inventoryCoreService } from './inventory-core.service';
import { warehouseService } from './warehouse.service';
import { stockTransferService } from './stock-transfer.service';
import { stockAdjustmentService } from './stock-adjustment.service';
import { stockCountService } from './stock-count.service';

function handleErr(err: unknown, res: Response, next: NextFunction): void {
  const e = err as { statusCode?: number; code?: string; message?: string };
  if (e?.statusCode && e?.code) {
    res.status(e.statusCode).json(createErrorResponse(e.code, e.message || 'Inventory operation failed.'));
    return;
  }
  next(err);
}

export class InventoryController {
  async getOverview(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await inventoryCoreService.getOverview();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listStock(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await inventoryCoreService.listStockPositions({
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 25,
        search: req.query.search as string | undefined,
        warehouseId: req.query.warehouseId as string | undefined,
        pool: req.query.pool as 'ONLINE' | 'WHOLESALE' | 'SHARED' | undefined,
        stockState: req.query.stockState as any,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getSkuDetail(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await inventoryCoreService.getSkuDetail(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async updateThreshold(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = updateThresholdSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await inventoryCoreService.updateThreshold(req.worker!.id, String(req.params.stockId), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async transferBetweenPools(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = poolTransferSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await inventoryCoreService.transferBetweenPools(req.worker!.id, parsed.data);
      res.status(data.mode === 'APPROVAL_REQUEST' ? 202 : 200).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listPoolReallocations(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await inventoryCoreService.listPoolReallocations(req.query.status as string | undefined);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approvePoolReallocation(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await inventoryCoreService.approvePoolReallocation(req.worker!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async rejectPoolReallocation(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = rejectRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await inventoryCoreService.rejectPoolReallocation(
        req.worker!.id,
        String(req.params.id),
        parsed.data.rejectionReason
      );
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  // Warehouses & Zones
  async listWarehouses(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await warehouseService.listWarehouses();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getWarehouse(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await warehouseService.getWarehouse(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createWarehouse(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createWarehouseSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await warehouseService.createWarehouse(req.worker!.id, parsed.data);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async updateWarehouse(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = updateWarehouseSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await warehouseService.updateWarehouse(req.worker!.id, String(req.params.id), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createStorageZone(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createStorageZoneSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await warehouseService.createStorageZone(req.worker!.id, String(req.params.id), parsed.data);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async updateStorageZone(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = updateStorageZoneSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await warehouseService.updateStorageZone(req.worker!.id, String(req.params.zoneId), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  // Transfers
  async listTransfers(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockTransferService.listTransfers(req.query.status as string | undefined);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getTransfer(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockTransferService.getTransfer(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createTransfer(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createStockTransferSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await stockTransferService.createTransfer(req.worker!.id, parsed.data);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async submitTransfer(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockTransferService.submitTransfer(req.worker!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveTransfer(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockTransferService.approveTransfer(req.worker!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async dispatchTransfer(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockTransferService.dispatchTransfer(req.worker!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async receiveTransfer(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = receiveStockTransferSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await stockTransferService.receiveTransfer(req.worker!.id, String(req.params.id), parsed.data);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async cancelTransfer(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockTransferService.cancelTransfer(req.worker!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  // Adjustments & Quarantine
  async listAdjustments(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockAdjustmentService.listAdjustments(req.query.status as string | undefined);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async requestAdjustment(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createStockAdjustmentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const isQuarantineType = ['QUARANTINE_MOVE', 'DAMAGE_WRITE_OFF', 'REJECT_WRITE_OFF', 'QC_RELEASE', 'SCRAP'].includes(
        parsed.data.adjustmentType
      );
      const perms = req.worker!.permissions || [];
      if (isQuarantineType) {
        if (!perms.includes('INVENTORY_QUARANTINE_MANAGE') && !perms.includes('INVENTORY_ADJUST_REQUEST') && !perms.includes('QUALITY_APPROVE')) {
          res.status(403).json(createErrorResponse('ERR_FORBIDDEN', 'Missing permission for quarantine/disposition action.'));
          return;
        }
      } else if (!perms.includes('INVENTORY_ADJUST_REQUEST') && !perms.includes('INVENTORY_ADJUST_APPROVE')) {
        res.status(403).json(createErrorResponse('ERR_FORBIDDEN', 'Missing INVENTORY_ADJUST_REQUEST permission.'));
        return;
      }
      const data = await stockAdjustmentService.requestAdjustment(req.worker!.id, parsed.data);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveAdjustment(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockAdjustmentService.approveAdjustment(
        req.worker!.id,
        String(req.params.id),
        req.worker!.permissions || []
      );
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async rejectAdjustment(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = rejectRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await stockAdjustmentService.rejectAdjustment(
        req.worker!.id,
        String(req.params.id),
        parsed.data.rejectionReason
      );
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async reverseAdjustment(req: Request, res: Response, next: NextFunction) {
    try {
      const reason = typeof req.body?.reason === 'string' && req.body.reason.trim().length >= 3
        ? req.body.reason.trim()
        : 'Manual compensating reversal';
      const data = await stockAdjustmentService.reverseAdjustment(req.worker!.id, String(req.params.id), reason);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  // Physical & Cycle Counts
  async listCounts(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockCountService.listCounts(req.query.status as string | undefined);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getCount(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockCountService.getCount(String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createCount(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createStockCountSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await stockCountService.createCount(req.worker!.id, parsed.data);
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async recordCountItems(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = recordStockCountItemsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(createErrorResponse('ERR_VALIDATION', parsed.error.issues[0]?.message || 'Invalid input'));
        return;
      }
      const data = await stockCountService.recordItems(req.worker!.id, String(req.params.id), parsed.data.items);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async submitCount(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockCountService.submitCount(req.worker!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveCount(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await stockCountService.approveCount(req.worker!.id, String(req.params.id));
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  // Ledger, Reservations, Alerts, Reports
  async listMovements(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await inventoryCoreService.listMovements({
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 30,
        variantId: req.query.variantId as string | undefined,
        warehouseId: req.query.warehouseId as string | undefined,
        movementType: req.query.movementType as string | undefined,
        search: req.query.search as string | undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listReservations(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await inventoryCoreService.listReservations(req.query.status as string | undefined);
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listAlerts(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await inventoryCoreService.listAlerts();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getReports(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await inventoryCoreService.getOperationalReports();
      res.json({ success: true, data });
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const inventoryController = new InventoryController();
