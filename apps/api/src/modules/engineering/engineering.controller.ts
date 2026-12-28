import { Request, Response, NextFunction } from 'express';
import { createErrorResponse } from '@riverridge/utilities';
import {
  addBomComponentSchema,
  addVariantOverrideSchema,
  approveBomVersionSchema,
  createBomRevisionSchema,
  createBomSchema,
  createEcrSchema,
  createManufacturingRouteSchema,
  createSubstitutionSchema,
  createTechnicalPackSchema,
  executeEcrSchema,
} from '@riverridge/validation';
import { engineeringService } from './engineering.service';

function jsonOk(res: Response, data: unknown, status = 200) {
  const safe = JSON.parse(JSON.stringify(data, (_k, v) => (typeof v === 'bigint' ? Number(v) : v)));
  res.status(status).json({ success: true, data: safe });
}

function handleErr(err: unknown, res: Response, next: NextFunction): void {
  const e = err as { statusCode?: number; code?: string; message?: string };
  if (e?.statusCode && e?.code) {
    res.status(e.statusCode).json(createErrorResponse(e.code, e.message || 'Engineering operation failed.'));
    return;
  }
  next(err);
}

export class EngineeringController {
  async dashboard(req: Request, res: Response, next: NextFunction) {
    try {
      const perms = (req as any).worker?.permissions ?? [];
      const includeCosts = perms.includes('ENGINEERING_COST_READ') || perms.includes('SYSTEM_ADMIN');
      jsonOk(res, await engineeringService.getDashboard(includeCosts));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listBoms(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(
        res,
        await engineeringService.listBoms({
          page: req.query.page ? Number(req.query.page) : 1,
          pageSize: req.query.pageSize ? Number(req.query.pageSize) : 25,
          search: req.query.search as string | undefined,
          bomType: req.query.bomType as string | undefined,
        })
      );
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async getBom(req: Request, res: Response, next: NextFunction) {
    try {
      const perms = (req as any).worker?.permissions ?? [];
      const includeCosts = perms.includes('ENGINEERING_COST_READ') || perms.includes('SYSTEM_ADMIN');
      jsonOk(res, await engineeringService.getBom(String(req.params.id), includeCosts));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createBom(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createBomSchema.parse(req.body);
      jsonOk(res, await engineeringService.createBom(parsed), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async addComponent(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = addBomComponentSchema.parse(req.body);
      jsonOk(res, await engineeringService.addBomComponent(String(req.params.versionId), parsed), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async addOverride(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = addVariantOverrideSchema.parse(req.body);
      jsonOk(res, await engineeringService.addVariantOverride(String(req.params.componentId), parsed), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async submitVersion(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.submitBomVersion(String(req.params.versionId)));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveVersion(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = approveBomVersionSchema.parse(req.body ?? {});
      jsonOk(res, await engineeringService.approveBomVersion(String(req.params.versionId), parsed, (req as any).worker.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createRevision(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createBomRevisionSchema.parse(req.body);
      jsonOk(res, await engineeringService.createRevision(String(req.params.id), parsed.revisionReason), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async compareVersions(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.compareVersions(String(req.query.v1), String(req.query.v2)));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async explodeBom(req: Request, res: Response, next: NextFunction) {
    try {
      const qty = req.query.quantity ? Number(req.query.quantity) : 1;
      const variantId = req.query.variantId as string | undefined;
      jsonOk(res, await engineeringService.explodeBom(String(req.params.versionId), qty, variantId));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async calculateCost(req: Request, res: Response, next: NextFunction) {
    try {
      const qty = req.query.quantity ? Number(req.query.quantity) : 1;
      const save = req.query.save === 'true';
      jsonOk(res, await engineeringService.calculateCostSheet(String(req.params.versionId), qty, save));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async whereUsed(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.whereUsed(String(req.params.materialId)));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listSubstitutions(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.listSubstitutions());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createSubstitution(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createSubstitutionSchema.parse(req.body);
      jsonOk(res, await engineeringService.createSubstitution(parsed), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveSubstitution(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.approveSubstitution(String(req.params.id), (req as any).worker.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listEcrs(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.listEcrs());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createEcr(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createEcrSchema.parse(req.body);
      jsonOk(res, await engineeringService.createEcr(parsed, (req as any).worker.id), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async executeEcr(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = executeEcrSchema.parse(req.body);
      jsonOk(res, await engineeringService.executeEcr(String(req.params.id), parsed.idempotencyKey, (req as any).worker.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listRoutes(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.listRoutes());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createRoute(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createManufacturingRouteSchema.parse(req.body);
      jsonOk(res, await engineeringService.createRoute(parsed), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveRoute(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.approveRoute(String(req.params.id), (req as any).worker.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async listTechPacks(_req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.listTechnicalPacks());
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async createTechPack(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = createTechnicalPackSchema.parse(req.body);
      jsonOk(res, await engineeringService.createTechnicalPack(parsed), 201);
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async approveTechPack(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.approveTechnicalPack(String(req.params.id), (req as any).worker.id));
    } catch (err) {
      handleErr(err, res, next);
    }
  }

  async checkReadiness(req: Request, res: Response, next: NextFunction) {
    try {
      jsonOk(res, await engineeringService.checkReadiness(String(req.params.productId)));
    } catch (err) {
      handleErr(err, res, next);
    }
  }
}

export const engineeringController = new EngineeringController();
