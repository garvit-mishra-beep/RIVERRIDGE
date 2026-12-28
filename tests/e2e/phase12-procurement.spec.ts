import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { injectWorkerSession } from './helpers/session-helper';
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'docs/phases/reports/phase-12/screenshots');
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

test.describe('Phase 12 — Procurement, Suppliers & Raw Materials E2E Suite', () => {
  test('01. Worker navigates Procurement Dashboard, Suppliers, POs, QC, Invoices & Raw Materials', async ({ page, context }) => {
    ensureDirs();

    await injectWorkerSession(context);

    // 1. Procurement Dashboard
    await page.goto('http://127.0.0.1:3001/procurement', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Procurement & Supplier Operations' })).toBeVisible();
    await expect(page.locator('text=Active Suppliers').first()).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p12-01-procurement-dashboard.png') });
    saveDualScreenshot('p12-01-procurement-dashboard.png');

    // 2. Suppliers Tab
    await page.getByRole('button', { name: 'Suppliers' }).click();
    await expect(page.locator('text=SUP-001').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p12-02-suppliers-directory.png') });
    saveDualScreenshot('p12-02-suppliers-directory.png');

    // 3. Purchase Orders & GRN Tab
    await page.getByRole('button', { name: 'Purchase Orders & GRN' }).click();
    await expect(page.locator('text=PO-').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p12-03-purchase-orders.png') });
    saveDualScreenshot('p12-03-purchase-orders.png');

    // 4. Invoices & Payables Tab
    await page.getByRole('button', { name: 'Invoices & Payables' }).click();
    await expect(page.locator('text=3-Way Match').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p12-04-invoices-payables.png') });
    saveDualScreenshot('p12-04-invoices-payables.png');

    // 5. Raw Materials & Fabric Rolls
    await page.goto('http://127.0.0.1:3001/raw-materials', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: 'Raw Materials, Batches & Fabric Rolls' })).toBeVisible();
    await expect(page.locator('text=MAT-001').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p12-05-raw-materials.png') });
    saveDualScreenshot('p12-05-raw-materials.png');

    // 6. Fabric Rolls & QR Lookup Tab
    await page.getByRole('button', { name: 'Fabric Rolls & QR Lookup' }).click();
    await expect(page.locator('text=Roll Barcode / QR Lookup').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p12-06-fabric-rolls.png') });
    saveDualScreenshot('p12-06-fabric-rolls.png');
  });
});
