import { Request, Response, NextFunction } from 'express';
import { CheckoutService } from './checkout.service';
import { checkoutQuoteSchema } from '@riverridge/validation';
import { createSuccessResponse, createErrorResponse } from '@riverridge/utilities';

function formatZodIssues(issues: any[]) {
  return issues.map((i) => ({
    field: i.path.join('.'),
    message: i.message,
    code: i.code,
  }));
}

function getParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] || '';
  return param || '';
}

export class CheckoutController {
  private checkoutService: CheckoutService;

  constructor() {
    this.checkoutService = new CheckoutService();
  }

  initiate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer!.id;
      const session = await this.checkoutService.initiateCheckout(customerId);
      res.status(200).json(createSuccessResponse(session));
    } catch (err) {
      next(err);
    }
  };

  getSession = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer!.id;
      const checkoutSessionId = getParam(req.params.checkoutSessionId);
      const session = await this.checkoutService.getCheckoutSession(customerId, checkoutSessionId);
      res.status(200).json(createSuccessResponse(session));
    } catch (err) {
      next(err);
    }
  };

  quote = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer!.id;
      const checkoutSessionId = getParam(req.params.checkoutSessionId);

      const parsed = checkoutQuoteSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(
          createErrorResponse('ERR_VALIDATION_FAILED', 'Invalid checkout quote payload.', {
            details: formatZodIssues(parsed.error.issues),
          })
        );
        return;
      }

      const session = await this.checkoutService.validateAddressAndQuote(
        customerId,
        checkoutSessionId,
        parsed.data.shippingAddress,
        parsed.data.couponCode
      );

      res.status(200).json(createSuccessResponse(session));
    } catch (err) {
      next(err);
    }
  };

  reserve = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer!.id;
      const checkoutSessionId = getParam(req.params.checkoutSessionId);
      const result = await this.checkoutService.reserveStock(customerId, checkoutSessionId);
      res.status(200).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };

  release = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer!.id;
      const checkoutSessionId = getParam(req.params.checkoutSessionId);
      const success = await this.checkoutService.releaseCheckout(customerId, checkoutSessionId);
      res.status(200).json(createSuccessResponse({ released: success }));
    } catch (err) {
      next(err);
    }
  };
}
