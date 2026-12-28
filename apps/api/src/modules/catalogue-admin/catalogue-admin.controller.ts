import { Request, Response, NextFunction } from 'express';
import { createErrorResponse, createSuccessResponse } from '@riverridge/utilities';
import {
  adminBulkCatalogueSchema,
  adminCategoryCreateSchema,
  adminCategoryUpdateSchema,
  adminCollectionCreateSchema,
  adminCollectionProductsSchema,
  adminCollectionUpdateSchema,
  adminColorAttributeCreateSchema,
  adminCouponCreateSchema,
  adminCouponUpdateSchema,
  adminCreateProductSchema,
  adminDuplicateProductSchema,
  adminGenerateVariantsSchema,
  adminMediaMetadataUpdateSchema,
  adminMediaReorderSchema,
  adminMerchandisingUpdateSchema,
  adminProductQuerySchema,
  adminSizeAttributeCreateSchema,
  adminSizeGuideSchema,
  adminUpdateProductSchema,
  adminUpdateVariantSchema,
  adminVariantRetailPriceSchema,
  adminWholesalePricingSchema,
} from '@riverridge/validation';
import { CatalogueAdminProductsService } from './catalogue-admin.products.service';
import { CatalogueAdminVariantsMediaService } from './catalogue-admin.variants.service';
import { CatalogueAdminTaxonomyService } from './catalogue-admin.taxonomy.service';
import { makeHttpError } from './catalogue-admin.helpers';

function paramStr(val: string | string[] | undefined): string {
  return Array.isArray(val) ? val[0] : val || '';
}

function handleKnownError(err: any, res: Response, next: NextFunction, req: Request): void {
  if (err?.statusCode) {
    res.status(err.statusCode).json(
      createErrorResponse(err.code || 'ERR_REQUEST_FAILED', err.message, {
        details: err.details,
        requestId: req.headers['x-request-id'] as string,
      })
    );
    return;
  }
  next(err);
}

export class CatalogueAdminController {
  constructor(
    private readonly productsService = new CatalogueAdminProductsService(),
    private readonly variantsMediaService = new CatalogueAdminVariantsMediaService(),
    private readonly taxonomyService = new CatalogueAdminTaxonomyService()
  ) {}

  // ===========================================================================
  // OVERVIEW & AUDIT
  // ===========================================================================

