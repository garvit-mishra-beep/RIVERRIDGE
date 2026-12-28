import '../setup';
import fs from 'node:fs';
import { createApp } from '../../apps/api/src/app';
import { prisma } from '../../apps/api/src/lib/prisma';
import { closeDbPool } from '../../apps/api/src/lib/db';
import {
  PROGRESS_PATH,
  loadBeforeBaselines,
  loadProgress,
  saveProgress,
  writeMasterReports,
  ensureFreshOwnerWorkerCookie,
  ensureFreshSeedCustomerCookie,
} from './benchmark-core';
import { benchmarkAllReadEndpoints } from './domains/domain-reads';
import { benchmarkDomainAuthAdminDash, benchmarkRateLimitedAuthEndpoints } from './domains/domain-a-o-auth-admin-dash';
import { benchmarkDomainCatalogue } from './domains/domain-b-catalogue';
import { benchmarkDomainCustomerCommerce } from './domains/domain-c-customer-commerce';
import { benchmarkDomainFulfilmentWholesaleReturns } from './domains/domain-d-f-fulfilment-wholesale-returns';
import { benchmarkDomainInventoryWarehouses } from './domains/domain-g-inventory-warehouses';
import { benchmarkDomainProcurementMaterials } from './domains/domain-h-i-procurement-materials';
import { benchmarkDomainEngineeringPlanning } from './domains/domain-j-k-engineering-planning';
import { benchmarkDomainMesQuality } from './domains/domain-l-m-mes-quality';
import { benchmarkDomainFinance } from './domains/domain-n-finance';

