import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { injectWorkerSession } from './helpers/session-helper';
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'docs/phases/reports/phase-14/screenshots');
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

test.describe('Phase 14 — Intelligent Production Planning & MRP E2E Suite', () => {
  test('01. Worker navigates Planning Dashboard, Demand Netting, Recommendations, Capacity & Production Orders', async ({ page, context }) => {
    ensureDirs();

    await injectWorkerSession(context);

    // 1. Planning Dashboard
    await page.goto('http://127.0.0.1:3001/planning', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Intelligent Production Planning & MRP' })).toBeVisible();
    await expect(page.locator('text=Operational Machines').first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p14-01-planning-dashboard.png') });
    saveDualScreenshot('p14-01-planning-dashboard.png');

    // 2. Demand & 3-Pool Netting
    await page.getByRole('button', { name: 'Demand & 3-Pool Netting' }).click();
    await expect(page.locator('text=30d Velocity').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p14-02-demand-netting.png') });
    saveDualScreenshot('p14-02-demand-netting.png');

    // 3. Capacity & Shifts
    await page.getByRole('button', { name: 'Capacity & Shifts' }).click();
    await expect(page.locator('text=Available Minutes (30d)').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p14-03-capacity-shifts.png') });
    saveDualScreenshot('p14-03-capacity-shifts.png');

    // 4. Recommendations & Release
    await page.getByRole('button', { name: 'Recommendations & Release' }).click();
    await expect(page.getByRole('columnheader', { name: 'SKU' })).toBeVisible({ timeout: 10000 });

    // 5. Production Orders
    await page.getByRole('button', { name: 'Production Orders' }).click();
    await expect(page.getByRole('columnheader', { name: 'Order #' })).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p14-04-production-orders.png') });
    saveDualScreenshot('p14-04-production-orders.png');
  });
});
