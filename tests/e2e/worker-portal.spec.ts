import { test, expect } from '@playwright/test';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');

test.describe('Worker Portal Foundation Page (E2E — Loopback Port 3001)', () => {
  test('loads successfully with dense enterprise layout on host', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('http://127.0.0.1:3001/login', { waitUntil: 'networkidle' });
    await page.fill('#worker-identifier', 'EMP-001');
    await page.fill('#worker-password', OWNER_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('http://127.0.0.1:3001/', { timeout: 15000 });

    // Verify Presenter / Owner Authenticated Identity
    await expect(page.locator('h1')).toContainText('Meera');

    // Verify Command Center & Session Telemetry
    await expect(page.locator('text=Operational Telemetry').first()).toBeVisible();

    // Verify Dense Enterprise Background (#F8FAFC -> rgb(248, 250, 252))
    const bodyBg = await page.evaluate(() => {
      return window.getComputedStyle(document.body).backgroundColor;
    });
    expect(bodyBg).toBe('rgb(248, 250, 252)');

    // Verify zero console errors
    expect(consoleErrors).toHaveLength(0);
  });
});
