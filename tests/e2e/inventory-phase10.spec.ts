import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { injectWorkerSession } from './helpers/session-helper';

const WORKER_BASE = 'http://127.0.0.1:3001';
const STOREFRONT_BASE = 'http://localhost:3000';
const REPORT_SCREENSHOT_DIR = path.resolve(process.cwd(), 'docs/phases/reports/phase-10/screenshots');
const ARTIFACT_SCREENSHOT_DIR =
  'C:/Users/garvi/.gemini/antigravity/brain/ff4068ee-f47b-4a78-9239-351957a0e9a5/screenshots';

function ensureDirs() {
  fs.mkdirSync(REPORT_SCREENSHOT_DIR, { recursive: true });
  fs.mkdirSync(ARTIFACT_SCREENSHOT_DIR, { recursive: true });
}

async function saveShot(page: import('@playwright/test').Page, name: string) {
  ensureDirs();
  const file1 = path.join(REPORT_SCREENSHOT_DIR, name);
  const file2 = path.join(ARTIFACT_SCREENSHOT_DIR, name);
  await page.screenshot({ path: file1, fullPage: false });
  fs.copyFileSync(file1, file2);
}

test.describe('Phase 10 — Hybrid Finished Goods Inventory & WMS E2E Suite', () => {
  test('01. Worker logs in and navigates all Phase 10 Inventory & Warehouse modules', async ({ page, context }) => {
    test.setTimeout(60000);
    const isMobile = (page.viewportSize()?.width || 1280) < 768;
    const prefix = isMobile ? 'p10-mobile' : 'p10-desktop';

    await injectWorkerSession(context);

    // 1. Overview
    await page.goto(`${WORKER_BASE}/inventory`);
    await expect(page.getByRole('heading', { name: 'Finished Goods Inventory Overview' })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Total Physical On-Hand')).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-01-inventory-overview.png`);

    // 2. Stock Table & Search
    await page.goto(`${WORKER_BASE}/inventory/stock`);
    await expect(page.getByRole('heading', { name: /Finished Goods Stock Positions/ })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-02-stock-table.png`);

    // 3. SKU Stock Detail + SVG Barcode/QR Label
    await page.locator('table tbody tr a').first().click();
    await page.waitForURL(/\/inventory\/stock\/.+/, { timeout: 10000 });
    await expect(page.locator('text=RIVERRIDGE FG LABEL')).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-03-sku-detail-barcode.png`);

    // 4. 3-Pool Allocation
    await page.goto(`${WORKER_BASE}/inventory/pools`);
    await expect(page.getByRole('heading', { name: '3-Pool Allocation & Reallocation' })).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-04-pools-allocation.png`);

    // 5. Warehouses & Storage Zones
    await page.goto(`${WORKER_BASE}/warehouses`);
    await expect(page.getByRole('heading', { name: 'Warehouses & Storage Locations' })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=WH-BLR-01').first()).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-05-warehouses.png`);

    // 6. Inter-Warehouse Transfers
    await page.goto(`${WORKER_BASE}/inventory/transfers`);
    await expect(page.getByRole('heading', { name: 'Inter-Warehouse Stock Transfers' })).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-06-transfers.png`);

    // 7. Adjustments & Quarantine
    await page.goto(`${WORKER_BASE}/inventory/adjustments`);
    await expect(page.getByRole('heading', { name: /Stock Adjustments, Quarantine/ })).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-07-adjustments-quarantine.png`);

    // 8. Physical & Cycle Counts
    await page.goto(`${WORKER_BASE}/inventory/counts`);
    await expect(page.getByRole('heading', { name: 'Physical & Cycle Stock Counts' })).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-08-physical-counts.png`);

    // 9. Immutable Stock Ledger
    await page.goto(`${WORKER_BASE}/inventory/movements`);
    await expect(page.getByRole('heading', { name: /Stock Movement Ledger/ })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-09-stock-ledger.png`);

    // 10. Alerts & Active Holds
    await page.goto(`${WORKER_BASE}/inventory/alerts`);
    await expect(page.getByRole('heading', { name: /Operational Alerts/ })).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-10-alerts-holds.png`);

    // 11. Operational Reports
    await page.goto(`${WORKER_BASE}/inventory/reports`);
    await expect(page.getByRole('heading', { name: /Inventory Reconciliation/ })).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=3-Pool Reconciliation Summary')).toBeVisible({ timeout: 10000 });
    await saveShot(page, `${prefix}-11-reports.png`);

    // 12. Cross-app Storefront visibility check
    await page.goto(`${STOREFRONT_BASE}/products`);
    await expect(page.locator('body')).toBeVisible();
    await saveShot(page, `${prefix}-12-storefront-sync.png`);
  });
});
