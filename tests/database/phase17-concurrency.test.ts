import { describe, it, expect, afterAll } from 'vitest';
import { prisma } from '../../apps/api/src/lib/prisma';
import { financeCoreService } from '../../apps/api/src/modules/finance/finance-core.service';

describe('Phase 17 — Database Concurrency & Idempotency Tests', () => {
  const createdKeys: string[] = [];

  afterAll(async () => {
    if (createdKeys.length > 0) {
      await prisma.journalEntry.deleteMany({
        where: { sourceEventKey: { in: createdKeys } },
      });
    }
  });

  it('INT-007: Concurrent ensureDefaults() invocations succeed without duplicate key conflicts', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => financeCoreService.ensureDefaults())
    );
    expect(results.length).toBe(10);

    const policies = await prisma.financePolicy.count({ where: { policyCode: 'DEMO_INR_FIFO' } });
    const openPeriods = await prisma.financialPeriod.count({ where: { periodCode: 'FY2026-27-OPEN' } });
    expect(policies).toBe(1);
    expect(openPeriods).toBe(1);
  });

  it('INT-003: Concurrent postBusinessEvent() calls with same sourceEventKey produce exactly one JournalEntry', async () => {
    const key = `P17_RACE_EVENT:${Date.now()}`;
    createdKeys.push(key);

    const outcomes = await Promise.allSettled(
      Array.from({ length: 6 }, () =>
        financeCoreService.postBusinessEvent({
          sourceEventKey: key,
          sourceType: 'CONCURRENCY_TEST',
          sourceId: 'race-1',
          eventType: 'FG_RECEIPT_CAPITALIZATION',
          description: 'Concurrent GL posting race test',
          lines: [
            { accountCode: '1220', debitPaise: 50000, creditPaise: 0 },
            { accountCode: '1210', debitPaise: 0, creditPaise: 50000 },
          ],
        })
      )
    );

    const fulfilled = outcomes.filter((o) => o.status === 'fulfilled');
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);

    const count = await prisma.journalEntry.count({ where: { sourceEventKey: key } });
    expect(count).toBe(1);
  });
});
