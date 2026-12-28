import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { injectWorkerSession } from './helpers/session-helper';
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'docs/phases/reports/phase-15/screenshots');
const ARTIFACT_SCREENSHOTS_DIR = 'C:/Users/garvi/.gemini/antigravity/brain/ff4068ee-f47b-4a78-9239-351957a0e9a5/screenshots';

function ensureDirs() {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  fs.mkdirSync(ARTIFACT_SCREENSHOTS_DIR, { recursive: true });
}

function saveDualScreenshot(name: string) {
  const src = path.join(SCREENSHOTS_DIR, name);
  const dst = path.join(ARTIFACT_SCREENSHOTS_DIR, name);
  if (fs.existsSync(src)) fs.copyFileSync(src, dst);
}

test.describe('Phase 15 — Manufacturing Execution System & Quality E2E Suite', () => {
  test('01. Worker navigates MES Dashboard, Batches, Work Orders, Materials, Resources & Quality Control', async ({ page, context }) => {
    ensureDirs();

    await injectWorkerSession(context);

    // 1. /manufacturing Dashboard & Production Orders
    await page.goto('http://127.0.0.1:3001/manufacturing', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Manufacturing Execution System (MES)' })).toBeVisible();
    await expect(page.locator('text=Released Orders').first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p15-01-mes-dashboard.png') });
    saveDualScreenshot('p15-01-mes-dashboard.png');

    // 2. Production Batches tab
    await page.getByRole('button', { name: 'Production Batches' }).click();
    await expect(page.getByRole('columnheader', { name: 'Batch #' })).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p15-02-mes-batches.png') });
    saveDualScreenshot('p15-02-mes-batches.png');

    // 3. Shopfloor Work Orders tab
    await page.getByRole('button', { name: 'Shopfloor Work Orders' }).click();
    await expect(page.getByRole('columnheader', { name: 'Work Order #' })).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p15-03-mes-work-orders.png') });
    saveDualScreenshot('p15-03-mes-work-orders.png');

    // 4. Materials & Bundles tab
    await page.getByRole('button', { name: 'Materials & Bundles' }).click();
    await expect(page.locator('text=Material Issues').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p15-04-mes-materials-bundles.png') });
    saveDualScreenshot('p15-04-mes-materials-bundles.png');

    // 5. Workforce & Machines tab
    await page.getByRole('button', { name: 'Workforce & Machines' }).click();
    await expect(page.locator('text=Workforce Roster').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p15-05-mes-workforce-machines.png') });
    saveDualScreenshot('p15-05-mes-workforce-machines.png');

    // 6. /quality Quality Control & FG Receipts
    await page.goto('http://127.0.0.1:3001/quality', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Quality Control, Rework & Finished Goods Receipts' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'QC Approved' })).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p15-06-quality-fg-receipts.png') });
    saveDualScreenshot('p15-06-quality-fg-receipts.png');
  });
});
