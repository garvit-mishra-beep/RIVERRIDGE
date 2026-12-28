import '../setup';
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app';
import { prisma } from '../../apps/api/src/lib/prisma';
import { closeDbPool } from '../../apps/api/src/lib/db';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import { discoverAllEndpoints, DiscoveredEndpoint } from './api-inventory';

if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('riverridge_dev')) {
  throw new Error('[SAFETY ABORT] api-benchmark requires an isolated test DATABASE_URL.');
}

interface BenchmarkRow {
  method: string;
  endpoint: string;
  module: string;
  audience: string;
  isMutation: boolean;
  tested: boolean;
  skipReason: string;
  sampleSize: number;
  status: number;
  firstMs: number;
  minMs: number;
  medianMs: number;
  meanMs: number;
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

function getBudgetMs(ep: DiscoveredEndpoint): number {
  if (ep.path.includes('/planning/')) return 3000;
  if (ep.path.includes('/finance/analytics') || ep.path.includes('/finance/statements') || ep.path.includes('/finance/valuation') || ep.path.includes('/finance/profitability')) return 1000;
  if (ep.path.includes('/dashboard/')) return 500;
  if (ep.isMutation) return 300;
  if (ep.path.includes(':') || ep.path.includes('/health') || ep.path.includes('/ready') || ep.path.includes('/me') || ep.path.includes('/ping') || ep.path.includes('/csrf-token')) return 100;
  return 200;
}

async function resolveFixtures() {
  const [
    product,
    variant,
    category,
    collection,
    order,
    ret,
    refund,
    warehouse,
    stockPos,
    batch,
    po,
    supplier,
    material,
    bom,
    worker,
    role,
    buyer,
    wsOrder,
    transfer,
    count,
    run,
    roll,
    period,
  ] = await Promise.all([
    prisma.product.findFirst({ select: { id: true, slug: true } }),
    prisma.productVariant.findFirst({ select: { id: true, sku: true } }),
    prisma.category.findFirst({ select: { id: true, slug: true } }),
    prisma.collection.findFirst({ select: { id: true, slug: true } }),
    prisma.retailOrder.findFirst({
      where: { customer: { email: 'arjun.sharma@example.com' } },
      select: { id: true, orderNumber: true },
    }),
    prisma.returnRequest.findFirst({ select: { id: true, returnNumber: true } }),
    prisma.refundRecord.findFirst({ select: { id: true, refundNumber: true } }),
    prisma.warehouse.findFirst({ select: { id: true } }),
    prisma.stockPosition.findFirst({ select: { id: true } }),
    prisma.manufacturingBatch.findFirst({ select: { id: true } }),
    prisma.purchaseOrder.findFirst({ select: { id: true } }),
    prisma.supplier.findFirst({ select: { id: true } }),
    prisma.rawMaterial.findFirst({ select: { id: true } }),
    prisma.bOM.findFirst({ include: { versions: { take: 1 } } }),
    prisma.worker.findFirst({ select: { id: true } }),
    prisma.role.findFirst({ select: { id: true } }),
    prisma.wholesaleBuyer.findFirst({ select: { id: true } }),
    prisma.wholesaleOrder.findFirst({ select: { id: true } }),
    prisma.stockTransfer.findFirst({ select: { id: true } }),
    prisma.stockCount.findFirst({ select: { id: true } }),
    prisma.planningRun.findFirst({ select: { id: true } }),
    prisma.fabricRoll.findFirst({ select: { id: true, rollCode: true } }),
    prisma.financialPeriod.findFirst({ select: { id: true } }),
  ]);

  return {
    productId: product?.id || '',
    productSlug: product?.slug || '',
    variantId: variant?.id || '',
    sku: variant?.sku || '',
    categoryId: category?.id || '',
    categorySlug: category?.slug || 'shirts',
    collectionId: collection?.id || '',
    collectionSlug: collection?.slug || 'sovereign',
    orderId: order?.id || '',
    orderNumber: order?.orderNumber || '',
    returnId: ret?.id || '',
    returnNumber: ret?.returnNumber || '',
    refundId: refund?.id || '',
    refundNumber: refund?.refundNumber || '',
    warehouseId: warehouse?.id || '',
    stockId: stockPos?.id || '',
    batchId: batch?.id || '',
    poId: po?.id || '',
    supplierId: supplier?.id || '',
    materialId: material?.id || '',
    bomId: bom?.id || '',
    bomVersionId: bom?.versions?.[0]?.id || '',
    workerId: worker?.id || '',
    roleId: role?.id || '',
    buyerId: buyer?.id || '',
    wsOrderId: wsOrder?.id || '',
    transferId: transfer?.id || '',
    countId: count?.id || '',
    runId: run?.id || '',
    rollCode: roll?.rollCode || '',
    periodId: period?.id || '',
  };
}

function resolvePathParams(ep: DiscoveredEndpoint, fx: Awaited<ReturnType<typeof resolveFixtures>>): string | null {
  let p = ep.path;
  if (p.includes(':slug')) {
    if (p.includes('/collections/')) p = p.replace(':slug', fx.collectionSlug);
    else p = p.replace(':slug', fx.productSlug);
  }
  if (p.includes(':sku')) p = p.replace(':sku', fx.sku);
  if (p.includes(':productId')) p = p.replace(':productId', fx.productId);
  if (p.includes(':variantId')) p = p.replace(':variantId', fx.variantId);
  if (p.includes(':categoryId')) p = p.replace(':categoryId', fx.categoryId);
  if (p.includes(':collectionId')) p = p.replace(':collectionId', fx.collectionId);
  if (p.includes(':orderNumber')) p = p.replace(':orderNumber', fx.orderNumber);
  if (p.includes(':returnNumber')) p = p.replace(':returnNumber', fx.returnNumber);
  if (p.includes(':refundNumber')) p = p.replace(':refundNumber', fx.refundNumber);
  if (p.includes(':stockId')) p = p.replace(':stockId', fx.stockId);
  if (p.includes(':batchId')) p = p.replace(':batchId', fx.batchId);
  if (p.includes(':poId')) p = p.replace(':poId', fx.poId);
  if (p.includes(':materialId')) p = p.replace(':materialId', fx.materialId);
  if (p.includes(':versionId')) p = p.replace(':versionId', fx.bomVersionId);
  if (p.includes(':rollCode')) p = p.replace(':rollCode', fx.rollCode);
  if (p.includes(':id')) {
    if (p.includes('/boms/')) p = p.replace(':id', fx.bomId);
    else if (p.includes('/batches/')) p = p.replace(':id', fx.batchId);
    else if (p.includes('/purchase-orders/')) p = p.replace(':id', fx.poId);
    else if (p.includes('/suppliers/')) p = p.replace(':id', fx.supplierId);
    else if (p.includes('/raw-materials/')) p = p.replace(':id', fx.materialId);
    else if (p.includes('/warehouses/')) p = p.replace(':id', fx.warehouseId);
    else if (p.includes('/stock/')) p = p.replace(':id', fx.stockId);
    else if (p.includes('/transfers/')) p = p.replace(':id', fx.transferId);
    else if (p.includes('/counts/')) p = p.replace(':id', fx.countId);
    else if (p.includes('/workers/')) p = p.replace(':id', fx.workerId);
    else if (p.includes('/roles/')) p = p.replace(':id', fx.roleId);
    else if (p.includes('/wholesale/orders/')) p = p.replace(':id', fx.wsOrderId);
    else if (p.includes('/fulfilment/orders/')) p = p.replace(':id', fx.orderId);
    else if (p.includes('/planning/runs/')) p = p.replace(':id', fx.runId);
    else if (p.includes('/returns/')) p = p.replace(':id', fx.returnId);
    else if (p.includes('/products/')) p = p.replace(':id', fx.productId);
    else return null;
  }
  if (p.includes(':')) return null;
  return p;
}

async function main() {
  const modeArg = process.argv.find((a) => a.startsWith('--mode='))?.split('=')[1] || 'before';
  const iterations = Number(process.argv.find((a) => a.startsWith('--n='))?.split('=')[1] || 15);
  const app = createApp();
  const fx = await resolveFixtures();

  const csrfRes = await request(app).get('/api/v1/public/csrf-token');
  const csrfToken = csrfRes.body.data.csrfToken as string;
  const csrfCookie = csrfRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`))?.split(';')[0] || '';

  const ownerRes = await request(app)
    .post('/api/v1/worker/auth/login')
    .set('Cookie', csrfCookie)
    .set('X-CSRF-Token', csrfToken)
    .send({ identifier: 'EMP-001', password: getPersonaPlaintextPassword('OWNER') });
  const ownerCookie = ownerRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.WORKER_SESSION}=`))?.split(';')[0] || '';

  const custRes = await request(app)
    .post('/api/v1/customer/auth/login')
    .set('Cookie', csrfCookie)
    .set('X-CSRF-Token', csrfToken)
    .send({ email: 'arjun.sharma@example.com', password: getPersonaPlaintextPassword('CUSTOMER') });
  const custCookie = custRes.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CUSTOMER_SESSION}=`))?.split(';')[0] || '';

  const endpoints = discoverAllEndpoints();
  const rows: BenchmarkRow[] = [];

  for (const ep of endpoints) {
    const budgetMs = getBudgetMs(ep);
    if (ep.isMutation) {
      rows.push({
        method: ep.method,
        endpoint: ep.path,
        module: ep.module,
        audience: ep.audience,
        isMutation: true,
        tested: false,
        skipReason: 'Destructive/stateful mutation — benchmarked in isolated concurrency & integration suites',
        sampleSize: 0,
        status: 0,
        firstMs: 0,
        minMs: 0,
        medianMs: 0,
        meanMs: 0,
        p95Ms: 0,
        maxMs: 0,
        payloadBytes: 0,
        budgetMs,
        withinBudget: true,
      });
      continue;
    }

    const resolved = resolvePathParams(ep, fx);
    if (!resolved) {
      rows.push({
        method: ep.method,
        endpoint: ep.path,
        module: ep.module,
        audience: ep.audience,
        isMutation: false,
        tested: false,
        skipReason: 'Requires ephemeral runtime ID (e.g. checkoutSessionId/mediaId/sizeGuideId)',
        sampleSize: 0,
        status: 0,
        firstMs: 0,
        minMs: 0,
        medianMs: 0,
        meanMs: 0,
        p95Ms: 0,
        maxMs: 0,
        payloadBytes: 0,
        budgetMs,
        withinBudget: true,
      });
      continue;
    }

    const cookie = ep.audience === 'WORKER' ? ownerCookie : ep.audience === 'CUSTOMER' ? custCookie : '';
    const times: number[] = [];
    let lastStatus = 0;
    let payloadBytes = 0;

    // 1st request (cold/first) + warm iterations
    for (let i = 0; i < iterations; i++) {
      const t0 = performance.now();
      const req = request(app).get(resolved);
      if (cookie) req.set('Cookie', cookie);
      const res = await req;
      const dt = performance.now() - t0;
      times.push(dt);
      lastStatus = res.status;
      payloadBytes = Buffer.byteLength(res.text || '', 'utf8');
    }

    const firstMs = Number(times[0].toFixed(2));
    const warm = times.slice(1).sort((a, b) => a - b);
    const minMs = warm.length ? Number(warm[0].toFixed(2)) : firstMs;
    const medianMs = percentile(warm.length ? warm : times, 50);
    const p95Ms = percentile(warm.length ? warm : times, 95);
    const maxMs = warm.length ? Number(warm[warm.length - 1].toFixed(2)) : firstMs;
    const meanMs = Number(((warm.length ? warm : times).reduce((a, b) => a + b, 0) / (warm.length || times.length)).toFixed(2));

    rows.push({
      method: ep.method,
      endpoint: ep.path,
      module: ep.module,
      audience: ep.audience,
      isMutation: false,
      tested: lastStatus >= 200 && lastStatus < 400,
      skipReason: lastStatus >= 400 ? `HTTP ${lastStatus}` : '',
      sampleSize: iterations,
      status: lastStatus,
      firstMs,
      minMs,
      medianMs,
      meanMs,
      p95Ms,
      maxMs,
      payloadBytes,
      budgetMs,
      withinBudget: p95Ms <= budgetMs,
    });
  }

  const outDir = path.resolve(process.cwd(), 'docs/phases/reports/phase-18.1');
  fs.mkdirSync(outDir, { recursive: true });
  const csvPath = path.join(outDir, `PHASE_18_1_API_BENCHMARK_${modeArg.toUpperCase()}.csv`);
  const header = 'method,endpoint,module,audience,isMutation,tested,skipReason,sampleSize,status,firstMs,minMs,medianMs,meanMs,p95Ms,maxMs,payloadBytes,budgetMs,withinBudget';
  const lines = [
    header,
    ...rows.map((r) =>
      [
        r.method,
        `"${r.endpoint}"`,
        r.module,
        r.audience,
        r.isMutation,
        r.tested,
        `"${r.skipReason}"`,
        r.sampleSize,
        r.status,
        r.firstMs,
        r.minMs,
        r.medianMs,
        r.meanMs,
        r.p95Ms,
        r.maxMs,
        r.payloadBytes,
        r.budgetMs,
        r.withinBudget,
      ].join(',')
    ),
  ];
  fs.writeFileSync(csvPath, lines.join('\n'), 'utf8');

  const testedRows = rows.filter((r) => r.tested);
  const slowest = [...testedRows].sort((a, b) => b.p95Ms - a.p95Ms).slice(0, 20);
  const overBudget = testedRows.filter((r) => !r.withinBudget);

  console.log(`\n=== API Benchmark (${modeArg.toUpperCase()}) Complete ===`);
  console.log(`Total Discovered: ${rows.length} | Tested GETs (2xx): ${testedRows.length} | Over Budget: ${overBudget.length}`);
  console.log('Top 20 Slowest Endpoints (by p95Ms):');
  for (const s of slowest) {
    console.log(`  ${s.p95Ms}ms p95 (med ${s.medianMs}ms, ${Math.round(s.payloadBytes / 1024)}KB) -> ${s.method} ${s.endpoint} [budget ${s.budgetMs}ms]`);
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
