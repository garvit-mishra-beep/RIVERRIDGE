import request from 'supertest';
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { prisma } from '../../../apps/api/src/lib/prisma';
import { discoverAllEndpoints } from '../api-inventory';
import {
  CompleteEndpointRecord,
  getCsrf,
  runMeasuredEndpoint,
} from '../benchmark-core';

export async function benchmarkDomainFinance(
  app: Express,
  ownerCookie: string,
  beforeBaselines: Map<string, number>,
  progress: Record<string, CompleteEndpointRecord>,
  onBatchSave: () => void
): Promise<void> {
  const finMuts = discoverAllEndpoints().filter(
    (e) => e.module === 'worker/finance' && e.isMutation
  );
  if (finMuts.every((e) => progress[`${e.method} ${e.path}`]?.classification === 'Successfully benchmarked')) {
    return;
  }
  const csrf = await getCsrf(app);
  const suf = randomUUID().slice(0, 6).toUpperCase();
  const wh = await prisma.warehouse.findFirstOrThrow({
    where: { isActive: true, stockPositions: { some: {} } },
    orderBy: { code: 'asc' },
  });
  const mat = await prisma.rawMaterial.findFirstOrThrow();
  const accounts = await prisma.account.findMany({ where: { isActive: true, isSummaryOnly: false }, take: 2 });

  // 1. POST /api/v1/worker/finance/periods
  const periodIds: string[] = [];
  if (progress['POST /api/v1/worker/finance/periods']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/periods'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/periods',
      module: 'worker/finance',
      scenario: 'Open new accounting financial period',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/finance/periods')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            periodCode: `P18F-${suf}-${i}`,
            fiscalYear: 'FY2026-27',
            startDate: '2026-12-01T00:00:00.000Z',
            endDate: '2026-12-31T23:59:59.999Z',
          });
        if (res.body?.data?.id) periodIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  while (periodIds.length < 5) {
    const p = await prisma.financialPeriod.create({
      data: {
        periodCode: `P18FX-${suf}-${periodIds.length}`,
        fiscalYear: 'FY2026-27',
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        endDate: new Date('2026-12-31T23:59:59.999Z'),
        status: 'OPEN',
      },
    });
    periodIds.push(p.id);
  }

  // 2. POST /api/v1/worker/finance/accounts
  if (progress['POST /api/v1/worker/finance/accounts']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/accounts'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/accounts',
      module: 'worker/finance',
      scenario: 'Create Chart of Accounts general ledger account',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/finance/accounts')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            accountCode: `9${suf.slice(0, 4)}${i}`,
            name: `Bench Ledger ${suf} ${i}`,
            category: 'EXPENSE',
            normalBalance: 'DEBIT',
          });
        return { res };
      },
    });
    onBatchSave();
  }

  // 3. POST /api/v1/worker/finance/journals (DRAFT journals -> then post -> then reverse!)
  const journalIds: string[] = [];
  if (progress['POST /api/v1/worker/finance/journals']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/journals'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/journals',
      module: 'worker/finance',
      scenario: 'Create balanced double-entry draft journal entry',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/finance/journals')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            periodId: periodIds[i],
            transactionDate: '2026-12-03T10:00:00.000Z',
            sourceType: 'MANUAL',
            sourceId: `fin-b-${suf}-${i}`,
            eventType: 'BENCHMARK_ENTRY',
            sourceEventKey: `fin-key-${suf}-${i}`,
            description: `Perf Benchmark Journal ${i}`,
            autoPost: false,
            lines: [
              { accountId: accounts[0].id, debitPaise: 10000, creditPaise: 0 },
              { accountId: accounts[1].id, debitPaise: 0, creditPaise: 10000 },
            ],
          });
        if (res.body?.data?.id) journalIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  // 4. POST /api/v1/worker/finance/journals/:id/post
  if (progress['POST /api/v1/worker/finance/journals/:id/post']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/journals/:id/post'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/journals/:id/post',
      module: 'worker/finance',
      scenario: 'Post validated double-entry journal to immutable ledger',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/finance/journals/${journalIds[i]}/post`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'POSTED' };
      },
    });
    onBatchSave();
  }

  // 5. POST /api/v1/worker/finance/journals/:id/reverse
  if (progress['POST /api/v1/worker/finance/journals/:id/reverse']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/journals/:id/reverse'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/journals/:id/reverse',
      module: 'worker/finance',
      scenario: 'Create immutable compensating reversal journal',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/finance/journals/${journalIds[i]}/reverse`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({ reason: 'Compensating benchmark cleanup' });
        return { res };
      },
    });
    onBatchSave();
  }

  // 6. Operating Expenses: POST & POST approve
  const expIds: string[] = [];
  if (progress['POST /api/v1/worker/finance/expenses']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/expenses'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/expenses',
      module: 'worker/finance',
      scenario: 'Record operating expense voucher with idempotency key',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/finance/expenses')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            expenseDate: '2026-12-03T12:00:00.000Z',
            category: 'Utilities',
            amountPaise: 50000,
            payee: `BESCOM Bench ${i}`,
            description: `Workshop electricity ${i}`,
            idempotencyKey: `exp-b-${suf}-${i}`,
          });
        if (res.body?.data?.id) expIds.push(res.body.data.id);
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/finance/expenses/:id/approve']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/expenses/:id/approve'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/expenses/:id/approve',
      module: 'worker/finance',
      scenario: 'Approve operating expense and post GL settlement journal',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/finance/expenses/${expIds[i]}/approve`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'PAID' };
      },
    });
    onBatchSave();
  }

  // 7. POST /api/v1/worker/finance/budgets
  if (progress['POST /api/v1/worker/finance/budgets']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/budgets'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/budgets',
      module: 'worker/finance',
      scenario: 'Create department/category financial budget allocation',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/finance/budgets')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            budgetCode: `BDG-${suf}-${i}`,
            periodId: periodIds[i],
            category: 'Utilities',
            metricType: 'EXPENSE_LIMIT',
            amountPaise: 500000,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  // 8. Cost layers: create & consume
  if (progress['POST /api/v1/worker/finance/cost-layers']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/cost-layers'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/cost-layers',
      module: 'worker/finance',
      scenario: 'Create FIFO/Weighted-Avg inventory valuation cost layer',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 201,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post('/api/v1/worker/finance/cost-layers')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            inventoryType: 'RAW_MATERIAL',
            materialId: mat.id,
            warehouseId: wh.id,
            sourceType: 'BenchValuation',
            sourceId: `${suf}-${i}`,
            quantity: 20,
            unitCostPaise: 25000,
            valuationMethod: 'FIFO',
          });
        return { res };
      },
    });
    onBatchSave();
  }

  if (progress['POST /api/v1/worker/finance/cost-layers/consume']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/cost-layers/consume'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/cost-layers/consume',
      module: 'worker/finance',
      scenario: 'Consume inventory valuation cost layers in FIFO order',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async () => {
        const res = await request(app)
          .post('/api/v1/worker/finance/cost-layers/consume')
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token)
          .send({
            inventoryType: 'RAW_MATERIAL',
            materialId: mat.id,
            warehouseId: wh.id,
            quantity: 5,
          });
        return { res };
      },
    });
    onBatchSave();
  }

  // 9. Close periods at the end (after journals are posted/reversed)
  if (progress['POST /api/v1/worker/finance/periods/:id/close']?.classification !== 'Successfully benchmarked') {
    progress['POST /api/v1/worker/finance/periods/:id/close'] = await runMeasuredEndpoint({
      method: 'POST',
      route: '/api/v1/worker/finance/periods/:id/close',
      module: 'worker/finance',
      scenario: 'Close financial period and lock future postings',
      authRole: 'WORKER (EMP-001)',
      expectedStatus: 200,
      sampleSize: 5,
      beforeBaselines,
      execIteration: async (i) => {
        const res = await request(app)
          .post(`/api/v1/worker/finance/periods/${periodIds[i]}/close`)
          .set('Cookie', `${ownerCookie}; ${csrf.cookie}`)
          .set('X-CSRF-Token', csrf.token);
        return { res, verifyDb: async () => res.body?.data?.status === 'CLOSED' };
      },
    });
    onBatchSave();
  }
}
