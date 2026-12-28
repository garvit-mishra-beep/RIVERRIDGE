import { Request, Response, NextFunction } from 'express';
import { PaymentService } from './payment.service';
import { initiatePaymentSchema } from '@riverridge/validation';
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

export class PaymentController {
  private paymentService: PaymentService;

  constructor() {
    this.paymentService = new PaymentService();
  }

  processPayment = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const customerId = req.customer!.id;
      const checkoutSessionId = getParam(req.params.checkoutSessionId);
      const rawKey = req.headers['idempotency-key'];
      const idempotencyKey = Array.isArray(rawKey) ? rawKey[0] : rawKey;

      const parsed = initiatePaymentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json(
          createErrorResponse('ERR_VALIDATION_FAILED', 'Invalid payment initiation payload.', {
            details: formatZodIssues(parsed.error.issues),
          })
        );
        return;
      }

      const result = await this.paymentService.processPaymentAndConfirmOrder({
        customerId,
        checkoutSessionId,
        paymentInput: parsed.data,
        idempotencyKey,
      });

      if (!result.success) {
        res.status(402).json(
          createErrorResponse('ERR_PAYMENT_FAILED', result.error || 'Payment failed.', {
            details: [
              {
                field: 'paymentAttempt',
                message: result.error || 'Payment failed',
                code: 'ERR_PAYMENT_FAILED',
              },
            ],
          })
        );
        return;
      }

      res.status(200).json(createSuccessResponse(result));
    } catch (err) {
      next(err);
    }
  };
}
