import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { injectWorkerSession } from './helpers/session-helper';
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'docs/phases/reports/phase-13/screenshots');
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

test.describe('Phase 13 — Product Engineering, BOM & Routing E2E Suite', () => {
  test('01. Worker navigates Engineering Dashboard, BOM Register, Explosion & Costing, ECRs, Routes & Tech Packs', async ({ page, context }) => {
    test.setTimeout(90000);
    ensureDirs();

    await injectWorkerSession(context);

    // 1. Engineering Dashboard
    await page.goto('http://127.0.0.1:3001/engineering', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Product Engineering, BOM & Routing' })).toBeVisible();
    await expect(page.locator('text=Total BOMs').first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p13-01-engineering-dashboard.png') });
    saveDualScreenshot('p13-01-engineering-dashboard.png');

    // 2. BOM Register -> Select BOM -> Explode & Cost
    await page.getByRole('button', { name: 'BOM Register' }).click();
    const firstRow = page.locator('tbody tr').first();
    await expect(firstRow).toBeVisible({ timeout: 10000 });
    await firstRow.click();
    await expect(page.getByRole('button', { name: 'Explode & Cost' })).toBeVisible({ timeout: 10000 });
    await page.getByRole('button', { name: 'Explode & Cost' }).click();
    await expect(page.locator('text=Total Standard Cost:').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p13-02-bom-explosion-costing.png') });
    saveDualScreenshot('p13-02-bom-explosion-costing.png');

    // 3. ECRs & Substitutions
    await page.getByRole('button', { name: 'ECRs & Substitutions' }).click();
    await expect(page.locator('text=Engineering Change Requests').first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p13-03-ecrs-substitutions.png') });
    saveDualScreenshot('p13-03-ecrs-substitutions.png');

    // 4. Manufacturing Routes
    await page.getByRole('button', { name: 'Manufacturing Routes' }).click();
    await expect(page.locator('text=Route Code').first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p13-04-manufacturing-routes.png') });
    saveDualScreenshot('p13-04-manufacturing-routes.png');
  });
});
