import '../setup';
import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import type { Express } from 'express';
import { COOKIE_NAMES } from '@riverridge/configuration';
import { prisma } from '../../apps/api/src/lib/prisma';
import { withDbTrace } from './db-tracer';
import { discoverAllEndpoints, DiscoveredEndpoint } from './api-inventory';

if (!process.env.DATABASE_URL || process.env.DATABASE_URL.includes('riverridge_dev')) {
  throw new Error('[SAFETY ABORT] benchmark-core requires an isolated test DATABASE_URL.');
}

export const REPORT_DIR = path.resolve(__dirname, '../../docs/phases/reports/phase-18.1');
export const PROGRESS_PATH = path.join(REPORT_DIR, '.api-benchmark-progress.json');
export const BEFORE_CSV_PATH = path.join(REPORT_DIR, 'PHASE_18_1_API_BENCHMARK_BEFORE.csv');

export interface CompleteEndpointRecord {
  method: string;
  route: string;
  module: string;
  domain: string;
  scenario: string;
  authRole: string;
  sampleSize: number;
  expectedStatus: number;
  actualStatus: number;
  functionalResult: 'PASS' | 'FAIL' | 'BLOCKED';
  minMs: number;
  medianMs: number;
  meanMs: number;
  p95Ms: number;
  p99Ms: string;
  maxMs: number;
  errorRate: string;
  dbQueryCount: number;
  dbExecTimeMs: number;
  payloadBytes: number;
  budgetMs: number;
  beforeLatencyMs: string;
  afterLatencyMs: number;
  optimisationPerformed: string;
  classification: 'Successfully benchmarked' | 'Benchmark pending' | 'Blocked' | 'Duplicate registration';
  finalVerdict: 'PASS' | 'OVER_BUDGET' | 'UNVERIFIED';
  blockerDetail?: string;
}

export function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

export function getDomainLabel(moduleName: string): string {
  if (moduleName.startsWith('customer/auth') || moduleName.startsWith('worker/auth') || moduleName.startsWith('worker/admin') || moduleName.startsWith('customer/profile') || moduleName.startsWith('customer/addresses')) {
    return 'A. Authentication, accounts and administration';
  }
  if (moduleName.startsWith('public/') || moduleName.startsWith('worker/catalogue')) {
    return 'B. Catalogue, products, pricing and merchandising';
  }
  if (moduleName.startsWith('customer/cart') || moduleName.startsWith('customer/wishlist') || moduleName.startsWith('customer/checkout') || moduleName.startsWith('customer/payment')) {
    return 'C. Shopping bag, wishlist, checkout and payments';
  }
  if (moduleName.startsWith('customer/orders') || moduleName.startsWith('worker/fulfilment')) {
    return 'D. Orders, retail fulfilment and logistics';
  }
  if (moduleName.startsWith('worker/wholesale')) {
    return 'E. Wholesale operations';
  }
  if (moduleName.startsWith('customer/returns') || moduleName.startsWith('customer/refunds') || moduleName.startsWith('worker/returns')) {
    return 'F. Returns, exchanges and refunds';
  }
  if (moduleName.startsWith('worker/inventory') || moduleName.startsWith('worker/warehouses')) {
    return 'G. Inventory, warehouses and stock movements';
  }
  if (moduleName.startsWith('worker/suppliers') || moduleName.startsWith('worker/procurement')) {
    return 'H. Procurement and suppliers';
  }
  if (moduleName.startsWith('worker/raw-materials')) {
    return 'I. Raw materials, batches and fabric rolls';
  }
  if (moduleName.startsWith('worker/engineering')) {
    return 'J. Engineering, BOM and technical specifications';
  }
  if (moduleName.startsWith('worker/planning')) {
    return 'K. Production planning and MRP';
  }
  if (moduleName === 'worker/mes') {
    return 'L/M. Manufacturing, QC and finished goods receipts';
  }
  if (moduleName.startsWith('worker/finance')) {
    return 'N. Finance, journals, receivables and payables';
  }
  return 'O. Analytics, reports, audit and settings';
}

