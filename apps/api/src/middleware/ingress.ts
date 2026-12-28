import { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { createErrorResponse } from '@riverridge/utilities';
import { logger } from './logger';

const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1', 'localhost']);

function hasValidInternalBffSecret(req: Request): boolean {
  if (process.env.ALLOW_INTERNAL_BFF_INGRESS !== 'true') {
    return false;
  }
  const expected = process.env.INTERNAL_API_SECRET || '';
  const providedHeader = req.headers['x-internal-api-secret'];
  const provided = Array.isArray(providedHeader) ? providedHeader[0] || '' : providedHeader || '';
  if (!expected || !provided) {
    return false;
  }
  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Ingress loopback enforcement middleware.
 * Verifies that worker and administrative endpoints originate exclusively from the local loopback interface,
 * or from an explicitly authorized internal BFF service presenting the shared internal secret.
 */
export function loopbackIngressGuard(req: Request, res: Response, next: NextFunction): void {
  const isWorkerOrAdminRoute =
    req.path.startsWith('/api/v1/worker') ||
    req.path.startsWith('/api/v1/admin');

  if (!isWorkerOrAdminRoute) {
    return next();
  }

  const rawIp = req.socket.remoteAddress || req.ip || '';
  const normalizedIp = rawIp.replace(/^::ffff:/, '');

  const isLoopback = LOOPBACK_ADDRESSES.has(rawIp) || LOOPBACK_ADDRESSES.has(normalizedIp);

  if (!isLoopback && !hasValidInternalBffSecret(req)) {
    logger.warn({
      event: 'SECURITY_INGRESS_VIOLATION',
      path: req.path,
      attemptedRemoteIp: rawIp,
      method: req.method,
      message: 'Rejected non-loopback connection to protected worker/admin endpoint.',
    });

    const errorBody = createErrorResponse(
      'ERR_FORBIDDEN_INGRESS',
      'Access Denied: Private worker endpoints are restricted to the local host loopback interface (127.0.0.1).',
      { requestId: req.headers['x-request-id'] as string }
    );

    res.status(403).json(errorBody);
    return;
  }

  next();
}
