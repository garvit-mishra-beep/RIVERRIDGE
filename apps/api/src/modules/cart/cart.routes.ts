import { Router } from 'express';
import { CartController } from './cart.controller';
import { optionalCustomerAuth, requireCustomerAuth } from '../../middleware/auth';

export function createCartRouter(): Router {
  const router = Router();
  const controller = new CartController();

  router.use(optionalCustomerAuth);

  router.get('/', controller.getCart);
  router.post('/items', controller.addItem);
  router.patch('/items/:itemId', controller.updateQuantity);
  router.delete('/items/:itemId', controller.removeItem);
  router.delete('/', controller.clearCart);
  router.post('/coupon', controller.applyCoupon);
  router.delete('/coupon', controller.removeCoupon);
  router.post('/merge', requireCustomerAuth, controller.mergeGuestCart);

  return router;
}