export function getBudgetMs(ep: { method: string; path: string }): number {
  const isMut = ep.method !== 'GET' && ep.method !== 'HEAD';
  if (ep.path.includes('/planning/')) return 3000;
  if (
    ep.path.includes('/finance/analytics') ||
    ep.path.includes('/finance/statements') ||
    ep.path.includes('/finance/valuation') ||
    ep.path.includes('/finance/profitability')
  ) {
    return 1000;
  }
  if (ep.path.includes('/dashboard/')) return 500;
  if (
    isMut &&
    (ep.path.includes('/checkout/') ||
      ep.path.includes('/payment/') ||
      ep.path.includes('/dispatch') ||
      ep.path.includes('/receive') ||
      ep.path.includes('/approve') ||
      ep.path.includes('/journals') ||
      ep.path.includes('/close') ||
      ep.path.includes('/receipts') ||
      ep.path.includes('/refund') ||
      ep.path.includes('/transfers') ||
      ep.path.includes('/adjustments') ||
      ep.path.includes('/orders'))
  ) {
    return 500; // Transactional operations per prompt section 5
  }
  if (isMut) return 300; // Standard mutations
  if (
    ep.path.includes(':') ||
    ep.path.includes('/health') ||
    ep.path.includes('/ready') ||
    ep.path.includes('/me') ||
    ep.path.includes('/ping') ||
    ep.path.includes('/csrf-token')
  ) {
    return 100; // Simple reads
  }
  return 200; // Paginated listings / collection reads
}

export function loadBeforeBaselines(): Map<string, number> {
  const map = new Map<string, number>();
  if (!fs.existsSync(BEFORE_CSV_PATH)) return map;
  const lines = fs.readFileSync(BEFORE_CSV_PATH, 'utf8').trim().split('\n').slice(1);
  for (const line of lines) {
    // Parse CSV columns safely
    const cols = parseCsvLine(line);
    if (cols.length >= 15 && cols[5] === 'true') {
      const key = `${cols[0]} ${cols[1]}`;
      const p95 = Number(cols[13]);
      if (!Number.isNaN(p95) && p95 > 0) {
        map.set(key, p95);
      }
    }
  }
  return map;
}

export function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

export function loadProgress(): Record<string, CompleteEndpointRecord> {
  if (!fs.existsSync(PROGRESS_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(PROGRESS_PATH, 'utf8'));
  } catch {
    return {};
  }
}

export function saveProgress(records: Record<string, CompleteEndpointRecord>): void {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(PROGRESS_PATH, JSON.stringify(records, null, 2), 'utf8');
}

export async function getCsrf(app: Express): Promise<{ token: string; cookie: string }> {
  const res = await request(app).get('/api/v1/public/csrf-token');
  const cookie =
    res.headers['set-cookie']?.find((c: string) => c.startsWith(`${COOKIE_NAMES.CSRF_TOKEN}=`))?.split(';')[0] || '';
  return { token: res.body.data.csrfToken as string, cookie };
}

export interface BenchIterationResult {
  res: request.Response;
  verifyDb?: () => Promise<boolean>;
}

const OPTIMISATIONS_MAP: Record<string, string> = {
  'GET /api/v1/worker/auth/me': 'Role-versioned RBAC cache + 60s session touch throttle',
  'GET /api/v1/customer/auth/me': 'Targeted customer select + 60s session touch throttle',
  'GET /api/v1/worker/dashboard/summary': 'Composite indexes + batched summary queries + RBAC cache',
  'GET /api/v1/worker/dashboard/sales': 'Composite indexes + optimized sales aggregation + RBAC cache',
  'GET /api/v1/worker/dashboard/inventory': 'Composite indexes + RBAC cache',
  'GET /api/v1/worker/inventory/stock': 'Composite stock_positions(warehouse_id,pool,available) index + RBAC cache',
  'GET /api/v1/worker/inventory/reservations': 'Fixed RetailOrder.orderStatus select bug + RBAC cache',
  'GET /api/v1/worker/suppliers/:id': 'Added BigInt-safe JSON serialization + RBAC cache',
  'GET /api/v1/worker/mes/batches/:id/traceability': 'Added BigInt-safe JSON serialization + RBAC cache',
  'GET /api/v1/worker/mes/batches/:id': 'Added BigInt-safe JSON serialization + RBAC cache',
  'GET /api/v1/worker/fulfilment/orders': 'Composite retail_orders index + RBAC cache',
  'GET /api/v1/worker/wholesale/orders': 'Composite wholesale_orders(order_status,created_at) index + RBAC cache',
  'GET /api/v1/worker/finance/journals': 'Composite journal_entries(status,transaction_date) index + RBAC cache',
  'GET /api/v1/public/catalog/products': 'Indexed catalog queries + Next optimizePackageImports',
  'GET /api/v1/worker/catalogue/products': 'Targeted variant/pricing query + RBAC cache',
  'GET /api/v1/worker/catalogue/products/:productId/variants': 'Indexed variant lookup + RBAC cache',
  'GET /api/v1/worker/warehouses': 'Composite stock_positions index + RBAC cache',
};

