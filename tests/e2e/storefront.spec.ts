import { test, expect } from '@playwright/test';

test.describe('Storefront Foundation Page (E2E)', () => {
  test('loads successfully with editorial styling on desktop', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error' && !msg.text().includes('401')) {
        consoleErrors.push(msg.text());
      }
    });

    const response = await page.goto('http://127.0.0.1:3000');
    expect(response?.status()).toBe(200);

    // Verify Brand Title & Heading
    await expect(page.locator('text=RIVERRIDGE').first()).toBeVisible();
    await expect(page.locator('h1')).toContainText('Refined Menswear');

    // Verify 95% Editorial Design: Background is Warm Ivory (#F5F2ED)
    const bodyBg = await page.evaluate(() => {
      return window.getComputedStyle(document.body).backgroundColor;
    });
    // #F5F2ED translates to rgb(245, 242, 237)
    expect(bodyBg).toBe('rgb(245, 242, 237)');

    // Verify zero console errors
    expect(consoleErrors).toHaveLength(0);
  });

  test('renders cleanly on mobile viewport without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 }); // Standard mobile
    await page.goto('http://127.0.0.1:3000');

    // Verify responsive header and content
    await expect(page.locator('text=RIVERRIDGE').first()).toBeVisible();

    // Verify no horizontal document overflow
    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);
  });

  test('does NOT expose internal worker portal or admin navigation', async ({ page }) => {
    await page.goto('http://localhost:3000');

    const html = await page.content();
    expect(html).not.toContain('/worker/');
    expect(html).not.toContain('/admin/');
    expect(html).not.toContain('Meera Patel');
    expect(html).not.toContain('LOOPBACK 127.0.0.1:3001');
  });
});
