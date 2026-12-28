import { test, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
const REPORTS_SCREENSHOTS_DIR = path.join(__dirname, '..', '..', 'docs', 'phases', 'reports', 'phase-04', 'screenshots');
const ARTIFACT_SCREENSHOTS_DIR = process.env.ARTIFACT_SCREENSHOTS_DIR || path.join(__dirname, 'screenshots');

test.describe('Phase 04 Functional Customer Storefront & Catalogue E2E Suite', () => {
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
      // Best effort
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
        // Best effort
      }
    }
  };

  test('01. Root Customer Homepage (Desktop 1440x900)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Verify Brand title & Announcement strip
    await expect(page.locator('text=RIVERRIDGE').first()).toBeVisible();
    await expect(page.locator('text=Crafted in our own workshops').first()).toBeVisible();

    // Verify Editorial Hero Banner
    await expect(page.locator('h1')).toContainText('Refined Menswear');
    await expect(page.locator('text=Shop New In').first()).toBeVisible();

    // Verify 3 Primary Categories
    await expect(page.locator('text=Shop by Category').first()).toBeVisible();
    await expect(page.locator('text=Shirts').first()).toBeVisible();
    await expect(page.locator('text=Trousers').first()).toBeVisible();
    await expect(page.locator('text=T-Shirts & Polos').first()).toBeVisible();

    // Verify Featured This Season section has product cards
    await expect(page.locator('text=Featured This Season').first()).toBeVisible();

    // Verify Craftsmanship section
    await expect(page.locator('text=Made in Our Own Factory').first()).toBeVisible();

    // Verify Editorial Footer
    await expect(page.locator('footer')).toContainText('Direct From Workshop');

    // Screenshot 1: Desktop Homepage
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-homepage-desktop-1440x900.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-homepage-desktop-1440x900.png');
  });

  test('02. Root Customer Homepage (Mobile 390x844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto('http://127.0.0.1:3000', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Verify no horizontal overflow
    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
    });
    expect(hasHorizontalOverflow).toBe(false);

    // Screenshot 2: Mobile Homepage
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-homepage-mobile-390x844.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-homepage-mobile-390x844.png');
  });

  test('03. Complete Product Catalogue (/products)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/products', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('Complete Catalogue');
    await expect(page.locator('text=Refine Collection').first()).toBeVisible();

    // Verify product cards are displayed
    const productCards = page.locator('div.group.flex.flex-col');
    await expect(productCards.first()).toBeVisible();

    // Screenshot 3: All Products Catalogue
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-catalogue-all-products-desktop.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-catalogue-all-products-desktop.png');
  });

  test('04. Category Page - Shirts (/category/shirts)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/category/shirts', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('Shirts');

    // Screenshot 4: Category Shirts
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-category-shirts-desktop.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-category-shirts-desktop.png');
  });

  test('05. Category Page - Trousers (/category/trousers)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/category/trousers', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('Trousers');

    // Screenshot 5: Category Trousers
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-category-trousers-desktop.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-category-trousers-desktop.png');
  });

  test('06. Category Page - T-Shirts & Polos (/category/t-shirts)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/category/t-shirts', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('T-Shirts');

    // Screenshot 6: Category T-Shirts
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-category-tshirts-desktop.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-category-tshirts-desktop.png');
  });

  test('07. Multi-Attribute Filter Query (/products?fit=Tailored)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/products?fit=Tailored', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Verify filter chip or applied indicator
    await expect(page.locator('text=Applied').first()).toBeVisible();

    // Screenshot 7: Filtered Catalogue
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-catalogue-filtered-query-desktop.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-catalogue-filtered-query-desktop.png');
  });

  test('08. Product Detail Page (PDP Desktop)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/products/shirt-01-the-sovereign-oxford-shirt', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Verify PDP core elements
    await expect(page.locator('h1')).toContainText('The Sovereign Oxford Shirt');
    await expect(page.locator('text=Colour:').first()).toBeVisible();
    await expect(page.locator('text=Size:').first()).toBeVisible();
    await expect(page.locator('text=Add to Bag').first()).toBeVisible();
    await expect(page.locator('text=SKU:').first()).toBeVisible();

    // Screenshot 8: PDP Desktop
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-pdp-desktop-1440x900.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-pdp-desktop-1440x900.png');
  });

  test('09. Product Detail Page (PDP Mobile 390x844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto('http://127.0.0.1:3000/products/shirt-01-the-sovereign-oxford-shirt', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Screenshot 9: PDP Mobile
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-pdp-mobile-390x844.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-pdp-mobile-390x844.png');
  });

  test('10. Sartorial Size Guide Modal Open', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/products/shirt-01-the-sovereign-oxford-shirt', { waitUntil: 'networkidle' });

    // Click Size Guide link
    const sizeGuideBtn = page.locator('button:has-text("Sartorial Size Guide")').first();
    await sizeGuideBtn.click();

    // Verify modal is visible
    await expect(page.locator('div[role="dialog"]')).toBeVisible();
    await expect(page.locator('h3:has-text("Sartorial Size Guide")')).toBeVisible();

    // Screenshot 10: Size Guide Modal
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-pdp-size-guide-modal-open.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-pdp-size-guide-modal-open.png');

    // Close modal
    await page.locator('button:has-text("Close Guide")').click();
    await expect(page.locator('div[role="dialog"]')).not.toBeVisible();
  });

  test('11. Add to Bag Simulated Notification Feedback', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/products/shirt-01-the-sovereign-oxford-shirt', { waitUntil: 'networkidle' });

    // Click Add to Bag
    const addToBagBtn = page.locator('button:has-text("Add to Bag")');
    await addToBagBtn.click();

    // Verify feedback notice appears
    await expect(page.locator('text=added to').first()).toBeVisible();

    // Screenshot 11: Add to Bag feedback
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-pdp-add-to-bag-feedback.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-pdp-add-to-bag-feedback.png');
  });

  test('12. Curated Collections Overview (/collections)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/collections', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('Curated Collections');

    // Screenshot 12: Collections Overview
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-collections-overview-desktop.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-collections-overview-desktop.png');
  });

  test('13. Collection Detail Page (/collections/sovereign)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/collections/sovereign', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('The Sovereign Collection');

    // Screenshot 13: Collection Detail
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-collection-detail-desktop.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-collection-detail-desktop.png');
  });

  test('14. New Arrivals Page (/new-in)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/new-in', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('New Arrivals');

    // Screenshot 14: New In Page
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-new-in-desktop.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-new-in-desktop.png');
  });

  test('15. Interactive Search Overlay & Suggestions', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000', { waitUntil: 'networkidle' });

    // Open search overlay
    const searchBtn = page.locator('button[aria-label="Search collection"]').first();
    await searchBtn.click();

    // Verify search modal is open
    const searchInput = page.locator('input[aria-label="Search catalogue"]');
    await expect(searchInput).toBeVisible();

    // Type query
    await searchInput.fill('Sovereign');
    await page.waitForTimeout(400); // Wait for debounce

    // Screenshot 15: Search Overlay
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-search-overlay-suggestions.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-search-overlay-suggestions.png');

    // Close search overlay
    await page.keyboard.press('Escape');
  });

  test('16. Search Results Page (/search?q=Sovereign)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/search?q=Sovereign', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('Search: “Sovereign”');

    // Screenshot 16: Search Results
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-search-results-desktop.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-search-results-desktop.png');
  });

  test('17. Mobile Navigation Drawer Open (390x844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:3000', { waitUntil: 'networkidle' });

    // Click hamburger button
    const hamburgerBtn = page.locator('button[aria-label="Open Navigation Menu"]');
    await hamburgerBtn.click();

    // Verify drawer is open
    const closeBtn = page.locator('button[aria-label="Close Navigation Menu"]');
    await expect(closeBtn).toBeVisible();

    // Screenshot 17: Mobile Navigation Drawer
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-mobile-nav-drawer-open.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-mobile-nav-drawer-open.png');

    // Close drawer
    await closeBtn.click();
  });

  test('18. Mobile Filter Drawer Open (390x844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:3000/products', { waitUntil: 'networkidle' });

    // Click mobile filters trigger
    const filterBtn = page.locator('button:has-text("Filters")').first();
    await filterBtn.click();

    // Verify filter drawer is open
    await expect(page.locator('text=Refine Selection').first()).toBeVisible();

    // Screenshot 18: Mobile Filter Drawer
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-mobile-filter-drawer-open.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-mobile-filter-drawer-open.png');
  });

  test('19. Custom Editorial 404 Page (/products/non-existent-garment-test-1234)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/products/non-existent-garment-test-1234', { waitUntil: 'networkidle' });
    expect([404, 200]).toContain(response?.status());

    await expect(page.locator('h1')).toContainText('This Garment Does Not Exist');

    // Screenshot 19: Custom 404 Not Found
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'phase4-custom-404-desktop.png'),
      fullPage: false,
    });
    syncScreenshot('phase4-custom-404-desktop.png');
  });
});
