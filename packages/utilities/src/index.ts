/**
 * @riverridge/utilities
 * Canonical utility functions across the RIVERRIDGE monorepo.
 */

import type { ApiResponse, ApiErrorResponse, PaginationMeta } from '@riverridge/shared-types';

/**
 * Format integer minor units (paise) to Indian Rupee (INR) representation.
 * Strict standard: No floating point arithmetic for prices.
 * Example: 349000 -> "₹3,490.00"
 */
export function formatPaiseToInr(amountMinor: number): string {
  const isNegative = amountMinor < 0;
  const absAmount = Math.abs(amountMinor);
  const rupees = Math.floor(absAmount / 100);
  const paise = absAmount % 100;

  // Format integer portion according to Indian numbering system: XX,XX,XXX
  const rupeeStr = rupees.toString();
  let formattedRupees = '';

  if (rupeeStr.length <= 3) {
    formattedRupees = rupeeStr;
  } else {
    const lastThree = rupeeStr.substring(rupeeStr.length - 3);
    const otherDigits = rupeeStr.substring(0, rupeeStr.length - 3);
    const withCommas = otherDigits.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    formattedRupees = `${withCommas},${lastThree}`;
  }

  const paddedPaise = paise.toString().padStart(2, '0');
  const formatted = `₹${formattedRupees}.${paddedPaise}`;
  return isNegative ? `-${formatted}` : formatted;
}

/**
 * Parse string INR to minor units (paise).
 * Example: "3490.00" -> 349000
 */
export function parseInrToPaise(input: string): number {
  const sanitized = input.replace(/[₹,\s]/g, '');
  const parts = sanitized.split('.');
  const rupees = parseInt(parts[0] || '0', 10);
  const paise = parts[1] ? parseInt(parts[1].padEnd(2, '0').slice(0, 2), 10) : 0;
  return rupees * 100 + paise;
}

/**
 * Current UTC ISO Timestamp string.
 */
export function getUtcTimestamp(): string {
  return new Date().toISOString();
}

/**
 * Check if a given ISO timestamp has expired compared to now.
 */
export function isTimestampExpired(isoDateString: string): boolean {
  return new Date(isoDateString).getTime() <= Date.now();
}

/**
 * Build standardized successful ApiResponse envelope.
 */
export function createSuccessResponse<T>(data: T, meta?: { requestId?: string; pagination?: PaginationMeta }): ApiResponse<T> {
  return {
    success: true,
    data,
    meta: {
      timestamp: getUtcTimestamp(),
      ...meta,
    },
  };
}

/**
 * Build standardized ApiErrorResponse envelope.
 */
export function createErrorResponse(
  code: string,
  message: string,
  options?: { details?: ApiErrorResponse['error']['details']; requestId?: string }
): ApiErrorResponse {
  return {
    success: false,
    error: {
      code,
      message,
      details: options?.details,
      requestId: options?.requestId,
      timestamp: getUtcTimestamp(),
    },
  };
}

/**
 * Bounded retry wrapper with exponential backoff and jitter.
 * Designed for PostgreSQL concurrency conflicts (deadlock_detected, serialization_failure).
 */
export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: {
    maxAttempts?: number;
    baseDelayMs?: number;
    maxDelayMs?: number;
    shouldRetry?: (error: unknown) => boolean;
  } = {}
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 25;
  const maxDelayMs = options.maxDelayMs ?? 200;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await operation(attempt);
    } catch (err) {
      lastError = err;
      if (attempt === maxAttempts || (options.shouldRetry && !options.shouldRetry(err))) {
        throw err;
      }

      // Calculate exponential delay with full jitter: random(0, min(maxDelay, baseDelay * 2^(attempt-1)))
      const expDelay = Math.min(maxDelayMs, baseDelayMs * Math.pow(2, attempt - 1));
      const jitterDelay = Math.floor(Math.random() * expDelay);
      await new Promise((resolve) => setTimeout(resolve, jitterDelay));
    }
  }

  throw lastError;
}
