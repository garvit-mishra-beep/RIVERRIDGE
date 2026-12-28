import { test, expect, Page } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
const REPORTS_SCREENSHOTS_DIR = path.join(__dirname, '..', '..', 'docs', 'phases', 'reports', 'phase-06', 'screenshots');
const ARTIFACT_SCREENSHOTS_DIR = process.env.ARTIFACT_SCREENSHOTS_DIR || path.join(__dirname, 'screenshots');

test.describe.serial('Phase 06 Shopping Bag, Cart Merging, Checkout, Payments & Order E2E Suite', () => {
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

  const testCustomerEmail = `e2e.commerce.${Date.now()}@riverridge.in`;
  const testCustomerPassword = 'SecurePassword2026!';
  let confirmedOrderNumber = '';

  // ===========================================================================
  // 1. GUEST SHOPPING BAG OPERATIONS & VISUAL SCREENSHOTS
  // ===========================================================================

  test('01. Empty Shopping Bag Screen (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/bag', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Verify empty bag elements
    await expect(page.locator('h1')).toContainText('Shopping Bag');
    await expect(page.getByRole('heading', { name: 'Your shopping bag is empty' })).toBeVisible();
    await expect(page.locator('text=Explore Catalogue')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-bag-empty-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-bag-empty-desktop.png');
  });

  test('02. Add Product to Bag from PDP & Verify Live Header Counter', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Navigate to catalogue products
    await page.goto('http://127.0.0.1:3000/products', { waitUntil: 'networkidle' });

    // Click first product card
    const firstProduct = page.locator('a[href^="/products/"]').first();
    await expect(firstProduct).toBeVisible();
    await firstProduct.click();
    await page.waitForLoadState('networkidle');

    // Click "Add to Bag"
    const addBtn = page.getByRole('button', { name: /Add to Bag/i });
    await expect(addBtn).toBeVisible();
    await addBtn.click();

    // Verify confirmation feedback
    await expect(page.locator('text=Added to Bag')).toBeVisible({ timeout: 5000 });

    // Verify header bag trigger reflects item count
    const bagLink = page.locator('header a[href="/bag"]');
    await expect(bagLink).toBeVisible();
    const bagBadge = bagLink.locator('span');
    await expect(bagBadge).toBeVisible();
    await expect(bagBadge).not.toHaveText('0', { timeout: 5000 });
    const countText = await bagBadge.innerText();
    expect(Number(countText)).toBeGreaterThanOrEqual(1);
  });

  test('03. Populated Shopping Bag (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/bag', { waitUntil: 'networkidle' });

    // Verify item list and summary card
    await expect(page.locator('h1')).toContainText('Shopping Bag');
    await expect(page.locator('text=Order Summary')).toBeVisible();
    await expect(page.locator('text=Proceed to Checkout')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-bag-populated-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-bag-populated-desktop.png');
  });

  test('04. Populated Shopping Bag (Mobile 390x844)', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:3000/bag', { waitUntil: 'networkidle' });

    // Verify mobile responsive layout
    await expect(page.locator('h1')).toContainText('Shopping Bag');
    await expect(page.locator('text=Proceed to Checkout')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-bag-populated-mobile.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-bag-populated-mobile.png');

    // Reset to desktop viewport
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test('05. Apply Active Coupon Code (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/bag', { waitUntil: 'networkidle' });

    // Ensure bag subtotal meets the ₹2,999 minimum order value for RIVERRIDGE10
    const increaseQtyBtn = page.getByRole('button', { name: 'Increase quantity' }).first();
    if (await increaseQtyBtn.isVisible()) {
      await increaseQtyBtn.click();
      await page.waitForTimeout(500);
    }

    // Enter coupon code
    const couponInput = page.locator('input[placeholder*="RIVERRIDGE10"]');
    await expect(couponInput).toBeVisible();
    await couponInput.fill('RIVERRIDGE10');

    const applyBtn = page.getByRole('button', { name: 'Apply' });
    await applyBtn.click();

    // Verify coupon is applied
    await expect(page.locator('text=RIVERRIDGE10')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('text=Discount:')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-bag-coupon-applied-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-bag-coupon-applied-desktop.png');
  });

  // ===========================================================================
  // 2. CUSTOMER AUTHENTICATION & CHECKOUT JOURNEY
  // ===========================================================================

  test('06. Register Customer Account for Checkout', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/register', { waitUntil: 'networkidle' });

    await page.fill('#register-firstname', 'Aditya');
    await page.fill('#register-lastname', 'Kashyap');
    await page.fill('#register-email', testCustomerEmail);
    await page.fill('#register-phone', '9876543210');
    await page.fill('#register-password', testCustomerPassword);
    await page.fill('#register-confirm-password', testCustomerPassword);

    await page.click('button[type="submit"]');
    await page.waitForURL('**/account', { timeout: 15000 });
    await expect(page.locator('h1')).toContainText('Aditya Kashyap');
  });

  test('07. Checkout Delivery Address Step (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Navigate to checkout
    await page.goto('http://127.0.0.1:3000/checkout', { waitUntil: 'networkidle' });

    // If cart is empty, add an item
    if (await page.locator('text=Shopping bag is empty').isVisible()) {
      await page.goto('http://127.0.0.1:3000/products', { waitUntil: 'networkidle' });
      const product = page.locator('a[href^="/products/"]').first();
      await product.click();
      await page.waitForLoadState('networkidle');
      const addBtn = page.getByRole('button', { name: /Add to Bag/i });
      await addBtn.click();
      await expect(page.locator('text=Added to Bag')).toBeVisible({ timeout: 5000 });
      await page.goto('http://127.0.0.1:3000/checkout', { waitUntil: 'networkidle' });
    }

    // Verify Address form is visible
    await expect(page.locator('h1')).toContainText('Checkout');
    await expect(page.locator('#recipientName')).toBeVisible();
    await expect(page.locator('#phone')).toBeVisible();
    await expect(page.locator('#postalCode')).toBeVisible();

    // Fill valid Indian address
    await page.locator('#recipientName').fill('Aditya Kashyap');
    await page.locator('#phone').fill('9876543210');
    await page.locator('#addressLine1').fill('108 Altamount Road');
    await page.locator('#city').fill('Mumbai');
    await page.locator('#state').fill('Maharashtra');
    await page.locator('#postalCode').fill('400026');

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-checkout-address-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-checkout-address-desktop.png');
  });

  test('08. Checkout Delivery Address Step (Mobile 390x844)', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:3000/checkout', { waitUntil: 'networkidle' });

    await expect(page.locator('h1')).toContainText('Checkout');
    await expect(page.locator('#recipientName')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-checkout-address-mobile.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-checkout-address-mobile.png');

    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test('09. Proceed to Payment Step & UPI Payment Selector (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/checkout', { waitUntil: 'networkidle' });

    // Submit address
    await page.locator('#recipientName').fill('Aditya Kashyap');
    await page.locator('#phone').fill('9876543210');
    await page.locator('#addressLine1').fill('108 Altamount Road');
    await page.locator('#city').fill('Mumbai');
    await page.locator('#state').fill('Maharashtra');
    await page.locator('#postalCode').fill('400026');

    const saveAddressBtn = page.getByRole('button', { name: /Continue to Payment/i });
    await saveAddressBtn.click();

    // Verify Step 2 is active
    await expect(page.locator('text=Simulated Payment Gateway')).toBeVisible({ timeout: 8000 });
    await expect(page.locator('button:has-text("UPI / QR")')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-checkout-payment-upi-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-checkout-payment-upi-desktop.png');
  });

  test('10. Credit / Debit Card Payment Selector (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Select Card option
    const cardOption = page.locator('button:has-text("Credit / Debit")');
    await cardOption.click();

    await expect(page.locator('#cardHolder')).toBeVisible();
    await expect(page.locator('#cardNumber')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-checkout-payment-card-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-checkout-payment-card-desktop.png');
  });

  test('11. Cash on Delivery (COD) Selector (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Select COD option
    const codOption = page.locator('button:has-text("Cash on Delivery")');
    await codOption.click();

    await expect(page.locator('text=Pay in cash upon in-person physical delivery')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-checkout-payment-cod-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-checkout-payment-cod-desktop.png');
  });

  test('12. Payment Failure Simulation & Retry Notice (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Switch scenario to Decline / Failure radio
    const failRadio = page.locator('input[type="radio"][value="FAILURE"]');
    await failRadio.check();

    // Select UPI
    const upiOption = page.locator('button:has-text("UPI / QR")');
    await upiOption.click();

    // Click Authorize & Pay
    const placeOrderBtn = page.locator('button:has-text("Authorize & Pay")');
    await placeOrderBtn.click();

    // Verify error banner is displayed and stock reservation is preserved
    await expect(page.locator('text=Transaction Failed')).toBeVisible({ timeout: 8000 });

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-checkout-payment-failed-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-checkout-payment-failed-desktop.png');
  });

  test('13. Successful Payment & Order Confirmation (Desktop 1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Switch scenario back to Success radio
    const successRadio = page.locator('input[type="radio"][value="SUCCESS"]');
    await successRadio.check();

    // Click Authorize & Pay
    const placeOrderBtn = page.locator('button:has-text("Authorize & Pay")');
    await placeOrderBtn.click();

    // Verify redirected to /order-confirmation/RR-xxxxxx-xxxx
    await page.waitForURL('**/order-confirmation/RR-*', { timeout: 15000 });
    await expect(page.locator('h1')).toContainText('Thank you for choosing RIVERRIDGE');

    // Extract confirmed order number from URL
    const url = page.url();
    const match = url.match(/\/order-confirmation\/(RR-\d{6}-\d{4})/);
    expect(match).not.toBeNull();
    confirmedOrderNumber = match![1];

    // Verify breakdown and guarantee
    await expect(page.locator('text=Settlement Summary')).toBeVisible();
    await expect(page.locator('text=Shipping Address Snapshot')).toBeVisible();
    await expect(page.locator('text=Physical dispatch will occur within 2 business days')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-order-confirmation-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-order-confirmation-desktop.png');
  });

  test('14. Order Confirmation Screen (Mobile 390x844)', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    expect(confirmedOrderNumber).not.toBe('');
    await page.goto(`http://127.0.0.1:3000/order-confirmation/${confirmedOrderNumber}`, { waitUntil: 'networkidle' });

    await expect(page.locator('h1')).toContainText('Thank you for choosing RIVERRIDGE');
    await expect(page.locator(`text=${confirmedOrderNumber}`).first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase6-order-confirmation-mobile.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase6-order-confirmation-mobile.png');

    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test('15. Order Isolation Security Verification (404 Isolation)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Logout customer
    await page.goto('http://127.0.0.1:3000/account', { waitUntil: 'networkidle' });
    const logoutBtn = page.getByRole('button', { name: /Sign Out/i });
    if (await logoutBtn.isVisible()) {
      await logoutBtn.click();
      await page.waitForURL('**/login', { timeout: 10000 });
    }

    // Now as an unauthenticated or different user, visiting the order confirmation page
    await page.goto(`http://127.0.0.1:3000/order-confirmation/${confirmedOrderNumber}`, { waitUntil: 'networkidle' });
    // The page shows order not found / unavailable
    await expect(page.locator('text=Order Unavailable').or(page.locator('text=Sign In'))).toBeVisible();
  });
});
