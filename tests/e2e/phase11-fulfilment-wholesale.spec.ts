import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { injectWorkerSession } from './helpers/session-helper';

const WORKER_BASE = 'http://127.0.0.1:3001';
const REPORT_SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/phases/reports/phase-11/screenshots');
const ARTIFACT_SCREENSHOT_DIR =
  'C:/Users/garvi/.gemini/antigravity/brain/ff4068ee-f47b-4a78-9239-351957a0e9a5/screenshots';

async function saveShot(page: import('@playwright/test').Page, name: string) {
  fs.mkdirSync(REPORT_SCREENSHOT_DIR, { recursive: true });
  fs.mkdirSync(ARTIFACT_SCREENSHOT_DIR, { recursive: true });
  const file1 = path.join(REPORT_SCREENSHOT_DIR, name);
  const file2 = path.join(ARTIFACT_SCREENSHOT_DIR, name);
  await page.screenshot({ path: file1, fullPage: false });
  fs.copyFileSync(file1, file2);
}

test.describe('Phase 11 — Retail Fulfilment, Wholesale B2B & Returns E2E Suite', () => {
  test('01. Worker navigates Retail Orders, Wholesale B2B, and Logistics & Returns', async ({ page, context }) => {
    test.setTimeout(60000);
    const isMobile = (page.viewportSize()?.width || 1280) < 768;
    const prefix = isMobile ? 'p11-mobile' : 'p11-desktop';

    await injectWorkerSession(context);

    // 1. Retail Orders & Fulfilment Queue
    await page.goto(`${WORKER_BASE}/orders`);
    await expect(page.getByRole('heading', { name: /Retail Orders & Fulfilment/ })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-01-retail-orders.png`);

    // Inspect first order
    await page.locator('table tbody tr button:has-text("Inspect")').first().click();
    await expect(page.locator('text=Line Items')).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-02-retail-order-detail.png`);

    // 2. Wholesale B2B Operations
    await page.goto(`${WORKER_BASE}/wholesale`);
    await expect(page.getByRole('heading', { name: /Wholesale Buyers & Bulk Orders/ })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-03-wholesale-orders.png`);

    await page.locator('button:has-text("B2B Buyers Directory")').click();
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-04-wholesale-buyers.png`);

    // 3. Logistics & Returns Queue
    await page.goto(`${WORKER_BASE}/logistics`);
    await expect(page.getByRole('heading', { name: /Logistics, Return Receiving/ })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-05-logistics-returns.png`);
  });
});
