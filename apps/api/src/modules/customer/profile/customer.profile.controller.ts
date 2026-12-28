import { Request, Response, NextFunction } from 'express';
import { CustomerProfileService } from './customer.profile.service';
import { updateCustomerProfileSchema } from '@riverridge/validation';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';

export class CustomerProfileController {
  private service: CustomerProfileService;

  constructor() {
    this.service = new CustomerProfileService();
  }

  getProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const profile = await this.service.getProfile(customerId);
      res.json(createSuccessResponse(profile));
    } catch (err) {
      next(err);
    }
  };

  updateProfile = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const parseResult = updateCustomerProfileSchema.safeParse(req.body);
      if (!parseResult.success) {
        res.status(400).json(
          createErrorResponse(
            'ERR_VALIDATION',
            'Invalid profile update fields.',
            { details: parseResult.error.issues }
          )
        );
        return;
      }

      const updated = await this.service.updateProfile(customerId, parseResult.data);
      res.json(createSuccessResponse(updated));
    } catch (err) {
      next(err);
    }
  };

  getDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer?.id;
      if (!customerId) {
        res.status(401).json(createErrorResponse('ERR_UNAUTHORIZED', 'Customer authentication required.'));
        return;
      }

      const dashboard = await this.service.getDashboard(customerId);
      res.json(createSuccessResponse(dashboard));
    } catch (err) {
      next(err);
    }
  };
}