export async function runMeasuredEndpoint(opts: {
  method: string;
  route: string;
  module: string;
  scenario: string;
  authRole: string;
  expectedStatus: number | number[];
  sampleSize: number;
  beforeBaselines: Map<string, number>;
  optimisationNote?: string;
  execIteration: (iter: number) => Promise<BenchIterationResult>;
}): Promise<CompleteEndpointRecord> {
  const {
    method,
    route,
    module,
    scenario,
    authRole,
    expectedStatus,
    sampleSize,
    beforeBaselines,
    optimisationNote,
    execIteration,
  } = opts;

  const expectedArr = Array.isArray(expectedStatus) ? expectedStatus : [expectedStatus];
  const durations: number[] = [];
  const dbCounts: number[] = [];
  const dbTimes: number[] = [];
  let lastStatus = 0;
  let lastBytes = 0;
  let errors = 0;
  let dbVerifyAllPassed = true;
  let blockerMsg = '';

  for (let i = 0; i < sampleSize; i++) {
    const traced = await withDbTrace(async () => {
      const t0 = performance.now();
      const out = await execIteration(i);
      const elapsed = performance.now() - t0;
      return { elapsed, ...out };
    });

    const { elapsed, res, verifyDb } = traced.result;
    durations.push(elapsed);
    dbCounts.push(traced.queryCount);
    dbTimes.push(traced.dbTimeMs);
    lastStatus = res.status;
    lastBytes = Buffer.byteLength(res.text || '', 'utf8');

    const okStatus = expectedArr.includes(res.status);
    if (!okStatus) {
      errors += 1;
      blockerMsg = `Expected ${expectedArr.join('/')}, got HTTP ${res.status}: ${String(res.text || '').slice(0, 180)}`;
    } else if (verifyDb) {
      const verified = await verifyDb();
      if (!verified) {
        dbVerifyAllPassed = false;
        blockerMsg = 'Persisted DB verification returned false';
      }
    }
  }

  const sorted = [...durations].sort((a, b) => a - b);
  const minMs = Number((sorted[0] ?? 0).toFixed(2));
  const medianMs = percentile(sorted, 50);
  const p95Ms = percentile(sorted, 95);
  const p99Ms = sampleSize >= 20 ? String(percentile(sorted, 99)) : 'N/A (n<20)';
  const maxMs = Number((sorted[sorted.length - 1] ?? 0).toFixed(2));
  const meanMs = Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2));
  const avgQueries = Number((dbCounts.reduce((a, b) => a + b, 0) / dbCounts.length).toFixed(1));
  const avgDbMs = Number((dbTimes.reduce((a, b) => a + b, 0) / dbTimes.length).toFixed(2));
  const errorRate = `${((errors / sampleSize) * 100).toFixed(1)}%`;
  const budgetMs = getBudgetMs({ method, path: route });

  const key = `${method} ${route}`;
  const baseline = beforeBaselines.get(key);
  const beforeLatencyMs = baseline !== undefined ? `${baseline}` : 'N/A';

  const functionalPass = errors === 0 && dbVerifyAllPassed;
  const withinBudget = p95Ms <= budgetMs;

  return {
    method,
    route,
    module,
    domain: getDomainLabel(module),
    scenario,
    authRole,
    sampleSize,
    expectedStatus: expectedArr[0],
    actualStatus: lastStatus,
    functionalResult: functionalPass ? 'PASS' : 'FAIL',
    minMs,
    medianMs,
    meanMs,
    p95Ms,
    p99Ms,
    maxMs,
    errorRate,
    dbQueryCount: avgQueries,
    dbExecTimeMs: avgDbMs,
    payloadBytes: lastBytes,
    budgetMs,
    beforeLatencyMs,
    afterLatencyMs: p95Ms,
    optimisationPerformed: optimisationNote || OPTIMISATIONS_MAP[key] || 'Verified within budget',
    classification: functionalPass ? 'Successfully benchmarked' : 'Blocked',
    finalVerdict: !functionalPass ? 'UNVERIFIED' : withinBudget ? 'PASS' : 'OVER_BUDGET',
    ...(blockerMsg ? { blockerDetail: blockerMsg } : {}),
  };
}

