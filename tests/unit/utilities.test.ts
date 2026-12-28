import { describe, it, expect } from 'vitest';
import {
  formatPaiseToInr,
  parseInrToPaise,
  isTimestampExpired,
  withRetry,
  createSuccessResponse,
  createErrorResponse,
} from '@riverridge/utilities';

describe('Utility Functions (@riverridge/utilities)', () => {
  describe('formatPaiseToInr', () => {
    it('correctly formats zero paise', () => {
      expect(formatPaiseToInr(0)).toBe('₹0.00');
    });

    it('formats small amounts', () => {
      expect(formatPaiseToInr(50)).toBe('₹0.50');
      expect(formatPaiseToInr(100)).toBe('₹1.00');
    });

    it('formats typical garment prices with Indian comma grouping', () => {
      expect(formatPaiseToInr(349000)).toBe('₹3,490.00');
      expect(formatPaiseToInr(499900)).toBe('₹4,999.00');
      expect(formatPaiseToInr(12500000)).toBe('₹1,25,000.00');
      expect(formatPaiseToInr(1120000000)).toBe('₹1,12,00,000.00');
    });

    it('handles negative amounts (e.g. refunds / credits)', () => {
      expect(formatPaiseToInr(-349000)).toBe('-₹3,490.00');
    });
  });

  describe('parseInrToPaise', () => {
    it('converts string INR with symbols to integer minor units', () => {
      expect(parseInrToPaise('₹3,490.00')).toBe(349000);
      expect(parseInrToPaise('3490')).toBe(349000);
      expect(parseInrToPaise('1,25,000.50')).toBe(12500050);
    });
  });

  describe('isTimestampExpired', () => {
    it('identifies past timestamps as expired', () => {
      const past = new Date(Date.now() - 60000).toISOString();
      expect(isTimestampExpired(past)).toBe(true);
    });

    it('identifies future timestamps as active', () => {
      const future = new Date(Date.now() + 60000).toISOString();
      expect(isTimestampExpired(future)).toBe(false);
    });
  });

  describe('createSuccessResponse & createErrorResponse', () => {
    it('creates standard success envelope', () => {
      const res = createSuccessResponse({ id: 'test' });
      expect(res.success).toBe(true);
      expect(res.data).toEqual({ id: 'test' });
      expect(res.meta?.timestamp).toBeDefined();
    });

    it('creates standard error envelope', () => {
      const res = createErrorResponse('ERR_TEST', 'Test message');
      expect(res.success).toBe(false);
      expect(res.error.code).toBe('ERR_TEST');
      expect(res.error.message).toBe('Test message');
      expect(res.error.timestamp).toBeDefined();
    });
  });

  describe('withRetry', () => {
    it('returns result on first attempt when operation succeeds', async () => {
      let attempts = 0;
      const result = await withRetry(async () => {
        attempts++;
        return 'success';
      });
      expect(result).toBe('success');
      expect(attempts).toBe(1);
    });

    it('retries up to maxAttempts on failure and succeeds', async () => {
      let attempts = 0;
      const result = await withRetry(
        async () => {
          attempts++;
          if (attempts < 3) throw new Error('Deadlock simulation');
          return 'recovered';
        },
        { maxAttempts: 3, baseDelayMs: 5, maxDelayMs: 20 }
      );
      expect(result).toBe('recovered');
      expect(attempts).toBe(3);
    });

    it('throws last error if all attempts fail', async () => {
      let attempts = 0;
      await expect(
        withRetry(
          async () => {
            attempts++;
            throw new Error('Persistent conflict');
          },
          { maxAttempts: 3, baseDelayMs: 5, maxDelayMs: 20 }
        )
      ).rejects.toThrow('Persistent conflict');
      expect(attempts).toBe(3);
    });
  });
});
