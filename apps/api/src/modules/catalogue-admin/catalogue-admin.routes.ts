import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { createErrorResponse } from '@riverridge/utilities';
import { requireWorkerAuth, requirePermission } from '../../middleware/auth';
import { CatalogueAdminController } from './catalogue-admin.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB strict upper bound
    files: 1,
  },
});

function handleUploadMiddleware(req: Request, res: Response, next: NextFunction): void {
  upload.single('file')(req, res, (err: any) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json(
          createErrorResponse('ERR_PAYLOAD_TOO_LARGE', 'Media upload exceeds maximum allowed size of 5MB.')
        );
        return;
      }
      res.status(400).json(
        createErrorResponse('ERR_UPLOAD_FAILED', err.message || 'Invalid multipart upload.')
      );
      return;
    }
    next();
  });
}

export function createCatalogueAdminRouter(): Router {
  const router = Router();
  const controller = new CatalogueAdminController();

  // All worker catalogue admin endpoints require authenticated worker session
  router.use(requireWorkerAuth);

  // 1. Overview & Audit History
  router.get('/overview', requirePermission('CATALOG_READ'), controller.getOverview);
  router.get('/audit', requirePermission('CATALOG_AUDIT_READ'), controller.getAuditHistory);

  // 2. Bulk Operations
  router.post('/products/bulk', controller.bulkOperation);

  // 3. Products CRUD, Duplication, Readiness & Lifecycle
  router.get('/products', requirePermission('CATALOG_READ'), controller.listProducts);
  router.post('/products', requirePermission('CATALOG_WRITE'), controller.createProduct);
  router.get('/products/:productId', requirePermission('CATALOG_READ'), controller.getProductDetail);
  router.patch('/products/:productId', requirePermission('CATALOG_WRITE'), controller.updateProduct);
  router.post('/products/:productId/duplicate', requirePermission('CATALOG_WRITE'), controller.duplicateProduct);
  router.get('/products/:productId/readiness', requirePermission('CATALOG_READ'), controller.checkReadiness);
  router.post('/products/:productId/submit-approval', requirePermission('CATALOG_WRITE'), controller.submitForApproval);
  router.post('/products/:productId/publish', requirePermission('CATALOG_PUBLISH'), controller.publishProduct);
  router.post('/products/:productId/unpublish', requirePermission('CATALOG_PUBLISH'), controller.unpublishProduct);
  router.post('/products/:productId/archive', requirePermission('CATALOG_ARCHIVE'), controller.archiveProduct);
  router.delete('/products/:productId', requirePermission('CATALOG_ARCHIVE'), controller.deleteDraftProduct);

  // 4. Variants & SKU Generation
  router.get('/products/:productId/variants', requirePermission('CATALOG_READ'), controller.listVariants);
  router.post('/products/:productId/variants/generate', requirePermission('CATALOG_WRITE'), controller.generateVariants);
  router.patch('/variants/:variantId', requirePermission('CATALOG_WRITE'), controller.updateVariant);

  // 5. Retail & Private Wholesale Pricing
  router.patch('/variants/:variantId/retail-price', requirePermission('PRICING_RETAIL_WRITE'), controller.updateRetailPricing);
  router.get('/variants/:variantId/wholesale-price', requirePermission('PRICING_WHOLESALE_READ'), controller.getWholesalePricing);
  router.put('/variants/:variantId/wholesale-price', requirePermission('PRICING_WHOLESALE_WRITE'), controller.updateWholesalePricing);

  // 6. Secure Local Product Media Management
  router.post(
    '/products/:productId/media',
    requirePermission('CATALOG_WRITE'),
    handleUploadMiddleware,
    controller.uploadProductMedia
  );
  router.patch('/products/:productId/media/reorder', requirePermission('CATALOG_WRITE'), controller.reorderMedia);
  router.patch('/products/:productId/media/:mediaId', requirePermission('CATALOG_WRITE'), controller.updateMediaMetadata);
  router.delete('/products/:productId/media/:mediaId', requirePermission('CATALOG_WRITE'), controller.removeMedia);
  router.get('/media/:mediaId/file', requirePermission('CATALOG_READ'), controller.serveWorkerMediaFile);

  // 7. Categories & Taxonomy
  router.get('/categories', requirePermission('CATALOG_READ'), controller.listCategories);
  router.post('/categories', requirePermission('CATALOG_WRITE'), controller.createCategory);
  router.patch('/categories/:categoryId', requirePermission('CATALOG_WRITE'), controller.updateCategory);

  // 8. Canonical Colour & Size Attributes
  router.get('/attributes', requirePermission('CATALOG_READ'), controller.listAttributes);
  router.post('/attributes/colors', requirePermission('CATALOG_WRITE'), controller.createColorAttribute);
  router.patch('/attributes/colors/:colorId/status', requirePermission('CATALOG_WRITE'), controller.toggleColorAttribute);
  router.post('/attributes/sizes', requirePermission('CATALOG_WRITE'), controller.createSizeAttribute);
  router.patch('/attributes/sizes/:sizeId/status', requirePermission('CATALOG_WRITE'), controller.toggleSizeAttribute);

  // 9. Size Guides
  router.get('/size-guides', requirePermission('CATALOG_READ'), controller.listSizeGuides);
  router.post('/size-guides', requirePermission('CATALOG_WRITE'), controller.createSizeGuide);
  router.patch('/size-guides/:sizeGuideId', requirePermission('CATALOG_WRITE'), controller.updateSizeGuide);

  // 10. Collections
  router.get('/collections', requirePermission('CATALOG_READ'), controller.listCollections);
  router.post('/collections', requirePermission('CATALOG_WRITE'), controller.createCollection);
  router.get('/collections/:collectionId', requirePermission('CATALOG_READ'), controller.getCollectionDetail);
  router.patch('/collections/:collectionId', requirePermission('CATALOG_WRITE'), controller.updateCollection);
  router.put('/collections/:collectionId/products', requirePermission('CATALOG_WRITE'), controller.setCollectionProducts);

  // 11. Merchandising Configuration
  router.get('/merchandising', requirePermission('CATALOG_READ'), controller.getMerchandisingConfig);
  router.put('/merchandising', requirePermission('MERCHANDISING_WRITE'), controller.updateMerchandisingConfig);

  // 12. Promotional Coupons
  router.get('/coupons', requirePermission('CATALOG_READ'), controller.listCoupons);
  router.post('/coupons', requirePermission('COUPON_MANAGE'), controller.createCoupon);
  router.patch('/coupons/:couponId', requirePermission('COUPON_MANAGE'), controller.updateCoupon);

  return router;
}

export function createPublicMediaRouter(): Router {
  const router = Router();
  const controller = new CatalogueAdminController();
  router.get('/media/:mediaId', controller.servePublicMediaFile);
  return router;
}
