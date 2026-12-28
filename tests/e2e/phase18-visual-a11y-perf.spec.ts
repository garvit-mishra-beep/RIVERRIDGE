import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { injectWorkerSession } from './helpers/session-helper';

const BASE_SCREENSHOTS = path.resolve(process.cwd(), 'docs/phases/reports/phase-18/screenshots');

function saveScreenshot(subDir: string, filename: string) {
  const dir = path.join(BASE_SCREENSHOTS, subDir);
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, filename);
}

test.describe('Phase 18 — Visual Fidelity, Responsive, Accessibility & Performance Audit', () => {
  test('01. Storefront self-hosted fonts, zero broken images, accessibility landmarks, and multi-viewport responsiveness', async ({ page }) => {
    const externalFontRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) {
        externalFontRequests.push(url);
      }
    });

    // 1. Desktop 1440x900 Homepage
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://localhost:3000/', { waitUntil: 'networkidle' });

    expect(externalFontRequests.length).toBe(0);

    // Accessibility landmarks & skip link
    await expect(page.locator('a[href="#main-content"]')).toBeAttached();
    await expect(page.locator('main#main-content')).toBeVisible();
    await expect(page.locator('h1')).toHaveCount(1);

    // Zero broken images
    const imgAudit = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img'));
      return imgs.map((img) => ({
        src: img.getAttribute('src'),
        alt: img.getAttribute('alt'),
        complete: img.complete,
        naturalWidth: img.naturalWidth,
      }));
    });
    for (const img of imgAudit) {
      expect(img.alt && img.alt.trim().length > 0).toBe(true);
      expect(img.complete).toBe(true);
      expect(img.naturalWidth).toBeGreaterThan(0);
    }

    // Lab performance timing
    const perfTiming = await page.evaluate(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      return nav
        ? {
            domContentLoadedMs: Math.round(nav.domContentLoadedEventEnd),
            loadMs: Math.round(nav.loadEventEnd),
          }
        : null;
    });
    console.log('[P18-PERF] Storefront / (1440x900):', JSON.stringify(perfTiming));

    await page.screenshot({ path: saveScreenshot('storefront/desktop', 'home-1440x900.png'), fullPage: false });
    await page.screenshot({ path: saveScreenshot('storefront/desktop', 'home-full-1440x900.png'), fullPage: true });

    // Multi-viewport overflow check
    for (const vp of [
      { width: 320, height: 568 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.waitForTimeout(150);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow).toBe(false);
    }

    // Mobile drawer Escape-key closure & screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: saveScreenshot('storefront/mobile', 'home-390x844.png'), fullPage: false });
    await page.getByRole('button', { name: 'Open Navigation Menu' }).click();
    const drawer = page.getByRole('dialog', { name: 'Mobile Navigation' });
    await expect(drawer).toBeVisible();
    await page.screenshot({ path: saveScreenshot('storefront/mobile', 'nav-drawer-open.png') });
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();

    // Catalogue & Product Detail
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://localhost:3000/products', { waitUntil: 'networkidle' });
    await page.screenshot({ path: saveScreenshot('storefront/desktop', 'products-1440x900.png') });
    await page.goto('http://localhost:3000/craftsmanship', { waitUntil: 'networkidle' });
    await page.screenshot({ path: saveScreenshot('storefront/desktop', 'craftsmanship-1440x900.png') });
  });

  test('02. Worker Portal self-hosted fonts, responsive sidebar across mobile/tablet/desktop, and operational routes', async ({ page }) => {
    const externalFontRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) {
        externalFontRequests.push(url);
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await injectWorkerSession(page.context());
    await page.goto('http://127.0.0.1:3001/', { waitUntil: 'networkidle' });

    expect(externalFontRequests.length).toBe(0);
    await expect(page.locator('a[href="#main-content"]')).toBeAttached();
    await expect(page.locator('main#main-content')).toBeVisible();

    await page.screenshot({ path: saveScreenshot('worker/desktop', 'dashboard-1440x900.png') });

    // Tablet 768x1024
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(150);
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(tabletOverflow).toBe(false);
    await page.screenshot({ path: saveScreenshot('worker/tablet', 'dashboard-768x1024.png') });

    // Mobile 390x844 + Drawer Escape test
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: saveScreenshot('worker/mobile', 'dashboard-390x844.png') });

    await page.getByRole('button', { name: 'Open Navigation Menu' }).click();
    const workerDrawer = page.getByRole('dialog', { name: 'Worker Navigation' });
    await expect(workerDrawer).toBeVisible();
    await page.screenshot({ path: saveScreenshot('worker/mobile', 'nav-drawer-open.png') });
    await page.keyboard.press('Escape');
    await expect(workerDrawer).toBeHidden();

    // Key Operational Routes on Desktop
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const [route, shot] of [
      ['/finance', 'finance-1440x900.png'],
      ['/analytics', 'analytics-1440x900.png'],
      ['/manufacturing', 'manufacturing-1440x900.png'],
      ['/admin/audit', 'admin-audit-1440x900.png'],
    ] as const) {
      await page.goto(`http://127.0.0.1:3001${route}`, { waitUntil: 'networkidle' });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(overflow).toBe(false);
      await page.screenshot({ path: saveScreenshot('worker/desktop', shot) });
    }
  });
});
