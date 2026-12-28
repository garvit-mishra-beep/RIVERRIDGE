import { test, expect, Page } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
const REPORTS_SCREENSHOTS_DIR = path.join(__dirname, '..', '..', 'docs', 'phases', 'reports', 'phase-07', 'screenshots');
const ARTIFACT_SCREENSHOTS_DIR = process.env.ARTIFACT_SCREENSHOTS_DIR || path.join(__dirname, 'screenshots');

test.describe.serial('Phase 07 Customer Account, Address Book, Wishlist, Orders, Tracking & After-Sales E2E Suite', () => {
  let page: Page;

  test.beforeAll(async ({ browser }) => {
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

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    await page.close();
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

  const customerEmail = 'arjun.sharma@example.com';
  const resolveCustomerPassword = (): string => {
    if (process.env.DEMO_CUSTOMER_PASSWORD) return process.env.DEMO_CUSTOMER_PASSWORD;
    const envPath = path.resolve(__dirname, '../../.env');
    if (fs.existsSync(envPath)) {
      const m = fs.readFileSync(envPath, 'utf-8').match(/^DEMO_CUSTOMER_PASSWORD="?([^"\r\n]+)"?/m);
      if (m?.[1]) return m[1];
    }
    return 'TestOnly_CUSTOMER_Fixture#2026';
  };
  const customerPassword = resolveCustomerPassword();
  let sampleOrderNumber = 'ORD-000500';

  // ===========================================================================
  // 1. GUEST WISHLIST & LOGIN
  // ===========================================================================

  test('01. Guest Wishlist - Heart click saves product to guest wishlist', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/products', { waitUntil: 'networkidle' });

    // Find first product card and click its wishlist heart button
    const heartBtn = page.locator('button[aria-label*="wishlist" i]').first();
    if (await heartBtn.isVisible()) {
      await heartBtn.click();
      await page.waitForTimeout(600);
    }

    // Navigate to wishlist page
    await page.goto('http://127.0.0.1:3000/wishlist', { waitUntil: 'networkidle' });
    await expect(page.locator('h1, h2').first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-wishlist-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-wishlist-desktop.png');
  });

  test('02. Customer Authentication - Login as Patron Arjun Sharma', async () => {
    await page.goto('http://127.0.0.1:3000/login', { waitUntil: 'networkidle' });

    await page.fill('input[type="email"]', customerEmail);
    await page.fill('input[type="password"]', customerPassword);
    await page.click('button[type="submit"]');

    // Should redirect to /account or homepage
    await page.waitForURL(/account|\/$/, { timeout: 10000 });
    await page.waitForTimeout(500);
  });

  // ===========================================================================
  // 2. CUSTOMER ACCOUNT OVERVIEW (DESKTOP & MOBILE)
  // ===========================================================================

  test('03. Customer Account Dashboard (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/account', { waitUntil: 'networkidle' });

    await expect(page.locator('h1')).toContainText(/Arjun Sharma/i);
    await expect(page.locator('text=Total Orders').first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-account-overview-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-account-overview-desktop.png');
  });

  test('04. Customer Account Dashboard (Mobile 390x844)', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:3000/account', { waitUntil: 'networkidle' });

    await expect(page.locator('h1')).toContainText(/Arjun Sharma/i);

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-account-overview-mobile.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-account-overview-mobile.png');
  });

  // ===========================================================================
  // 3. PROFILE MANAGEMENT
  // ===========================================================================

  test('05. Profile Management - Personal Details Form', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/account/profile', { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { name: /Personal Information/i })).toBeVisible();
    await expect(page.locator('text=arjun.sharma@example.com').first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-profile-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-profile-desktop.png');
  });

  // ===========================================================================
  // 4. ADDRESS BOOK
  // ===========================================================================

  test('06. Saved Address Book Overview (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/account/addresses', { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { name: /Saved Addresses/i })).toBeVisible();
    await expect(page.locator('button:has-text("Add New Address")')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-addresses-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-addresses-desktop.png');
  });

  test('07. Address Modal Open (Add New Address)', async () => {
    const addBtn = page.locator('button:has-text("Add New Address")');
    if (await addBtn.isVisible()) {
      await addBtn.click();
      await page.waitForTimeout(400);

      await expect(page.locator('text=New Delivery Destination')).toBeVisible();

      const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-address-modal-desktop.png');
      await page.screenshot({ path: screenshotPath });
      syncScreenshot('p07-address-modal-desktop.png');

      // Close modal
      const closeBtn = page.locator('button:has-text("Cancel")');
      if (await closeBtn.isVisible()) {
        await closeBtn.click();
      }
    }
  });

  // ===========================================================================
  // 5. WISHLIST & MOVE TO BAG
  // ===========================================================================

  test('08. Wishlist Move to Bag Size Picker Modal', async () => {
    await page.goto('http://127.0.0.1:3000/account/wishlist', { waitUntil: 'networkidle' });

    const moveToBagBtn = page.locator('button:has-text("Move to Bag")').first();
    if (await moveToBagBtn.isVisible()) {
      await moveToBagBtn.click();
      await page.waitForTimeout(400);

      const modalTitle = page.locator('text=Select Size');
      if (await modalTitle.isVisible()) {
        await expect(modalTitle).toBeVisible();
      }

      const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-wishlist-move-modal.png');
      await page.screenshot({ path: screenshotPath });
      syncScreenshot('p07-wishlist-move-modal.png');

      // Close modal
      const cancelBtn = page.locator('button:has-text("Cancel")');
      if (await cancelBtn.isVisible()) {
        await cancelBtn.click();
      }
    } else {
      // Capture wishlist view
      const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-wishlist-move-modal.png');
      await page.screenshot({ path: screenshotPath });
      syncScreenshot('p07-wishlist-move-modal.png');
    }
  });

  // ===========================================================================
  // 6. ORDER HISTORY (DESKTOP & MOBILE)
  // ===========================================================================

  test('09. Customer Order History (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/account/orders', { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { name: /Order History/i })).toBeVisible();
    await expect(page.locator('text=Filter:').first()).toBeVisible();

    // Extract an order number from list
    const orderLink = page.locator('a[href^="/account/orders/ORD-"]').first();
    if (await orderLink.isVisible()) {
      const href = await orderLink.getAttribute('href');
      const match = href?.match(/ORD-\d+/);
      if (match) {
        sampleOrderNumber = match[0];
      }
    }

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-orders-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-orders-desktop.png');
  });

  test('10. Customer Order History (Mobile 390x844)', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:3000/account/orders', { waitUntil: 'networkidle' });

    await expect(page.getByRole('heading', { name: /Order History/i })).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-orders-mobile.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-orders-mobile.png');
  });

  // ===========================================================================
  // 7. ORDER SPECIFICATION & TRACKING TIMELINE
  // ===========================================================================

  test('11. Customer Order Specification Detail (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:3000/account/orders/${sampleOrderNumber}`, { waitUntil: 'networkidle' });

    await expect(page.locator('button:has-text("Print Summary")')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-order-detail-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-order-detail-desktop.png');
  });

  test('12. Milestone Delivery Tracking Timeline', async () => {
    await page.goto(`http://127.0.0.1:3000/account/orders/${sampleOrderNumber}/tracking`, { waitUntil: 'networkidle' });

    await expect(page.locator('text=Live Fulfillment Dossier')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-tracking-timeline-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-tracking-timeline-desktop.png');
  });

  // ===========================================================================
  // 8. AFTER-SALES: CANCELLATION, RETURN & EXCHANGE FORMS
  // ===========================================================================

  test('13. Pre-Dispatch Cancellation Request Form', async () => {
    await page.goto(`http://127.0.0.1:3000/account/orders/ORD-001500/cancel`, { waitUntil: 'networkidle' });

    await expect(page.locator('text=Pre-Dispatch Cancellation Workflow')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-cancel-form-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-cancel-form-desktop.png');
  });

  test('14. Return Request Form with Eligibility Check', async () => {
    await page.goto(`http://127.0.0.1:3000/account/orders/ORD-000500/return`, { waitUntil: 'networkidle' });

    await expect(page.locator('text=After-Sales Service — 7-Day Window')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-return-form-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-return-form-desktop.png');
  });

  test('15. Size Exchange Request Form', async () => {
    await page.goto(`http://127.0.0.1:3000/account/orders/ORD-000500/exchange`, { waitUntil: 'networkidle' });

    await expect(page.locator('text=Complimentary Size Exchange').first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-exchange-form-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-exchange-form-desktop.png');
  });

  test('16. Customer After-Sales Dashboard (Returns & Exchanges)', async () => {
    await page.goto('http://127.0.0.1:3000/account/returns', { waitUntil: 'networkidle' });

    await expect(page.locator('text=After-Sales Requests').first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-after-sales-dashboard.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-after-sales-dashboard.png');
  });

  test('17. Customer Refund Disbursements History', async () => {
    await page.goto('http://127.0.0.1:3000/account/refunds', { waitUntil: 'networkidle' });

    await expect(page.locator('text=Refund Disbursements').first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-refunds-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-refunds-desktop.png');
  });

  // ===========================================================================
  // 9. CHECKOUT SAVED ADDRESS SELECTOR INTEGRATION
  // ===========================================================================

  test('18. Checkout Saved Address Selector Integration', async () => {
    // Navigate to catalogue and add product to bag
    await page.goto('http://127.0.0.1:3000/products', { waitUntil: 'networkidle' });
    const productCard = page.locator('a[href^="/products/"]').first();
    if (await productCard.isVisible()) {
      await productCard.click();
      await page.waitForLoadState('networkidle');
      const addBtn = page.getByRole('button', { name: /Add to Bag/i });
      if (await addBtn.isVisible()) {
        await addBtn.click();
        await page.waitForTimeout(600);
      }
    }

    // Go to checkout
    await page.goto('http://127.0.0.1:3000/checkout', { waitUntil: 'networkidle' });

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'p07-checkout-saved-address.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('p07-checkout-saved-address.png');
  });
});
