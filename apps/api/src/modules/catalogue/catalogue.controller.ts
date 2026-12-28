import { Request, Response, NextFunction } from 'express';
import { CatalogueService } from './catalogue.service';
import {
  productListingQuerySchema,
  searchCatalogueQuerySchema,
  searchSuggestionsQuerySchema,
  slugParamSchema,
} from '@riverridge/validation';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';

export class CatalogueController {
  constructor(private readonly service: CatalogueService = new CatalogueService()) {}

  getCategories = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const categories = await this.service.getCategories();
      res.json(createSuccessResponse(categories, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  getCollections = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const collections = await this.service.getCollections();
      res.json(createSuccessResponse(collections, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  getCollectionBySlug = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { slug } = slugParamSchema.parse(req.params);
      const result = await this.service.getCollectionBySlug(slug);
      if (!result) {
        res.status(404).json(
          createErrorResponse('ERR_COLLECTION_NOT_FOUND', `Collection '${slug}' not found.`, {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }
      res.json(createSuccessResponse(result, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  getProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = productListingQuerySchema.parse(req.query);
      const { products, totalItems, totalPages } = await this.service.getProducts(
        {
          category: query.category,
          collection: query.collection,
          color: query.color,
          size: query.size,
          fit: query.fit,
          minPrice: query.minPrice,
          maxPrice: query.maxPrice,
          inStock: query.inStock,
        },
        query.sort,
        query.page,
        query.limit
      );

      res.json(
        createSuccessResponse(products, {
          requestId: req.headers['x-request-id'] as string,
          pagination: {
            page: query.page,
            limit: query.limit,
            totalItems,
            totalPages,
            hasNextPage: query.page < totalPages,
            hasPrevPage: query.page > 1,
          },
        })
      );
    } catch (err) {
      next(err);
    }
  };

  getFeaturedProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const limit = req.query.limit ? Math.min(20, Math.max(1, parseInt(req.query.limit as string, 10))) : 4;
      const products = await this.service.getFeaturedProducts(limit);
      res.json(createSuccessResponse(products, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  getNewInProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const limit = req.query.limit ? Math.min(24, Math.max(1, parseInt(req.query.limit as string, 10))) : 8;
      const products = await this.service.getNewInProducts(limit);
      res.json(createSuccessResponse(products, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  getProductBySlug = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { slug } = slugParamSchema.parse(req.params);
      const product = await this.service.getProductBySlug(slug);
      if (!product) {
        res.status(404).json(
          createErrorResponse('ERR_PRODUCT_NOT_FOUND', `Product '${slug}' not found.`, {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }
      res.json(createSuccessResponse(product, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  searchProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = searchCatalogueQuerySchema.parse(req.query);
      const { products, totalItems, totalPages } = await this.service.searchProducts(
        query.q,
        {
          category: query.category,
          color: query.color,
          size: query.size,
        },
        query.sort,
        query.page,
        query.limit
      );

      res.json(
        createSuccessResponse(products, {
          requestId: req.headers['x-request-id'] as string,
          pagination: {
            page: query.page,
            limit: query.limit,
            totalItems,
            totalPages,
            hasNextPage: query.page < totalPages,
            hasPrevPage: query.page > 1,
          },
        })
      );
    } catch (err) {
      next(err);
    }
  };

  getSearchSuggestions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const query = searchSuggestionsQuerySchema.parse(req.query);
      const suggestions = await this.service.getSearchSuggestions(query.q, query.limit);
      res.json(createSuccessResponse(suggestions, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  getFilterOptions = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const category = req.query.category as string | undefined;
      const options = await this.service.getFilterOptions(category);
      res.json(createSuccessResponse(options, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  getSizeGuides = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const category = req.query.category as string | undefined;
      if (category) {
        const guide = await this.service.getSizeGuideByCategory(category);
        if (!guide) {
          res.status(404).json(
            createErrorResponse('ERR_SIZE_GUIDE_NOT_FOUND', `Size guide for '${category}' not found.`, {
              requestId: req.headers['x-request-id'] as string,
            })
          );
          return;
        }
        res.json(createSuccessResponse(guide, { requestId: req.headers['x-request-id'] as string }));
        return;
      }

      const guides = await this.service.getSizeGuides();
      res.json(createSuccessResponse(guides, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  getMerchandising = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const config = await this.service.getMerchandisingConfig();
      res.json(createSuccessResponse(config, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };

  getSkuAvailability = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawSku = req.params.sku;
      const sku = Array.isArray(rawSku) ? rawSku[0] : rawSku;
      if (!sku || typeof sku !== 'string' || sku.trim().length === 0) {
        res.status(400).json(
          createErrorResponse('ERR_INVALID_SKU', 'SKU parameter is required.', {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }

      const availability = await this.service.getSkuAvailability(sku.trim());
      if (!availability) {
        res.status(404).json(
          createErrorResponse('ERR_SKU_NOT_FOUND', `SKU '${sku}' not found or inactive.`, {
            requestId: req.headers['x-request-id'] as string,
          })
        );
        return;
      }

      res.json(createSuccessResponse(availability, { requestId: req.headers['x-request-id'] as string }));
    } catch (err) {
      next(err);
    }
  };
}
