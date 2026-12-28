import '../setup';
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { prisma } from '../../apps/api/src/lib/prisma';
import { closeDbPool } from '../../apps/api/src/lib/db';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import { discoverAllEndpoints } from './api-inventory';

interface MutationResult {
  method: string;
  endpoint: string;
  module: string;
  audience: string;
  sampleSize: number;
  status: number;
  medianMs: number;
  p95Ms: number;
  maxMs: number;
  payloadBytes: number;
  budgetMs: number;
  withinBudget: boolean;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

async function main() {
  const app = createApp();

  const csrfRes = await request(app).get('/api/v1/public/csrf-token');
  const csrfToken = csrfRes.body.data.csrfToken as string;
  const csrfCookie =
    csrfRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`))?.split(';')[0] || '';

  const ownerLoginRes = await request(app)
    .post('/api/v1/worker/auth/login')
    .set('Cookie', csrfCookie)
    .set('X-CSRF-Token', csrfToken)
    .send({ identifier: 'EMP-001', password: getPersonaPlaintextPassword('OWNER') });
  const ownerCookie =
    ownerLoginRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))?.split(';')[0] || '';

  const custRes = await request(app)
    .post('/api/v1/customer/auth/login')
    .set('Cookie', csrfCookie)
    .set('X-CSRF-Token', csrfToken)
    .send({ email: 'arjun.sharma@example.com', password: getPersonaPlaintextPassword('CUSTOMER') });
  const custCookie =
    custRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))?.split(';')[0] || '';

  const variant = await prisma.productVariant.findFirst({
    where: { stockPositions: { some: { available: { gte: 5 }, pool: 'ONLINE' } } },
    select: { id: true, productId: true },
  });
  const bomVersion = await prisma.bOMVersion.findFirst({ where: { status: 'APPROVED' }, select: { id: true } });
  const openPeriod = await prisma.financialPeriod.findFirst({ where: { status: 'OPEN' }, select: { id: true } });
  const accounts = await prisma.account.findMany({ where: { isActive: true, isSummaryOnly: false }, take: 2 });

  const mutationResults: MutationResult[] = [];
  const createdJournalIds: string[] = [];
  const createdPlanRunIds: string[] = [];

  async function benchMutation(
    method: 'POST' | 'PATCH' | 'DELETE',
    endpoint: string,
    module: string,
    audience: 'PUBLIC' | 'CUSTOMER' | 'WORKER',
    budgetMs: number,
    n: number,
    fn: (iter: number) => Promise<request.Response>
  ) {
    const times: number[] = [];
    let lastStatus = 0;
    let payloadBytes = 0;
    for (let i = 0; i < n; i++) {
      const t0 = performance.now();
      const res = await fn(i);
      times.push(performance.now() - t0);
      lastStatus = res.status;
      payloadBytes = Buffer.byteLength(res.text || '', 'utf8');
    }
    const sorted = [...times].sort((a, b) => a - b);
    const medianMs = percentile(sorted, 50);
    const p95Ms = percentile(sorted, 95);
    const maxMs = sorted[sorted.length - 1] ? Number(sorted[sorted.length - 1].toFixed(2)) : 0;
    mutationResults.push({
      method,
      endpoint,
      module,
      audience,
      sampleSize: n,
      status: lastStatus,
      medianMs,
      p95Ms,
      maxMs,
      payloadBytes,
      budgetMs,
      withinBudget: p95Ms <= budgetMs && lastStatus >= 200 && lastStatus < 400,
    });
  }

  // 1. Worker Auth Login (EMP-003)
  await benchMutation('POST', '/api/v1/worker/auth/login', 'worker/auth', 'WORKER', 300, 3, () =>
    request(app)
      .post('/api/v1/worker/auth/login')
      .set('Cookie', csrfCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({ identifier: 'EMP-002', password: getPersonaPlaintextPassword('MANAGER') })
  );

  // 2. Customer Auth Login
  await benchMutation('POST', '/api/v1/customer/auth/login', 'customer/auth', 'CUSTOMER', 300, 3, () =>
    request(app)
      .post('/api/v1/customer/auth/login')
      .set('Cookie', csrfCookie)
      .set('X-CSRF-Token', csrfToken)
      .send({ email: 'arjun.sharma@example.com', password: getPersonaPlaintextPassword('CUSTOMER') })
  );

  // 3. Wishlist Add & Remove
  if (variant) {
    await benchMutation('POST', '/api/v1/customer/wishlist/items', 'customer/wishlist', 'CUSTOMER', 300, 5, () =>
      request(app)
        .post('/api/v1/customer/wishlist/items')
        .set('Cookie', `${custCookie}; ${csrfCookie}`)
        .set('X-CSRF-Token', csrfToken)
        .send({ productId: variant.productId })
    );
    await benchMutation('DELETE', '/api/v1/customer/wishlist/items/:productId', 'customer/wishlist', 'CUSTOMER', 300, 5, () =>
      request(app)
        .delete(`/api/v1/customer/wishlist/items/${variant.productId}`)
        .set('Cookie', `${custCookie}; ${csrfCookie}`)
        .set('X-CSRF-Token', csrfToken)
    );
  }

  // 4. Cart Add, Update, Delete
  if (variant) {
    let addedCartItemId = '';
    await benchMutation('POST', '/api/v1/customer/cart/items', 'customer/cart', 'CUSTOMER', 300, 3, async () => {
      const res = await request(app)
        .post('/api/v1/customer/cart/items')
        .set('Cookie', `${custCookie}; ${csrfCookie}`)
        .set('X-CSRF-Token', csrfToken)
        .send({ variantId: variant.id, quantity: 1 });
      if (res.body?.data?.items?.[0]?.id) addedCartItemId = res.body.data.items[0].id;
      return res;
    });
    if (addedCartItemId) {
      await benchMutation('PATCH', '/api/v1/customer/cart/items/:itemId', 'customer/cart', 'CUSTOMER', 300, 3, () =>
        request(app)
          .patch(`/api/v1/customer/cart/items/${addedCartItemId}`)
          .set('Cookie', `${custCookie}; ${csrfCookie}`)
          .set('X-CSRF-Token', csrfToken)
          .send({ quantity: 2 })
      );
      await benchMutation('DELETE', '/api/v1/customer/cart/items/:itemId', 'customer/cart', 'CUSTOMER', 300, 1, () =>
        request(app)
          .delete(`/api/v1/customer/cart/items/${addedCartItemId}`)
          .set('Cookie', `${custCookie}; ${csrfCookie}`)
          .set('X-CSRF-Token', csrfToken)
      );
    }
  }

  // 5. Engineering BOM Explosion (GET compute)
  if (bomVersion) {
    await benchMutation('GET' as any, '/api/v1/worker/engineering/bom-versions/:versionId/explode', 'worker/engineering', 'WORKER', 500, 5, () =>
      request(app)
        .get(`/api/v1/worker/engineering/bom-versions/${bomVersion.id}/explode?quantity=100`)
        .set('Cookie', `${ownerCookie}; ${csrfCookie}`)
    );
  }

  // 6. Planning MRP Run
  await benchMutation('POST', '/api/v1/worker/planning/runs', 'worker/planning', 'WORKER', 3000, 2, async (i) => {
    const res = await request(app)
      .post('/api/v1/worker/planning/runs')
      .set('Cookie', `${ownerCookie}; ${csrfCookie}`)
      .set('X-CSRF-Token', csrfToken)
      .send({ scenarioName: `P18.1 Bench Run ${Date.now()}-${i}` });
    if (res.body?.data?.id) createdPlanRunIds.push(res.body.data.id);
    return res;
  });

  // 7. Finance Journal Creation
  if (openPeriod && accounts.length >= 2) {
    await benchMutation('POST', '/api/v1/worker/finance/journals', 'worker/finance', 'WORKER', 300, 3, async (i) => {
      const res = await request(app)
        .post('/api/v1/worker/finance/journals')
        .set('Cookie', `${ownerCookie}; ${csrfCookie}`)
        .set('X-CSRF-Token', csrfToken)
        .send({
          periodId: openPeriod.id,
          transactionDate: new Date().toISOString(),
          sourceType: 'MANUAL',
          sourceId: `bench-${Date.now()}-${i}`,
          eventType: 'BENCHMARK_ENTRY',
          description: 'Phase 18.1 Mutation Benchmark',
          autoPost: false,
          lines: [
            { accountId: accounts[0].id, debitPaise: 10000, creditPaise: 0 },
            { accountId: accounts[1].id, debitPaise: 0, creditPaise: 10000 },
          ],
        });
      if (res.body?.data?.id) createdJournalIds.push(res.body.data.id);
      return res;
    });
  }

  // Cleanup temp benchmark records
  if (createdJournalIds.length > 0) {
    await prisma.journalEntry.deleteMany({ where: { id: { in: createdJournalIds } } });
  }
  if (createdPlanRunIds.length > 0) {
    await prisma.planningRun.deleteMany({ where: { id: { in: createdPlanRunIds } } });
  }

  const outDir = path.resolve(process.cwd(), 'docs/phases/reports/phase-18.1');
  const mutCsvPath = path.join(outDir, 'PHASE_18_1_MUTATION_BENCHMARK.csv');
  const mutHeader = 'method,endpoint,module,audience,sampleSize,status,medianMs,p95Ms,maxMs,payloadBytes,budgetMs,withinBudget';
  fs.writeFileSync(
    mutCsvPath,
    [
      mutHeader,
      ...mutationResults.map((r) =>
        [r.method, `"${r.endpoint}"`, r.module, r.audience, r.sampleSize, r.status, r.medianMs, r.p95Ms, r.maxMs, r.payloadBytes, r.budgetMs, r.withinBudget].join(',')
      ),
    ].join('\n'),
    'utf8'
  );

  // Merge AFTER GET benchmark CSV + Mutation benchmark CSV -> PHASE_18_1_COMPLETE_API_COVERAGE.csv
  const afterCsvPath = path.join(outDir, 'PHASE_18_1_API_BENCHMARK_AFTER.csv');
  const afterLines = fs.readFileSync(afterCsvPath, 'utf8').trim().split('\n').slice(1);
  const getMap = new Map<string, string[]>();
  for (const line of afterLines) {
    const cols = line.split(',');
    const key = `${cols[0]} ${cols[1].replace(/"/g, '')}`;
    getMap.set(key, cols);
  }
  const mutMap = new Map<string, MutationResult>();
  for (const m of mutationResults) {
    mutMap.set(`${m.method} ${m.endpoint}`, m);
  }

  const allEndpoints = discoverAllEndpoints();
  let testedTotal = 0;
  let unverifiedTotal = 0;
  const covLines = ['method,endpoint,module,audience,isMutation,tested,status,sampleSize,medianMs,p95Ms,payloadBytes,budgetMs,verdict'];
  for (const ep of allEndpoints) {
    const key = `${ep.method} ${ep.path}`;
    const mut = mutMap.get(key);
    const getRow = getMap.get(key);
    if (mut) {
      testedTotal++;
      covLines.push(
        [ep.method, `"${ep.path}"`, ep.module, ep.audience, true, true, mut.status, mut.sampleSize, mut.medianMs, mut.p95Ms, mut.payloadBytes, mut.budgetMs, mut.withinBudget ? 'PASS' : 'OVER_BUDGET'].join(',')
      );
    } else if (getRow && getRow[5] === 'true') {
      testedTotal++;
      covLines.push(
        [ep.method, `"${ep.path}"`, ep.module, ep.audience, false, true, getRow[8], getRow[7], getRow[11], getRow[13], getRow[15], getRow[16], getRow[17] === 'true' ? 'PASS' : 'OVER_BUDGET'].join(',')
      );
    } else {
      unverifiedTotal++;
      const reason = ep.isMutation
        ? 'UNVERIFIED_DIRECT_BENCHMARK (covered by Vitest integration/concurrency suites)'
        : 'UNVERIFIED_EPHEMERAL_PARAM (requires runtime ID such as checkoutSessionId/mediaId/sizeGuideId)';
      covLines.push(
        [ep.method, `"${ep.path}"`, ep.module, ep.audience, ep.isMutation, false, 0, 0, 0, 0, 0, 300, `"${reason}"`].join(',')
      );
    }
  }
  fs.writeFileSync(path.join(outDir, 'PHASE_18_1_COMPLETE_API_COVERAGE.csv'), covLines.join('\n'), 'utf8');

  console.log(`\n=== Complete API Coverage Summary ===`);
  console.log(`Total Discovered: ${allEndpoints.length} | Individually Benchmarked: ${testedTotal} (${((testedTotal / allEndpoints.length) * 100).toFixed(1)}%) | Unverified in Direct Loop: ${unverifiedTotal}`);
  for (const m of mutationResults) {
    console.log(`  ${m.method} ${m.endpoint}: med=${m.medianMs}ms p95=${m.p95Ms}ms status=${m.status} budget=${m.budgetMs}ms [${m.withinBudget ? 'PASS' : 'FAIL'}]`);
  }

  await prisma.$disconnect();
  await closeDbPool();
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  await closeDbPool();
  process.exit(1);
});