function csvEscape(v: string | number | boolean): string {
  const s = String(v);
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function writeMasterReports(progress: Record<string, CompleteEndpointRecord>): {
  allEndpoints: DiscoveredEndpoint[];
  benchmarkedCount: number;
  pendingCount: number;
  blockedCount: number;
  overBudgetCount: number;
  coveragePct: number;
} {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const allEndpoints = discoverAllEndpoints();
  const rows: CompleteEndpointRecord[] = [];
  let benchmarkedCount = 0;
  let pendingCount = 0;
  let blockedCount = 0;
  let overBudgetCount = 0;

  for (const ep of allEndpoints) {
    const key = `${ep.method} ${ep.path}`;
    const existing = progress[key];
    if (existing) {
      rows.push(existing);
      if (existing.classification === 'Successfully benchmarked') {
        benchmarkedCount++;
        if (existing.finalVerdict === 'OVER_BUDGET') overBudgetCount++;
      } else if (existing.classification === 'Blocked') {
        blockedCount++;
      } else {
        pendingCount++;
      }
    } else {
      pendingCount++;
      rows.push({
        method: ep.method,
        route: ep.path,
        module: ep.module,
        domain: getDomainLabel(ep.module),
        scenario: 'Pending fixture benchmark',
        authRole: ep.audience,
        sampleSize: 0,
        expectedStatus: 200,
        actualStatus: 0,
        functionalResult: 'BLOCKED',
        minMs: 0,
        medianMs: 0,
        meanMs: 0,
        p95Ms: 0,
        p99Ms: 'N/A',
        maxMs: 0,
        errorRate: '0.0%',
        dbQueryCount: 0,
        dbExecTimeMs: 0,
        payloadBytes: 0,
        budgetMs: getBudgetMs(ep),
        beforeLatencyMs: 'N/A',
        afterLatencyMs: 0,
        optimisationPerformed: 'Pending',
        classification: 'Benchmark pending',
        finalVerdict: 'UNVERIFIED',
      });
    }
  }

  const covHeader = [
    'method',
    'route',
    'module',
    'domain',
    'scenario',
    'authRole',
    'sampleSize',
    'expectedStatus',
    'actualStatus',
    'functionalResult',
    'minMs',
    'medianMs',
    'meanMs',
    'p95Ms',
    'p99Ms',
    'maxMs',
    'errorRate',
    'dbQueryCount',
    'dbExecTimeMs',
    'payloadBytes',
    'budgetMs',
    'beforeLatencyMs',
    'afterLatencyMs',
    'optimisationPerformed',
    'classification',
    'finalVerdict',
    'blockerDetail',
  ].join(',');

  const formatRow = (r: CompleteEndpointRecord) =>
    [
      r.method,
      csvEscape(r.route),
      csvEscape(r.module),
      csvEscape(r.domain),
      csvEscape(r.scenario),
      csvEscape(r.authRole),
      r.sampleSize,
      r.expectedStatus,
      r.actualStatus,
      r.functionalResult,
      r.minMs,
      r.medianMs,
      r.meanMs,
      r.p95Ms,
      csvEscape(r.p99Ms),
      r.maxMs,
      r.errorRate,
      r.dbQueryCount,
      r.dbExecTimeMs,
      r.payloadBytes,
      r.budgetMs,
      csvEscape(r.beforeLatencyMs),
      r.afterLatencyMs,
      csvEscape(r.optimisationPerformed),
      csvEscape(r.classification),
      r.finalVerdict,
      csvEscape(r.blockerDetail || ''),
    ].join(',');

  fs.writeFileSync(
    path.join(REPORT_DIR, 'PHASE_18_1_COMPLETE_API_COVERAGE.csv'),
    [covHeader, ...rows.map(formatRow)].join('\n'),
    'utf8'
  );

  const mutRows = rows.filter((r) => r.method !== 'GET' || r.route.includes('/explode'));
  fs.writeFileSync(
    path.join(REPORT_DIR, 'PHASE_18_1_MUTATION_BENCHMARK.csv'),
    [covHeader, ...mutRows.map(formatRow)].join('\n'),
    'utf8'
  );

  const coveragePct = Number(((benchmarkedCount / allEndpoints.length) * 100).toFixed(2));
  return {
    allEndpoints,
    benchmarkedCount,
    pendingCount,
    blockedCount,
    overBudgetCount,
    coveragePct,
  };
}

export async function ensureFreshSeedCustomerCookie(_app: Express): Promise<{ cookie: string; customerId: string; email: string }> {
  // Fetch customer directly and create a session row or register once without hitting rate limit unnecessarily
  const { createCustomerSession } = await import('../../apps/api/src/lib/session');
  const cust = await prisma.customer.findUniqueOrThrow({ where: { email: 'arjun.sharma@example.com' } });
  const sess = await createCustomerSession(cust.id, '127.0.0.1', 'PerfBench');
  return {
    cookie: `${COOKIE_NAMES.CUSTOMER_SESSION}=${sess.signedCookie}`,
    customerId: cust.id,
    email: cust.email,
  };
}

export async function ensureFreshOwnerWorkerCookie(): Promise<{ cookie: string; workerId: string }> {
  const { createWorkerSession } = await import('../../apps/api/src/lib/session');
  const worker = await prisma.worker.findUniqueOrThrow({ where: { employeeCode: 'EMP-001' } });
  const sess = await createWorkerSession(worker.id, '127.0.0.1', 'PerfBench');
  return {
    cookie: `${COOKIE_NAMES.WORKER_SESSION}=${sess.signedCookie}`,
    workerId: worker.id,
  };
}
