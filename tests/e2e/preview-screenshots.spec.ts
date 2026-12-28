import { test, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
const REPORTS_SCREENSHOTS_DIR = path.join(__dirname, '..', '..', 'docs', 'phases', 'reports', 'phase-03', 'screenshots');
const ARTIFACT_SCREENSHOTS_DIR = process.env.ARTIFACT_SCREENSHOTS_DIR || path.join(__dirname, 'screenshots');

test.describe('High-Fidelity Preview Visual Verification & Screenshots', () => {
  test.beforeAll(() => {
    for (const dir of [SCREENSHOTS_DIR, REPORTS_SCREENSHOTS_DIR]) {
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    }
    try {
      if (!fs.existsSync(ARTIFACT_SCREENSHOTS_DIR)) {
        fs.mkdirSync(ARTIFACT_SCREENSHOTS_DIR, { recursive: true });
      }
    } catch {
      // Artifact directory may not always be writable or in different env
    }
  });

  const syncScreenshot = (filename: string) => {
    const src = path.join(SCREENSHOTS_DIR, filename);
    if (fs.existsSync(src)) {
      const destReport = path.join(REPORTS_SCREENSHOTS_DIR, filename);
      fs.copyFileSync(src, destReport);
      try {
        if (fs.existsSync(ARTIFACT_SCREENSHOTS_DIR)) {
          fs.copyFileSync(src, path.join(ARTIFACT_SCREENSHOTS_DIR, filename));
        }
      } catch {
        // Artifact sync best effort
      }
    }
  };

  test('Customer Storefront Preview - 1440x900 Desktop & Full Page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/preview', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Verify key editorial visual elements & neutral copy
    await expect(page.locator('text=Crafted in our own workshops').first()).toBeVisible();
    await expect(page.locator('h1')).toContainText('Refined Menswear');
    await expect(page.locator('h1')).toContainText('Everyday Distinction');
    await expect(page.locator('text=Shop by Category').first()).toBeVisible();
    await expect(page.locator('text=Featured This Season').first()).toBeVisible();
    await expect(page.locator('text=Made in Our Own Factory').first()).toBeVisible();

    // Verify trademark symbol removal
    await expect(page.locator('header')).not.toContainText('®');

    // Verify approved categories (Shirts, Trousers, T-shirts) and swatches
    await expect(page.locator('text=Classic Oxford Shirt').first()).toBeVisible();
    await expect(page.locator('text=Tailored Pleat Trouser').first()).toBeVisible();
    await expect(page.locator('text=Supima Heavyweight T-Shirt').first()).toBeVisible();
    await expect(page.locator('text=Merino Crew Knit')).toHaveCount(0);
    await expect(page.locator('button[aria-label^="Select"]').first()).toBeVisible();

    // Verify Zero Gradients
    const gradientViolators = await page.evaluate(() => {
      const all = document.querySelectorAll('*');
      const violators: string[] = [];
      all.forEach((el) => {
        const bg = window.getComputedStyle(el).backgroundImage;
        if (bg && bg !== 'none' && (bg.includes('gradient') || bg.includes('linear-gradient') || bg.includes('radial-gradient'))) {
          violators.push(`${el.tagName}: ${bg}`);
        }
      });
      return violators;
    });
    expect(gradientViolators).toHaveLength(0);

    // Verify Zero Glassmorphism
    const blurViolators = await page.evaluate(() => {
      const all = document.querySelectorAll('*');
      const violators: string[] = [];
      all.forEach((el) => {
        const style = window.getComputedStyle(el);
        const bf = style.backdropFilter || (style as unknown as Record<string, string>)['-webkit-backdrop-filter'];
        if (bf && bf !== 'none' && bf.includes('blur')) {
          violators.push(`${el.tagName}: ${bf}`);
        }
      });
      return violators;
    });
    expect(blurViolators).toHaveLength(0);

    // 1. Desktop 1440x900 viewport screenshot
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'customer-homepage-desktop-1440x900.png'),
      fullPage: false,
    });
    syncScreenshot('customer-homepage-desktop-1440x900.png');

    // 2. Desktop full-page screenshot
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'customer-homepage-fullpage-desktop.png'),
      fullPage: true,
    });
    syncScreenshot('customer-homepage-fullpage-desktop.png');
  });

  test('Customer Storefront Preview - 390x844 Mobile Navigation & Full Page', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto('http://127.0.0.1:3000/preview', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Verify no horizontal overflow
    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    });
    expect(hasHorizontalOverflow).toBe(false);

    // Verify mobile hamburger is visible
    const hamburgerBtn = page.locator('button[aria-label="Open Navigation Menu"]');
    await expect(hamburgerBtn).toBeVisible();

    // Open mobile menu drawer
    await hamburgerBtn.click();
    const closeBtn = page.locator('button[aria-label="Close Navigation Menu"]');
    await expect(closeBtn).toBeVisible();

    // Close mobile menu drawer
    await closeBtn.click();
    await expect(closeBtn).not.toBeVisible();

    // 3. Mobile 390x844 viewport screenshot
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'customer-homepage-mobile-390x844.png'),
      fullPage: false,
    });
    syncScreenshot('customer-homepage-mobile-390x844.png');

    // 4. Mobile full-page screenshot
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'customer-homepage-fullpage-mobile.png'),
      fullPage: true,
    });
    syncScreenshot('customer-homepage-fullpage-mobile.png');
  });

  test('Worker Dashboard Preview - 1440x900 Desktop & Full Page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3001/preview', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Verify persistent sidebar is visible on desktop
    const sidebar = page.locator('aside').first();
    await expect(sidebar).toBeVisible();

    // Hamburger button should NOT be visible on desktop
    const hamburgerBtn = page.locator('button[aria-label="Open Navigation Menu"]');
    await expect(hamburgerBtn).not.toBeVisible();

    // Verify key enterprise operational visual elements
    await expect(page.locator('text=RIVERRIDGE').first()).toBeVisible();
    await expect(page.locator('text=WORKSPACE').first()).toBeVisible();
    await expect(page.locator('text=Good afternoon, Meera').first()).toBeVisible();
    await expect(page.locator('text=Total Revenue').first()).toBeVisible();
    await expect(page.locator('text=₹4,82,500').first()).toBeVisible();
    await expect(page.locator('text=In Production').first()).toBeVisible();
    await expect(page.locator('text=Summer Collection').first()).toBeVisible();
    await expect(page.locator('text=ON SCHEDULE').first()).toBeVisible();
    await expect(page.locator('text=Stage 4 (Assembly & Sewing)').first()).toBeVisible();
    await expect(page.locator('text=Planned Quantity').first()).toBeVisible();
    await expect(page.locator('text=Completed Quantity').first()).toBeVisible();
    await expect(page.locator('text=Target Due: 28 Nov 2026').first()).toBeVisible();
    await expect(page.locator('text=Monthly Revenue').first()).toBeVisible();
    await expect(page.locator('text=Target Trajectory').first()).toBeVisible();
    await expect(page.locator('text=Recent Orders').first()).toBeVisible();
    await expect(page.locator('text=Inventory Allocation').first()).toBeVisible();

    // Verify Zero Gradients
    const gradientViolators = await page.evaluate(() => {
      const all = document.querySelectorAll('*');
      const violators: string[] = [];
      all.forEach((el) => {
        const bg = window.getComputedStyle(el).backgroundImage;
        if (bg && bg !== 'none' && (bg.includes('gradient') || bg.includes('linear-gradient') || bg.includes('radial-gradient'))) {
          violators.push(`${el.tagName}: ${bg}`);
        }
      });
      return violators;
    });
    expect(gradientViolators).toHaveLength(0);

    // Verify Zero Glassmorphism
    const blurViolators = await page.evaluate(() => {
      const all = document.querySelectorAll('*');
      const violators: string[] = [];
      all.forEach((el) => {
        const style = window.getComputedStyle(el);
        const bf = style.backdropFilter || (style as unknown as Record<string, string>)['-webkit-backdrop-filter'];
        if (bf && bf !== 'none' && bf.includes('blur')) {
          violators.push(`${el.tagName}: ${bf}`);
        }
      });
      return violators;
    });
    expect(blurViolators).toHaveLength(0);

    // 5. Desktop 1440x900 viewport screenshot
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'worker-dashboard-desktop-1440x900.png'),
      fullPage: false,
    });
    syncScreenshot('worker-dashboard-desktop-1440x900.png');

    // 6. Desktop full-page screenshot
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'worker-dashboard-fullpage-desktop.png'),
      fullPage: true,
    });
    syncScreenshot('worker-dashboard-fullpage-desktop.png');
  });

  test('Worker Dashboard Preview - 1024x768 Tablet', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    const response = await page.goto('http://127.0.0.1:3001/preview', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // 7. Tablet 1024x768 viewport screenshot
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'worker-dashboard-tablet-1024x768.png'),
      fullPage: false,
    });
    syncScreenshot('worker-dashboard-tablet-1024x768.png');
  });

  test('Worker Dashboard Preview - 390x844 Mobile Navigation (Closed and Open)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto('http://127.0.0.1:3001/preview', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Verify no page horizontal overflow
    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    });
    expect(hasHorizontalOverflow).toBe(false);

    // Verify hamburger button is visible
    const hamburgerBtn = page.locator('button[aria-label="Open Navigation Menu"]');
    await expect(hamburgerBtn).toBeVisible();

    // Verify persistent desktop sidebar is hidden
    const desktopSidebar = page.locator('aside.hidden.lg\\:flex');
    await expect(desktopSidebar).not.toBeVisible();

    // 8. Mobile navigation closed screenshot
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'worker-dashboard-mobile-nav-closed.png'),
      fullPage: false,
    });
    syncScreenshot('worker-dashboard-mobile-nav-closed.png');

    // Click hamburger to open navigation drawer
    await hamburgerBtn.click();

    // Verify drawer is open and close button is visible
    const closeBtn = page.locator('button[aria-label="Close Navigation Menu"]');
    await expect(closeBtn).toBeVisible();

    // 9. Mobile navigation open screenshot
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'worker-dashboard-mobile-nav-open.png'),
      fullPage: false,
    });
    syncScreenshot('worker-dashboard-mobile-nav-open.png');

    // Also keep legacy name worker-dashboard-mobile-nav.png for backward-compatibility
    fs.copyFileSync(
      path.join(SCREENSHOTS_DIR, 'worker-dashboard-mobile-nav-closed.png'),
      path.join(SCREENSHOTS_DIR, 'worker-dashboard-mobile-nav.png')
    );
    syncScreenshot('worker-dashboard-mobile-nav.png');

    // Close the drawer
    await closeBtn.click();
    await expect(closeBtn).not.toBeVisible();
  });

  // Responsive Breakpoints Verification
  const REQUIRED_VIEWPORTS = [
    { width: 320, height: 568, label: '320px (Mobile S)' },
    { width: 375, height: 667, label: '375px (Mobile M)' },
    { width: 390, height: 844, label: '390px (Mobile L - iPhone 12/13/14)' },
    { width: 768, height: 1024, label: '768px (Tablet Portrait)' },
    { width: 1024, height: 768, label: '1024px (Tablet Landscape)' },
    { width: 1280, height: 800, label: '1280px (Laptop)' },
    { width: 1440, height: 900, label: '1440px (Desktop)' },
    { width: 1920, height: 1080, label: '1920px (Full HD Large Display)' },
  ];

  for (const vp of REQUIRED_VIEWPORTS) {
    test(`Responsive Viewport Integrity - ${vp.label}`, async ({ page }) => {
      // Test storefront
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('http://127.0.0.1:3000/preview', { waitUntil: 'domcontentloaded' });
      const storefrontOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
      });
      expect(storefrontOverflow).toBe(false);

      // Test worker dashboard
      await page.goto('http://127.0.0.1:3001/preview', { waitUntil: 'domcontentloaded' });
      const workerOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
      });
      expect(workerOverflow).toBe(false);
    });
  }
});
