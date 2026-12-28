import { Request, Response, NextFunction } from 'express';
import { createErrorResponse } from '@riverridge/utilities';

interface ClientRecord {
  tokens: number;
  lastRefill: number;
}

export function createRateLimiter(options: {
  windowMs: number; // Duration of window in ms
  maxRequests: number; // Max requests allowed per window
  message?: string;
  keyPrefix?: string;
}) {
  const { windowMs, maxRequests, message = 'Too many requests. Please try again later.', keyPrefix = 'rl' } = options;
  const clients = new Map<string, ClientRecord>();

  // Periodic cleanup of stale clients every 5 minutes
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of clients.entries()) {
      if (now - record.lastRefill > windowMs * 2) {
        clients.delete(key);
      }
    }
  }, 5 * 60 * 1000).unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    // Derive client IP without blindly trusting spoofed X-Forwarded-For headers
    const ip = req.ip || req.socket.remoteAddress || '127.0.0.1';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();

    let record = clients.get(key);
    if (!record) {
      record = { tokens: maxRequests - 1, lastRefill: now };
      clients.set(key, record);
      return next();
    }

    const elapsed = now - record.lastRefill;
    if (elapsed > windowMs) {
      record.tokens = maxRequests - 1;
      record.lastRefill = now;
      return next();
    }

    if (record.tokens > 0) {
      record.tokens -= 1;
      return next();
    }

    // Rate limited
    const retryAfterSec = Math.ceil((windowMs - elapsed) / 1000);
    res.setHeader('Retry-After', retryAfterSec.toString());
    res.status(429).json(
      createErrorResponse('ERR_RATE_LIMITED', message, {
        requestId: req.headers['x-request-id'] as string,
        details: [
          {
            code: 'ERR_RATE_LIMITED',
            message: `Rate limit exceeded. Retry after ${retryAfterSec} seconds.`,
          },
        ],
      })
    );
  };
}

/**
 * Sensitive authentication rate limiter: 10 requests per minute per IP.
 */
export const authRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 10,
  message: 'Authentication rate limit exceeded. Please wait a minute before retrying.',
  keyPrefix: 'auth',
});

/**
 * Standard public/API rate limiter: 120 requests per minute per IP.
 */
export const generalRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
  message: 'Request rate limit exceeded. Please slow down your requests.',
  keyPrefix: 'general',
});

/**
 * Account-based login attempt limiter (AUTH-007):
 * Max 5 failed attempts per identifier per 15 minutes.
 */
export const accountLoginRateLimiter = (req: Request, res: Response, next: NextFunction): void => {
  const identifier = (req.body?.email || req.body?.identifier || '').toString().trim().toLowerCase();
  if (!identifier) {
    return next();
  }
  const limiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 5,
    message: 'Too many login attempts for this account. Please wait 15 minutes before retrying.',
    keyPrefix: `acct:${identifier}`,
  });
  return limiter(req, res, next);
};
