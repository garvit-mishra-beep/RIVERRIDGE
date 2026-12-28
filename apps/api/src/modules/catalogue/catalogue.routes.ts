import { Router } from 'express';
import { CatalogueController } from './catalogue.controller';

export function createCatalogueRouter(): Router {
  const router = Router();
  const controller = new CatalogueController();

  // 1. Categories
  router.get('/categories', controller.getCategories);

  // 2. Collections
  router.get('/collections', controller.getCollections);
  router.get('/collections/:slug', controller.getCollectionBySlug);

  // 3. Products
  router.get('/products/featured', controller.getFeaturedProducts);
  router.get('/products/new-in', controller.getNewInProducts);
  router.get('/products', controller.getProducts);
  router.get('/products/:slug', controller.getProductBySlug);

  // 4. Search & Discovery
  router.get('/search/suggestions', controller.getSearchSuggestions);
  router.get('/search', controller.searchProducts);
  router.get('/filters', controller.getFilterOptions);

  // 5. Size Guides & Merchandising
  router.get('/size-guides', controller.getSizeGuides);
  router.get('/merchandising', controller.getMerchandising);

  // 6. Availability
  router.get('/availability/:sku', controller.getSkuAvailability);

  return router;
}
