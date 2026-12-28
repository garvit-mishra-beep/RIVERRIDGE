import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { injectWorkerSession } from './helpers/session-helper';
const SCREENSHOTS_DIR = path.resolve(process.cwd(), 'docs/phases/reports/phase-17/screenshots');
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

test.describe('Phase 17 — Security Audit Administration & Cross-System Integration E2E', () => {
  test('01. Worker logs in, navigates /admin/audit, filters audit events, inspects JSON payload, and verifies CSV export', async ({ page, context }) => {
    ensureDirs();

    await injectWorkerSession(context);

    await page.goto('http://127.0.0.1:3001/admin/audit', { waitUntil: 'networkidle' });
    await expect(page.getByRole('heading', { name: /Security Audit & Compliance Logs/ })).toBeVisible();
    await expect(page.locator('text=Total Audit Events').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('text=Audit Events').first()).toBeVisible();

    // Filter by actor type WORKER
    await page.selectOption('select[aria-label="Filter by actor type"]', 'WORKER');
    await page.waitForTimeout(500);
    await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 10000 });

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p17-01-admin-audit.png') });
    saveDualScreenshot('p17-01-admin-audit.png');

    // Inspect payload modal
    await page.getByRole('button', { name: 'Inspect' }).first().click();
    await expect(page.locator('text=Audit Event Payload').first()).toBeVisible({ timeout: 5000 });
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'p17-02-audit-modal.png') });
    saveDualScreenshot('p17-02-audit-modal.png');
    await page.getByRole('button', { name: 'Close modal' }).click();

    // Verify CSV export endpoint via authenticated browser context
    const csvStatus = await page.evaluate(async () => {
      const res = await fetch('/api/proxy/api/v1/worker/audit/export.csv?actorType=WORKER');
      return { status: res.status, text: await res.text() };
    });
    expect(csvStatus.status).toBe(200);
    expect(csvStatus.text).toContain('Timestamp,ActorType,ActorId,Action');
  });
});
