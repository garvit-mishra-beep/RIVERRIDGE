import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { createErrorResponse } from '@riverridge/utilities';
import { logger } from './logger';

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const requestId = req.headers['x-request-id'] as string;

  // Handle Zod Validation Errors
  if (err instanceof ZodError) {
    const details = err.issues.map((e) => ({
      field: e.path.join('.'),
      code: e.code,
      message: e.message,
    }));

    const response = createErrorResponse('ERR_VALIDATION_FAILED', 'Input validation failed.', {
      details,
      requestId,
    });

    res.status(400).json(response);
    return;
  }

  // Handle CORS & 403 Errors
  if ((err as any)?.code === 'ERR_CORS_FORBIDDEN' || (err as any)?.status === 403) {
    res.status(403).json(
      createErrorResponse((err as any).code || 'ERR_FORBIDDEN', (err as any).message || 'Forbidden', {
        requestId,
      })
    );
    return;
  }

  // Handle Known Domain / HTTP Errors (400-499)
  const customStatus = (err as any)?.statusCode || (err as any)?.status;
  if (typeof customStatus === 'number' && customStatus >= 400 && customStatus < 500) {
    res.status(customStatus).json(
      createErrorResponse((err as any).code || 'ERR_BAD_REQUEST', (err as any).message || 'Request failed', {
        requestId,
      })
    );
    return;
  }

  // Handle Generic Internal Errors
  logger.error({
    event: 'UNHANDLED_EXCEPTION',
    error: err instanceof Error ? { message: err.message, stack: err.stack } : err,
    requestId,
    path: req.originalUrl,
  });

  const response = createErrorResponse(
    'ERR_INTERNAL_SERVER',
    'An unexpected internal server error occurred.',
    { requestId }
  );

  res.status(500).json(response);
}
