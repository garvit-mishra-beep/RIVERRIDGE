import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { injectWorkerSession } from './helpers/session-helper';
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'docs/phases/reports/phase-16/screenshots');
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

test.describe('Phase 16 — Finance, Double-Entry Accounting & Executive BI E2E Suite', () => {
  test('01. Worker navigates Finance Statements, COA, Journals, AR/AP, Analytics BI & Financial Reports', async ({ page, context }) => {
    ensureDirs();

    await injectWorkerSession(context);

    // 1. /finance Statements & Trial Balance
    await page.goto('http://127.0.0.1:3001/finance', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Finance, Double-Entry Accounting/ })).toBeVisible();
    await expect(page.locator('text=A = L + E (BALANCED)').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p16-01-finance-statements.png') });
    saveDualScreenshot('p16-01-finance-statements.png');

    // 2. Chart of Accounts
    await page.getByRole('button', { name: 'Chart of Accounts' }).click();
    await expect(page.locator('text=Demonstration Cash Account').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p16-02-chart-of-accounts.png') });
    saveDualScreenshot('p16-02-chart-of-accounts.png');

    // 3. Receivables & Payables
    await page.getByRole('button', { name: 'Receivables & Payables' }).click();
    await expect(page.locator('text=Wholesale Receivables Ageing').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p16-03-receivables-payables.png') });
    saveDualScreenshot('p16-03-receivables-payables.png');

    // 4. /analytics Executive BI
    await page.goto('http://127.0.0.1:3001/analytics', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Executive Business Intelligence/ })).toBeVisible();
    await expect(page.locator('text=Deterministic Rule-Based Business Insights').first()).toBeVisible({ timeout: 10000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p16-04-analytics-executive.png') });
    saveDualScreenshot('p16-04-analytics-executive.png');

    // 5. /reports Financial Reports
    await page.goto('http://127.0.0.1:3001/reports', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Financial Reports & Channel Profitability/ })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p16-05-financial-reports.png') });
    saveDualScreenshot('p16-05-financial-reports.png');
  });
});
