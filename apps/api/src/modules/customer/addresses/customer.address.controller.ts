import { Request, Response, NextFunction } from 'express';
import { CustomerAddressService } from './customer.address.service';
import { createAddressSchema, updateAddressSchema, setDefaultAddressSchema } from '@riverridge/validation';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';

export class CustomerAddressController {
  private service: CustomerAddressService;

  constructor() {
    this.service = new CustomerAddressService();
  }

  listAddresses = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const addresses = await this.service.listAddresses(customerId);
      res.json(createSuccessResponse(addresses));
    } catch (err) {
      next(err);
    }
  };

  createAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const parseResult = createAddressSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse('ERR_VALIDATION', 'Invalid address fields.', {
            details: parseResult.error.issues,
          })
        );
        return;
      }

      const address = await this.service.createAddress(customerId, parseResult.data);
      res.status(201).json(createSuccessResponse(address));
    } catch (err) {
      next(err);
    }
  };

  updateAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      const addressId = req.params.id as string;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const parseResult = updateAddressSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse('ERR_VALIDATION', 'Invalid address update fields.', {
            details: parseResult.error.issues,
          })
        );
        return;
      }

      const updated = await this.service.updateAddress(customerId, addressId, parseResult.data);
      res.json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  setDefaultAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      const addressId = req.params.id as string;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const parseResult = setDefaultAddressSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse('ERR_VALIDATION', 'Invalid purpose for default address.', {
            details: parseResult.error.issues,
          })
        );
        return;
      }

      const updated = await this.service.setDefaultAddress(customerId, addressId, parseResult.data.purpose);
      res.json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  deleteAddress = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      const addressId = req.params.id as string;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      await this.service.deleteAddress(customerId, addressId);
      res.json(createSuccessResponse({ message: 'Address removed successfully.' }));
    } catch (err) {
      next(err);
    }
  };
}
