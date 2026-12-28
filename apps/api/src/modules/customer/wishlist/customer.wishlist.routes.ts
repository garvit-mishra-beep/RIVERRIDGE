import { Router } from 'express';
import { CustomerWishlistController } from './customer.wishlist.controller';
import { optionalCustomerAuth } from '../../../middleware/auth';

export function createCustomerWishlistRouter(): Router {
  const router = Router();
  const controller = new CustomerWishlistController();

  router.use(optionalCustomerAuth);

  router.get('/', controller.getWishlist);
  router.post('/items', controller.addItem);
  router.delete('/items/:id', controller.removeItem);
  router.post('/merge', controller.mergeWishlist);
  router.post('/move-to-bag', controller.moveToBag);

  return router;
}