async function sleep(ms: number) {
  if (ms <= 0) return;
  await new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const args = process.argv.slice(2);
  const reset = args.includes('--reset');
  const batchArg = args.find((a) => a.startsWith('--batch='))?.split('=')[1];

  if (reset && fs.existsSync(PROGRESS_PATH)) {
    fs.unlinkSync(PROGRESS_PATH);
  }

  const app = createApp();
  const beforeBaselines = loadBeforeBaselines();
  const progress = loadProgress();
  const save = () => saveProgress(progress);

  const ownerAuth = await ensureFreshOwnerWorkerCookie();
  const custAuth = await ensureFreshSeedCustomerCookie(app);

  const shouldRun = (name: string) => !batchArg || batchArg === name || batchArg === 'all';

  let lastAuthWindowAt = 0;

  if (shouldRun('auth-w1')) {
    console.log('[Batch] Auth Window 1 (register + customer/login)...');
    const needW1 =
      progress['POST /api/v1/customer/auth/register']?.classification !== 'Successfully benchmarked' ||
      progress['POST /api/v1/customer/auth/login']?.classification !== 'Successfully benchmarked';
    if (needW1) {
      await benchmarkRateLimitedAuthEndpoints(app, beforeBaselines, progress, save, 1);
      lastAuthWindowAt = Date.now();
    }
  }

  if (shouldRun('reads')) {
    console.log('[Batch] All GET Read Endpoints (167 endpoints)...');
    await benchmarkAllReadEndpoints(
      app,
      ownerAuth.cookie,
      custAuth.cookie,
      custAuth.customerId,
      beforeBaselines,
      progress,
      save
    );
  }

  if (shouldRun('auth-admin-dash')) {
    console.log('[Batch] Domain A & O (logout, workers, roles, alerts)...');
    await benchmarkDomainAuthAdminDash(app, ownerAuth.cookie, beforeBaselines, progress, save);
  }

  if (shouldRun('catalogue')) {
    console.log('[Batch] Domain B (worker catalogue mutations)...');
    await benchmarkDomainCatalogue(app, ownerAuth.cookie, beforeBaselines, progress, save);
  }

  if (shouldRun('customer-commerce')) {
    console.log('[Batch] Domain C/D/F Customer Commerce mutations...');
    await benchmarkDomainCustomerCommerce(app, beforeBaselines, progress, save);
  }

  if (shouldRun('fulfilment-wholesale-returns')) {
    console.log('[Batch] Domain D/E/F Worker Fulfilment, Wholesale & Returns...');
    await benchmarkDomainFulfilmentWholesaleReturns(app, ownerAuth.cookie, beforeBaselines, progress, save);
  }

  if (shouldRun('inventory-warehouses')) {
    console.log('[Batch] Domain G Inventory & Warehouses...');
    await benchmarkDomainInventoryWarehouses(app, ownerAuth.cookie, beforeBaselines, progress, save);
  }

  if (shouldRun('procurement-materials')) {
    console.log('[Batch] Domain H/I Suppliers, Raw Materials & Procurement...');
    await benchmarkDomainProcurementMaterials(app, ownerAuth.cookie, beforeBaselines, progress, save);
  }

  if (shouldRun('engineering-planning')) {
    console.log('[Batch] Domain J/K Engineering & Planning...');
    await benchmarkDomainEngineeringPlanning(app, ownerAuth.cookie, beforeBaselines, progress, save);
  }

  if (shouldRun('mes-quality')) {
    console.log('[Batch] Domain L/M MES, Quality & FG Receipts...');
    await benchmarkDomainMesQuality(app, ownerAuth.cookie, ownerAuth.workerId, beforeBaselines, progress, save);
  }

  if (shouldRun('finance')) {
    console.log('[Batch] Domain N Finance & Accounting...');
    await benchmarkDomainFinance(app, ownerAuth.cookie, beforeBaselines, progress, save);
  }

  if (shouldRun('auth-w2')) {
    const needW2 =
      progress['POST /api/v1/worker/auth/login']?.classification !== 'Successfully benchmarked' ||
      progress['POST /api/v1/customer/auth/password']?.classification !== 'Successfully benchmarked';
    if (needW2) {
      const waitMs = lastAuthWindowAt ? Math.max(0, 62_000 - (Date.now() - lastAuthWindowAt)) : 0;
      if (waitMs > 0) console.log(`[RateLimit Respect] Waiting ${(waitMs / 1000).toFixed(1)}s for auth window 2...`);
      await sleep(waitMs);
      console.log('[Batch] Auth Window 2 (worker/login + customer/password)...');
      await benchmarkRateLimitedAuthEndpoints(app, beforeBaselines, progress, save, 2);
      lastAuthWindowAt = Date.now();
    }
  }

  if (shouldRun('auth-w3')) {
    const needW3 = progress['POST /api/v1/worker/auth/password']?.classification !== 'Successfully benchmarked';
    if (needW3) {
      const waitMs = lastAuthWindowAt ? Math.max(0, 62_000 - (Date.now() - lastAuthWindowAt)) : 0;
      if (waitMs > 0) console.log(`[RateLimit Respect] Waiting ${(waitMs / 1000).toFixed(1)}s for auth window 3...`);
      await sleep(waitMs);
      console.log('[Batch] Auth Window 3 (worker/password)...');
      await benchmarkRateLimitedAuthEndpoints(app, beforeBaselines, progress, save, 3);
    }
  }

  save();
  const summary = writeMasterReports(progress);

  console.log('\n=== COMPLETE 372-ENDPOINT BENCHMARK RECONCILIATION ===');
  console.log(`Total Discovered Unique Endpoints: ${summary.allEndpoints.length}`);
  console.log(`Successfully Benchmarked: ${summary.benchmarkedCount}`);
  console.log(`Pending: ${summary.pendingCount} | Blocked/Failed: ${summary.blockedCount}`);
  console.log(`Coverage: ${summary.coveragePct}%`);
  console.log(`Over Budget: ${summary.overBudgetCount}`);

  const allRows = Object.values(progress);
  const failed = allRows.filter((r) => r.functionalResult !== 'PASS');
  if (failed.length > 0) {
    console.log('\n[FAILED / BLOCKED ENDPOINTS]:');
    for (const f of failed) {
      console.log(`  - ${f.method} ${f.route}: HTTP ${f.actualStatus} -> ${f.blockerDetail}`);
    }
  }

  const slowest20 = allRows
    .filter((r) => r.classification === 'Successfully benchmarked')
    .sort((a, b) => b.p95Ms - a.p95Ms)
    .slice(0, 20);
  console.log('\n[TOP 20 SLOWEST ENDPOINTS BY p95Ms]:');
  for (const s of slowest20) {
    console.log(
      `  ${s.p95Ms}ms p95 (med=${s.medianMs}ms, dbQ=${s.dbQueryCount}, dbMs=${s.dbExecTimeMs}ms, ${Math.round(s.payloadBytes / 1024)}KB, budget=${s.budgetMs}ms) [${s.finalVerdict}] -> ${s.method} ${s.route}`
    );
  }

  await prisma.$disconnect();
  await closeDbPool();

  if (summary.benchmarkedCount < summary.allEndpoints.length || failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch(async (err) => {
  console.error(err);
  await prisma.$disconnect();
  await closeDbPool();
  process.exit(1);
});
