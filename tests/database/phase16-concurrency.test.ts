import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { randomUUID } from 'crypto';
import { prisma } from '../../apps/api/src/lib/prisma';
import { financeCoreService } from '../../apps/api/src/modules/finance/finance-core.service';
import { financeValuationService } from '../../apps/api/src/modules/finance/finance-valuation.service';

describe('Phase 16 — Finance & Cost Layer PostgreSQL Concurrency Suite', () => {
  let workerId = '';
  let warehouseId = '';
  let periodId = '';
  let cashAccId = '';
  let capAccId = '';

  beforeAll(async () => {
    await financeCoreService.ensureDefaults();
    const w = await prisma.worker.findFirstOrThrow({ where: { employeeCode: 'EMP-001' } });
    workerId = w.id;
    const wh = await prisma.warehouse.findFirstOrThrow({ orderBy: { code: 'asc' } });
    warehouseId = wh.id;
    const per = await prisma.financialPeriod.findFirstOrThrow({ where: { status: 'OPEN' } });
    periodId = per.id;
    const cash = await prisma.account.findUniqueOrThrow({ where: { accountCode: '1000' } });
    const cap = await prisma.account.findUniqueOrThrow({ where: { accountCode: '3000' } });
    cashAccId = cash.id;
    capAccId = cap.id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('C01: Concurrent duplicate sourceEventKey journal postings produce exactly one JournalEntry', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const key = `CONC-JRN-${suffix}`;

    const [a, b] = await Promise.all([
      financeCoreService.createJournalEntry(
        {
          periodId,
          transactionDate: new Date().toISOString(),
          sourceType: 'ConcurrencyTest',
          sourceId: suffix,
          eventType: 'TEST_POST',
          sourceEventKey: key,
          description: 'Concurrent posting test',
          autoPost: true,
          lines: [
            { accountId: cashAccId, debitPaise: 10000, creditPaise: 0 },
            { accountId: capAccId, debitPaise: 0, creditPaise: 10000 },
          ],
        },
        workerId
      ).catch(() => null),
      financeCoreService.createJournalEntry(
        {
          periodId,
          transactionDate: new Date().toISOString(),
          sourceType: 'ConcurrencyTest',
          sourceId: suffix,
          eventType: 'TEST_POST',
          sourceEventKey: key,
          description: 'Concurrent posting test',
          autoPost: true,
          lines: [
            { accountId: cashAccId, debitPaise: 10000, creditPaise: 0 },
            { accountId: capAccId, debitPaise: 0, creditPaise: 10000 },
          ],
        },
        workerId
      ).catch(() => null),
    ]);

    expect(a !== null || b !== null).toBe(true);
    const count = await prisma.journalEntry.count({ where: { sourceEventKey: key } });
    expect(count).toBe(1);
  });

  it('C02: Concurrent FIFO cost-layer consumptions cannot drive remainingQuantity negative', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const variant = await prisma.productVariant.findFirstOrThrow();

    const lyr = await financeValuationService.createCostLayer({
      inventoryType: 'FINISHED_GOODS',
      variantId: variant.id,
      warehouseId,
      sourceType: 'ConcurrencyLayer',
      sourceId: suffix,
      quantity: 10,
      unitCostPaise: 50000,
      valuationMethod: 'FIFO',
      isEstimatedCost: false,
    });

    const results = await Promise.allSettled([
      financeValuationService.consumeCostLayers({ inventoryType: 'FINISHED_GOODS', variantId: variant.id, warehouseId, quantity: 8 }),
      financeValuationService.consumeCostLayers({ inventoryType: 'FINISHED_GOODS', variantId: variant.id, warehouseId, quantity: 8 }),
    ]);

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    expect(fulfilled.length).toBeGreaterThanOrEqual(1);

    const updated = await prisma.inventoryCostLayer.findUniqueOrThrow({ where: { id: lyr.id } });
    expect(Number(updated.remainingQuantity)).toBeGreaterThanOrEqual(0);
  });

  it('C03: Concurrent journal reversals allow only one reversal for a posted journal', async () => {
    const suffix = randomUUID().slice(0, 6).toUpperCase();
    const j = await financeCoreService.createJournalEntry(
      {
        periodId,
        transactionDate: new Date().toISOString(),
        sourceType: 'ConcurrencyRev',
        sourceId: suffix,
        eventType: 'TEST_REV',
        sourceEventKey: `CONC-REV-${suffix}`,
        description: 'To be reversed',
        autoPost: true,
        lines: [
          { accountId: cashAccId, debitPaise: 5000, creditPaise: 0 },
          { accountId: capAccId, debitPaise: 0, creditPaise: 5000 },
        ],
      },
      workerId
    );

    const results = await Promise.allSettled([
      financeCoreService.reverseJournal(j.id, 'Concurrent rev 1', workerId),
      financeCoreService.reverseJournal(j.id, 'Concurrent rev 2', workerId),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled').length).toBe(1);
    expect(results.filter((r) => r.status === 'rejected').length).toBe(1);
  });
});
