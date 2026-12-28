import { Router } from 'express';
import { CustomerAddressController } from './customer.address.controller';
import { requireCustomerAuth } from '../../../middleware/auth';

export function createCustomerAddressRouter(): Router {
  const router = Router();
  const controller = new CustomerAddressController();

  router.use(requireCustomerAuth);

  router.get('/', controller.listAddresses);
  router.post('/', controller.createAddress);
  router.patch('/:id', controller.updateAddress);
  router.put('/:id/default', controller.setDefaultAddress);
  router.patch('/:id/default', controller.setDefaultAddress);
  router.delete('/:id', controller.deleteAddress);

  return router;
}
