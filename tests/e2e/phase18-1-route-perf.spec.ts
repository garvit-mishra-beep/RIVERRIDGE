import { test, expect, Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { prisma } from '../../apps/api/src/lib/prisma';
import { injectCustomerSession, injectWorkerSession } from './helpers/session-helper';

interface RoutePerfRow {
  app: string;
  route: string;
  resolvedUrl: string;
  coldDclMs: number;
  coldLoadMs: number;
  warmDclMs: number;
  warmLoadMs: number;
  lcpMs: number;
  cls: number;
  interactMs: number;
  apiRequests: number;
  duplicateApiRequests: number;
  jsTransferKB: number;
  imgTransferKB: number;
  status: number;
}

const OBSERVER_INIT = () => {
  (window as any).__rrPerf = { lcp: 0, cls: 0 };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        (window as any).__rrPerf.lcp = Math.max((window as any).__rrPerf.lcp, Math.round(entry.startTime));
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as any[]) {
        if (!entry.hadRecentInput) {
          (window as any).__rrPerf.cls += entry.value || 0;
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch {
    // PerformanceObserver optional on synthetic pages
  }
};

async function measureRoutePass(page: Page, url: string, measureInteract: boolean) {
  const apiUrls: string[] = [];
  let jsTransferBytes = 0;
  let imgTransferBytes = 0;
  let lastStatus = 200;

  const onReq = (req: any) => {
    const u = req.url();
    if (u.includes('/api/')) apiUrls.push(`${req.method()} ${u}`);
  };
  const onRes = async (res: any) => {
    const u = res.url();
    if (u === url) lastStatus = res.status();
    if (u.includes('/_next/static/') && u.endsWith('.js')) {
      try {
        const headers = res.headers();
        jsTransferBytes += Number(headers['content-length'] || 0);
      } catch {
        // Ignore header parse errors
      }
    } else if (/\.(webp|png|jpg|jpeg|svg)(\?|$)/i.test(u)) {
      try {
        const headers = res.headers();
        imgTransferBytes += Number(headers['content-length'] || 0);
      } catch {
        // Ignore
      }
    }
  };

  page.on('request', onReq);
  page.on('response', onRes);

  const navStart = performance.now();
  const response = await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  if (response) lastStatus = response.status();

  // Wait for meaningful DOM/font readiness (no loading spinners left blocking)
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
  });
  const totalNavMs = Math.round((performance.now() - navStart) * 100) / 100;

  const metrics = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const perfState = (window as any).__rrPerf || { lcp: 0, cls: 0 };
    return {
      dcl: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
      load: nav && nav.loadEventEnd > 0 ? Math.round(nav.loadEventEnd) : 0,
      lcp: perfState.lcp || (nav ? Math.round(nav.domContentLoadedEventEnd) : 0),
      cls: Math.round((perfState.cls || 0) * 10000) / 10000,
    };
  });

  let interactMs = 0;
  if (measureInteract) {
    interactMs = await page.evaluate(() => {
      const t0 = performance.now();
      const target =
        document.querySelector<HTMLElement>('main button:not([disabled]), main a[href], main input') ||
        document.body;
      target.focus?.();
      return Math.round((performance.now() - t0) * 100) / 100;
    });
  }

  page.off('request', onReq);
  page.off('response', onRes);

  const uniqueApis = new Set(apiUrls).size;
  return {
    dcl: metrics.dcl || Math.round(totalNavMs),
    load: metrics.load || Math.round(totalNavMs),
    lcp: metrics.lcp,
    cls: metrics.cls,
    interactMs,
    apiRequests: apiUrls.length,
    duplicateApiRequests: Math.max(0, apiUrls.length - uniqueApis),
    jsTransferKB: Math.round((jsTransferBytes / 1024) * 10) / 10,
    imgTransferKB: Math.round((imgTransferBytes / 1024) * 10) / 10,
    status: lastStatus,
  };
}

