import { Router } from 'express';
import { requirePermission, requireWorkerAuth } from '../../middleware/auth';
import { engineeringController } from './engineering.controller';

export function createEngineeringRouter(): Router {
  const router = Router();
  router.use(requireWorkerAuth);

  router.get('/dashboard', requirePermission('ENGINEERING_READ'), engineeringController.dashboard);
  router.get('/boms', requirePermission('ENGINEERING_READ'), engineeringController.listBoms);
  router.get('/boms/compare', requirePermission('ENGINEERING_READ'), engineeringController.compareVersions);
  router.get('/boms/:id', requirePermission('ENGINEERING_READ'), engineeringController.getBom);
  router.post('/boms', requirePermission('ENGINEERING_WRITE'), engineeringController.createBom);
  router.post('/boms/:id/revisions', requirePermission('ENGINEERING_WRITE'), engineeringController.createRevision);
  router.post('/bom-versions/:versionId/components', requirePermission('ENGINEERING_WRITE'), engineeringController.addComponent);
  router.post('/bom-components/:componentId/overrides', requirePermission('ENGINEERING_WRITE'), engineeringController.addOverride);
  router.post('/bom-versions/:versionId/submit', requirePermission('ENGINEERING_WRITE'), engineeringController.submitVersion);
  router.post('/bom-versions/:versionId/approve', requirePermission('ENGINEERING_APPROVE'), engineeringController.approveVersion);
  router.get('/bom-versions/:versionId/explode', requirePermission('ENGINEERING_READ'), engineeringController.explodeBom);
  router.get('/bom-versions/:versionId/cost', requirePermission('ENGINEERING_COST_READ'), engineeringController.calculateCost);

  router.get('/where-used/:materialId', requirePermission('ENGINEERING_READ'), engineeringController.whereUsed);

  router.get('/substitutions', requirePermission('ENGINEERING_READ'), engineeringController.listSubstitutions);
  router.post('/substitutions', requirePermission('ENGINEERING_WRITE'), engineeringController.createSubstitution);
  router.post('/substitutions/:id/approve', requirePermission('ENGINEERING_APPROVE'), engineeringController.approveSubstitution);

  router.get('/ecrs', requirePermission('ENGINEERING_READ'), engineeringController.listEcrs);
  router.post('/ecrs', requirePermission('ENGINEERING_WRITE'), engineeringController.createEcr);
  router.post('/ecrs/:id/execute', requirePermission('ENGINEERING_APPROVE'), engineeringController.executeEcr);

  router.get('/routes', requirePermission('ENGINEERING_READ'), engineeringController.listRoutes);
  router.post('/routes', requirePermission('ENGINEERING_WRITE'), engineeringController.createRoute);
  router.post('/routes/:id/approve', requirePermission('ENGINEERING_APPROVE'), engineeringController.approveRoute);

  router.get('/technical-packs', requirePermission('ENGINEERING_READ'), engineeringController.listTechPacks);
  router.post('/technical-packs', requirePermission('ENGINEERING_WRITE'), engineeringController.createTechPack);
  router.post('/technical-packs/:id/approve', requirePermission('ENGINEERING_APPROVE'), engineeringController.approveTechPack);

  router.get('/readiness/:productId', requirePermission('ENGINEERING_READ'), engineeringController.checkReadiness);

  return router;
}