  getOverview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const metrics = await this.productsService.getOverviewMetrics();
      res.json(createSuccessResponse(metrics, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  getAuditHistory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const productId = typeof req.query.productId === 'string' ? req.query.productId : undefined;
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
      const logs = await this.productsService.getAuditHistory(productId, limit);
      res.json(createSuccessResponse(logs, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  // ===========================================================================
  // PRODUCTS LIFECYCLE & CRUD
  // ===========================================================================

  listProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = adminProductQuerySchema.parse(req.query);
      const { products, pagination } = await this.productsService.listProducts(req.worker!, query);
      res.json(
        createSuccessResponse(products, {
          requestId: req.headers['x-request-id'] as string,
          pagination,
        })
      );
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  getProductDetail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const product = await this.productsService.getProductDetail(req.worker!, paramStr(req.params.productId));
      res.json(createSuccessResponse(product, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  createProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminCreateProductSchema.parse(req.body);
      const product = await this.productsService.createProduct(
        req.worker!,
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.status(201).json(createSuccessResponse(product, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  updateProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminUpdateProductSchema.parse(req.body);
      const product = await this.productsService.updateProduct(
        req.worker!,
        paramStr(req.params.productId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(product, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  duplicateProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminDuplicateProductSchema.parse(req.body);
      const product = await this.productsService.duplicateProduct(
        req.worker!,
        paramStr(req.params.productId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.status(201).json(createSuccessResponse(product, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  checkReadiness = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const readiness = await this.productsService.checkReadiness(paramStr(req.params.productId));
      res.json(createSuccessResponse(readiness, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  submitForApproval = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const product = await this.productsService.submitForApproval(
        req.worker!,
        paramStr(req.params.productId),
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(product, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  publishProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const product = await this.productsService.publishProduct(
        req.worker!,
        paramStr(req.params.productId),
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(product, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  unpublishProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const product = await this.productsService.unpublishProduct(
        req.worker!,
        paramStr(req.params.productId),
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(product, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  archiveProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const product = await this.productsService.archiveProduct(
        req.worker!,
        paramStr(req.params.productId),
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(product, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  deleteDraftProduct = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.productsService.deleteDraftProduct(
        req.worker!,
        paramStr(req.params.productId),
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(result, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  bulkOperation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminBulkCatalogueSchema.parse(req.body);
      const result = await this.productsService.bulkOperation(
        req.worker!,
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(result, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  // ===========================================================================
  // VARIANTS & PRICING
  // ===========================================================================

  listVariants = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const variants = await this.variantsMediaService.listVariants(req.worker!, paramStr(req.params.productId));
      res.json(createSuccessResponse(variants, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  generateVariants = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminGenerateVariantsSchema.parse(req.body);
      const variants = await this.variantsMediaService.generateVariants(
        req.worker!,
        paramStr(req.params.productId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.status(201).json(createSuccessResponse(variants, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  updateVariant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminUpdateVariantSchema.parse(req.body);
      const variant = await this.variantsMediaService.updateVariant(
        req.worker!,
        paramStr(req.params.variantId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(variant, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  updateRetailPricing = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminVariantRetailPriceSchema.parse(req.body);
      const variant = await this.variantsMediaService.updateRetailPricing(
        req.worker!,
        paramStr(req.params.variantId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(variant, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  getWholesalePricing = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data = await this.variantsMediaService.getWholesalePricing(paramStr(req.params.variantId));
      res.json(createSuccessResponse(data, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  updateWholesalePricing = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminWholesalePricingSchema.parse(req.body);
      const data = await this.variantsMediaService.updateWholesalePricing(
        req.worker!,
        paramStr(req.params.variantId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(data, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  // ===========================================================================
  // MEDIA MANAGEMENT
  // ===========================================================================

  uploadProductMedia = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const file = req.file;
      if (!file || !file.buffer) {
        throw makeHttpError(400, 'ERR_NO_FILE', 'Image file upload is required.');
      }

      const media = await this.variantsMediaService.uploadProductMedia(
        req.worker!,
        paramStr(req.params.productId),
        file.buffer,
        file.originalname || 'upload.webp',
        {
          altText: typeof req.body?.altText === 'string' ? req.body.altText : undefined,
          variantId: typeof req.body?.variantId === 'string' && req.body.variantId ? req.body.variantId : null,
          color: typeof req.body?.color === 'string' && req.body.color ? req.body.color : null,
          isPrimary: req.body?.isPrimary === 'true' || req.body?.isPrimary === true,
        },
        req.ip,
        req.headers['user-agent']
      );
      res.status(201).json(createSuccessResponse(media, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  updateMediaMetadata = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminMediaMetadataUpdateSchema.parse(req.body);
      const media = await this.variantsMediaService.updateMediaMetadata(
        req.worker!,
        paramStr(req.params.productId),
        paramStr(req.params.mediaId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(media, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  reorderMedia = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminMediaReorderSchema.parse(req.body);
      const list = await this.variantsMediaService.reorderMedia(
        req.worker!,
        paramStr(req.params.productId),
        input.mediaIds,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(list, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  removeMedia = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.variantsMediaService.removeMedia(
        req.worker!,
        paramStr(req.params.productId),
        paramStr(req.params.mediaId),
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(result, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  serveWorkerMediaFile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const resolved = await this.variantsMediaService.resolveMediaFileForServing(
        paramStr(req.params.mediaId),
        true
      );
      if (!resolved) {
        res.status(404).json(createErrorResponse('ERR_MEDIA_NOT_FOUND', 'Media asset not found.'));
        return;
      }
      res.setHeader('Content-Type', resolved.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.send(resolved.buffer);
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  servePublicMediaFile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const resolved = await this.variantsMediaService.resolveMediaFileForServing(
        paramStr(req.params.mediaId),
        false
      );
      if (!resolved) {
        res.status(404).json(createErrorResponse('ERR_MEDIA_NOT_FOUND', 'Media asset not found.'));
        return;
      }
      res.setHeader('Content-Type', resolved.mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(resolved.buffer);
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  // ===========================================================================
  // CATEGORIES, ATTRIBUTES & SIZE GUIDES
  // ===========================================================================

  listCategories = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const categories = await this.taxonomyService.listCategories();
      res.json(createSuccessResponse(categories, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  createCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminCategoryCreateSchema.parse(req.body);
      const cat = await this.taxonomyService.createCategory(req.worker!, input, req.ip, req.headers['user-agent']);
      res.status(201).json(createSuccessResponse(cat, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  updateCategory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminCategoryUpdateSchema.parse(req.body);
      const cat = await this.taxonomyService.updateCategory(
        req.worker!,
        paramStr(req.params.categoryId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(cat, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  listAttributes = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const attrs = await this.taxonomyService.listAttributes();
      res.json(createSuccessResponse(attrs, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  createColorAttribute = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminColorAttributeCreateSchema.parse(req.body);
      const attr = await this.taxonomyService.createColorAttribute(
        req.worker!,
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.status(201).json(createSuccessResponse(attr, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  toggleColorAttribute = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const attr = await this.taxonomyService.toggleColorAttribute(
        req.worker!,
        paramStr(req.params.colorId),
        Boolean(req.body?.isActive)
      );
      res.json(createSuccessResponse(attr, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  createSizeAttribute = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminSizeAttributeCreateSchema.parse(req.body);
      const attr = await this.taxonomyService.createSizeAttribute(
        req.worker!,
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.status(201).json(createSuccessResponse(attr, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  toggleSizeAttribute = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const attr = await this.taxonomyService.toggleSizeAttribute(
        req.worker!,
        paramStr(req.params.sizeId),
        Boolean(req.body?.isActive)
      );
      res.json(createSuccessResponse(attr, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  listSizeGuides = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const list = await this.taxonomyService.listSizeGuides();
      res.json(createSuccessResponse(list, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  createSizeGuide = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminSizeGuideSchema.parse(req.body);
      const sg = await this.taxonomyService.upsertSizeGuide(
        req.worker!,
        null,
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.status(201).json(createSuccessResponse(sg, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  updateSizeGuide = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminSizeGuideSchema.parse(req.body);
      const sg = await this.taxonomyService.upsertSizeGuide(
        req.worker!,
        paramStr(req.params.sizeGuideId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(sg, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  // ===========================================================================
  // COLLECTIONS, MERCHANDISING & COUPONS
  // ===========================================================================

  listCollections = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cols = await this.taxonomyService.listCollections();
      res.json(createSuccessResponse(cols, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  getCollectionDetail = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const col = await this.taxonomyService.getCollectionDetail(paramStr(req.params.collectionId));
      res.json(createSuccessResponse(col, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  createCollection = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminCollectionCreateSchema.parse(req.body);
      const col = await this.taxonomyService.createCollection(req.worker!, input, req.ip, req.headers['user-agent']);
      res.status(201).json(createSuccessResponse(col, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  updateCollection = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminCollectionUpdateSchema.parse(req.body);
      const col = await this.taxonomyService.updateCollection(
        req.worker!,
        paramStr(req.params.collectionId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(col, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  setCollectionProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminCollectionProductsSchema.parse(req.body);
      const col = await this.taxonomyService.setCollectionProducts(
        req.worker!,
        paramStr(req.params.collectionId),
        input.products,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(col, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  getMerchandisingConfig = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cfg = await this.taxonomyService.getMerchandisingConfig();
      res.json(createSuccessResponse(cfg, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  updateMerchandisingConfig = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminMerchandisingUpdateSchema.parse(req.body);
      const cfg = await this.taxonomyService.updateMerchandisingConfig(
        req.worker!,
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(cfg, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  listCoupons = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const list = await this.taxonomyService.listCoupons();
      res.json(createSuccessResponse(list, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  createCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminCouponCreateSchema.parse(req.body);
      const coupon = await this.taxonomyService.createCoupon(req.worker!, input, req.ip, req.headers['user-agent']);
      res.status(201).json(createSuccessResponse(coupon, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };

  updateCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const input = adminCouponUpdateSchema.parse(req.body);
      const coupon = await this.taxonomyService.updateCoupon(
        req.worker!,
        paramStr(req.params.couponId),
        input,
        req.ip,
        req.headers['user-agent']
      );
      res.json(createSuccessResponse(coupon, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      handleKnownError(err, res, next, req);
    }
  };
}