test.describe('Phase 18.1 — Complete 83-Route Frontend & Resource Profiling Suite', () => {
  test('profiles all 40 storefront and 43 worker-portal routes (cold, warm, LCP, CLS, interaction, resource telemetry)', async ({
    browser,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'Desktop Chrome', 'Route & resource profiling executes on Desktop Chrome');
    test.setTimeout(240000);

    // Resolve authentic dynamic route IDs & slugs from PostgreSQL
    const [prod, cat, col, cust, stock] = await Promise.all([
      prisma.product.findFirstOrThrow({ where: { status: 'PUBLISHED' }, select: { id: true, slug: true } }),
      prisma.category.findFirstOrThrow({ where: { isActive: true }, select: { slug: true } }),
      prisma.collection.findFirstOrThrow({ where: { isPublished: true }, select: { id: true, slug: true } }),
      prisma.customer.findFirstOrThrow({ where: { email: 'arjun.sharma@example.com' }, select: { id: true } }),
      prisma.stockPosition.findFirstOrThrow({ select: { id: true } }),
    ]);

    const order = await prisma.retailOrder.findFirst({
      where: { customerId: cust.id },
      orderBy: { createdAt: 'desc' },
      select: { orderNumber: true },
    });
    const ret = await prisma.returnRequest.findFirst({
      where: { customerId: cust.id },
      orderBy: { requestedAt: 'desc' },
      select: { returnNumber: true },
    });
    const orderNumber = order?.orderNumber || 'RR-ORD-0001';
    const returnNumber = ret?.returnNumber || 'RET-0001';

    const storefrontRoutes: Array<{ pattern: string; url: string }> = [
      '/',
      '/about',
      '/account',
      '/account/addresses',
      '/account/orders',
      '/account/orders/[orderNumber]',
      '/account/orders/[orderNumber]/cancel',
      '/account/orders/[orderNumber]/exchange',
      '/account/orders/[orderNumber]/return',
      '/account/orders/[orderNumber]/tracking',
      '/account/profile',
      '/account/refunds',
      '/account/returns',
      '/account/returns/[returnNumber]',
      '/account/security',
      '/account/wishlist',
      '/bag',
      '/category/[slug]',
      '/checkout',
      '/collections',
      '/collections/[slug]',
      '/contact',
      '/craftsmanship',
      '/design-system',
      '/factory',
      '/faq',
      '/login',
      '/new-in',
      '/order-confirmation/[orderNumber]',
      '/preview',
      '/privacy',
      '/products',
      '/products/[slug]',
      '/register',
      '/returns-policy',
      '/search',
      '/shipping',
      '/size-guide',
      '/terms',
      '/wishlist',
    ].map((pattern) => ({
      pattern,
      url: pattern
        .replace('[orderNumber]', orderNumber)
        .replace('[returnNumber]', returnNumber)
        .replace('[slug]', pattern.startsWith('/category') ? cat.slug : pattern.startsWith('/collections') ? col.slug : prod.slug),
    }));

    const workerRoutes: Array<{ pattern: string; url: string }> = [
      '/',
      '/admin/audit',
      '/admin/roles',
      '/admin/workers',
      '/alerts',
      '/analytics',
      '/attributes',
      '/categories',
      '/collections',
      '/collections/[collectionId]',
      '/coupons',
      '/customers',
      '/design-system',
      '/engineering',
      '/finance',
      '/inventory',
      '/inventory/adjustments',
      '/inventory/alerts',
      '/inventory/counts',
      '/inventory/movements',
      '/inventory/pools',
      '/inventory/reports',
      '/inventory/stock',
      '/inventory/stock/[stockId]',
      '/inventory/transfers',
      '/login',
      '/logistics',
      '/manufacturing',
      '/merchandising',
      '/orders',
      '/planning',
      '/preview',
      '/procurement',
      '/products',
      '/products/new',
      '/products/[productId]',
      '/quality',
      '/raw-materials',
      '/reports',
      '/settings',
      '/size-guides',
      '/warehouses',
      '/wholesale',
    ].map((pattern) => ({
      pattern,
      url: pattern
        .replace('[collectionId]', col.id)
        .replace('[stockId]', stock.id)
        .replace('[productId]', prod.id),
    }));

    expect(storefrontRoutes.length).toBe(40);
    expect(workerRoutes.length).toBe(43);

    const rows: RoutePerfRow[] = [];

    // 1. Storefront routes with authenticated patron session
    const sfContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await sfContext.addInitScript(OBSERVER_INIT);
    await injectCustomerSession(sfContext, 'arjun.sharma@example.com');
    const sfPage = await sfContext.newPage();

    for (const r of storefrontRoutes) {
      const fullUrl = `http://127.0.0.1:3000${r.url}`;
      const cold = await measureRoutePass(sfPage, fullUrl, false);
      const warm = await measureRoutePass(sfPage, fullUrl, true);
      rows.push({
        app: 'storefront',
        route: r.pattern,
        resolvedUrl: r.url,
        coldDclMs: cold.dcl,
        coldLoadMs: cold.load,
        warmDclMs: warm.dcl,
        warmLoadMs: warm.load,
        lcpMs: warm.lcp,
        cls: warm.cls,
        interactMs: warm.interactMs,
        apiRequests: warm.apiRequests,
        duplicateApiRequests: warm.duplicateApiRequests,
        jsTransferKB: cold.jsTransferKB,
        imgTransferKB: cold.imgTransferKB,
        status: cold.status,
      });
    }
    await sfContext.close();

    // 2. Worker Portal routes with authenticated owner session
    const wpContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await wpContext.addInitScript(OBSERVER_INIT);
    await injectWorkerSession(wpContext, 'EMP-001');
    const wpPage = await wpContext.newPage();

    for (const r of workerRoutes) {
      const fullUrl = `http://127.0.0.1:3001${r.url}`;
      const cold = await measureRoutePass(wpPage, fullUrl, false);
      const warm = await measureRoutePass(wpPage, fullUrl, true);
      rows.push({
        app: 'worker-portal',
        route: r.pattern,
        resolvedUrl: r.url,
        coldDclMs: cold.dcl,
        coldLoadMs: cold.load,
        warmDclMs: warm.dcl,
        warmLoadMs: warm.load,
        lcpMs: warm.lcp,
        cls: warm.cls,
        interactMs: warm.interactMs,
        apiRequests: warm.apiRequests,
        duplicateApiRequests: warm.duplicateApiRequests,
        jsTransferKB: cold.jsTransferKB,
        imgTransferKB: cold.imgTransferKB,
        status: cold.status,
      });
    }
    await wpContext.close();

    // 3. Collect runtime DB connection pool & OS Node/Postgres memory + CPU telemetry
    const pgStats = await prisma.$queryRawUnsafe<Array<{ state: string | null; count: number }>>(
      `SELECT state, COUNT(*)::int AS count FROM pg_stat_activity WHERE datname = current_database() GROUP BY state`
    );

    let processTelemetry: unknown[] = [];
    try {
      if (process.platform === 'win32') {
        const raw = execSync(
          'powershell -NoProfile -Command "Get-Process node,postgres -ErrorAction SilentlyContinue | Select-Object ProcessName,Id,@{Name=\'WorkingSetMB\';Expression={[math]::Round($_.WorkingSet64/1MB,1)}},@{Name=\'CpuSec\';Expression={[math]::Round($_.CPU,2)}} | ConvertTo-Json -Compress"',
          { encoding: 'utf8' }
        ).trim();
        processTelemetry = raw ? (JSON.parse(raw) instanceof Array ? JSON.parse(raw) : [JSON.parse(raw)]) : [];
      }
    } catch {
      processTelemetry = [];
    }

    const runnerMem = process.memoryUsage();
    const outDir = path.resolve(process.cwd(), 'docs/phases/reports/phase-18.1');
    fs.mkdirSync(outDir, { recursive: true });

    const header =
      'app,route,resolvedUrl,coldDclMs,coldLoadMs,warmDclMs,warmLoadMs,lcpMs,cls,interactMs,apiRequests,duplicateApiRequests,jsTransferKB,imgTransferKB,status';
    const csv = [
      header,
      ...rows.map((r) =>
        [
          r.app,
          r.route,
          r.resolvedUrl,
          r.coldDclMs,
          r.coldLoadMs,
          r.warmDclMs,
          r.warmLoadMs,
          r.lcpMs,
          r.cls,
          r.interactMs,
          r.apiRequests,
          r.duplicateApiRequests,
          r.jsTransferKB,
          r.imgTransferKB,
          r.status,
        ].join(',')
      ),
    ].join('\n');
    fs.writeFileSync(path.join(outDir, 'PHASE_18_1_COMPLETE_ROUTE_PERFORMANCE.csv'), csv, 'utf8');

    fs.writeFileSync(
      path.join(outDir, 'PHASE_18_1_RESOURCE_TELEMETRY.json'),
      JSON.stringify(
        {
          capturedAt: new Date().toISOString(),
          totalRoutesProfiled: rows.length,
          storefrontRoutesCount: storefrontRoutes.length,
          workerRoutesCount: workerRoutes.length,
          runnerMemoryMB: {
            rss: Math.round((runnerMem.rss / 1048576) * 10) / 10,
            heapUsed: Math.round((runnerMem.heapUsed / 1048576) * 10) / 10,
            heapTotal: Math.round((runnerMem.heapTotal / 1048576) * 10) / 10,
          },
          pgStatActivity: pgStats,
          osProcesses: processTelemetry,
        },
        null,
        2
      ),
      'utf8'
    );

    const slowest = [...rows].sort((a, b) => b.warmLoadMs - a.warmLoadMs).slice(0, 15);
    console.log(`\n=== 83-Route Profiling Complete (${rows.length}/83) ===`);
    for (const s of slowest) {
      console.log(
        `  [${s.app}] ${s.route} (${s.resolvedUrl}): warm=${s.warmLoadMs}ms, cold=${s.coldLoadMs}ms, LCP=${s.lcpMs}ms, CLS=${s.cls}, api=${s.apiRequests}, dupes=${s.duplicateApiRequests}, status=${s.status}`
      );
    }

    expect(rows.length).toBe(83);
    const badStatuses = rows.filter((r) => r.status >= 500);
    expect(badStatuses).toEqual([]);
  });
});
