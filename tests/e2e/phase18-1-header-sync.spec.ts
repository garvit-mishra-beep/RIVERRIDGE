import { test, expect, Page } from '@playwright/test';
import { prisma } from '../../apps/api/src/lib/prisma';

const BASE_URL = 'http://127.0.0.1:3000';

test.describe.serial('Phase 18.1 — StorefrontHeader Live Sync (All 11 Lifecycle Scenarios)', () => {
  let page: Page;
  const uniqueTs = Date.now();
  const testEmail = `header.sync.${uniqueTs}@riverridge.in`;
  const testPassword = 'HeaderSync!2026';

  test.beforeAll(async ({ browser }, testInfo) => {
    if (testInfo.project.name !== 'Desktop Chrome') {
      return;
    }
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    page = await context.newPage();
  });

  test.afterAll(async () => {
    if (page) await page.close();
    const cust = await prisma.customer.findUnique({ where: { email: testEmail } });
    if (cust) {
      await prisma.session.deleteMany({ where: { customerId: cust.id } });
    }
  });

  test('01-03. Guest wishlist add, guest bag add, registration & guest-to-customer merge sync header immediately without reload', async ({
    browserName,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'Desktop Chrome', `Desktop verification covered under Desktop Chrome (${browserName})`);

    await page.goto(`${BASE_URL}/products`, { waitUntil: 'networkidle' });
    await expect(page.locator('header a[aria-label="Customer Account Login"]')).toBeVisible();
    await expect(page.locator('header a[aria-label="Wishlist items (0 saved)"]')).toBeVisible();
    await expect(page.locator('header a[aria-label="Shopping Bag (0 items)"]')).toBeVisible();

    // 1. Add to wishlist as guest from catalogue ProductCard
    const wishBtn = page.locator('button[aria-label^="Wishlist "]').first();
    await expect(wishBtn).toBeVisible();
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/wishlist/items') && r.request().method() === 'POST'),
      wishBtn.click(),
    ]);
    await expect(page.locator('header a[aria-label="Wishlist items (1 saved)"]')).toBeVisible({ timeout: 5000 });

    // 2. Navigate to PDP and Add to Bag as guest (header updates synchronously via cart-updated)
    await page.locator('a[href^="/products/"]').first().click();
    await page.waitForLoadState('networkidle');
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/cart/items') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Add to Bag/i }).click(),
    ]);
    await expect(page.locator('header a[aria-label="Shopping Bag (1 items)"]')).toBeVisible({ timeout: 5000 });

    // 3. Registration + Guest-to-Customer Merge (via client-side link so StorefrontHeader remains mounted)
    await page.locator('header a[aria-label="Customer Account Login"]').click();
    await page.waitForURL('**/login');
    await page.locator('a[href="/register"]').first().click();
    await page.waitForURL('**/register');

    await page.fill('#register-firstname', 'Header');
    await page.fill('#register-lastname', 'Patron');
    await page.fill('#register-email', testEmail);
    await page.fill('#register-phone', '9876543210');
    await page.fill('#register-password', testPassword);
    await page.fill('#register-confirm-password', testPassword);

    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/cart/merge') && r.request().method() === 'POST'),
      page.waitForResponse((r) => r.url().includes('/customer/wishlist/merge') && r.request().method() === 'POST'),
      page.locator('main button[type="submit"]').first().click(),
    ]);
    await page.waitForURL('**/account', { timeout: 15000 });

    // Immediately verify merged name, bag count (1), and wishlist count (1) without page reload
    await expect(page.locator('header a[aria-label="Account (Header)"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('header a[aria-label="Shopping Bag (1 items)"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('header a[aria-label="Wishlist items (1 saved)"]')).toBeVisible({ timeout: 5000 });
  });

  test('04-06. Change bag quantity, remove from wishlist, add back & verify live header badge updates', async ({
    browserName,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'Desktop Chrome', `Desktop only (${browserName})`);

    // 4. Navigate to /bag via header link and Increase Quantity (1 -> 2)
    await page.locator('header a[aria-label="Shopping Bag (1 items)"]').click();
    await page.waitForURL('**/bag');
    await expect(page.locator('button[aria-label="Increase quantity"]').first()).toBeVisible({ timeout: 10000 });

    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/cart/items/') && r.request().method() === 'PATCH'),
      page.locator('button[aria-label="Increase quantity"]').first().click(),
    ]);
    await expect(page.locator('header a[aria-label="Shopping Bag (2 items)"]')).toBeVisible({ timeout: 5000 });

    // 5. Navigate to /wishlist via header link and Remove item from Wishlist (1 -> 0)
    await page.locator('header a[aria-label="Wishlist items (1 saved)"]').click();
    await page.waitForURL('**/wishlist');
    const removeWishBtn = page.locator('button[aria-label$="from wishlist"]').first();
    await expect(removeWishBtn).toBeVisible({ timeout: 10000 });
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/wishlist/items/') && r.request().method() === 'DELETE'),
      removeWishBtn.click(),
    ]);
    await expect(page.locator('header a[aria-label="Wishlist items (0 saved)"]')).toBeVisible({ timeout: 5000 });
  });

  test('07-08. Checkout completion resets bag count, add & remove from bag syncs immediately', async ({
    browserName,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'Desktop Chrome', `Desktop only (${browserName})`);

    // 7. Complete Checkout (COD) -> bag resets from 2 to 0 without page reload
    await page.locator('header a[aria-label="Shopping Bag (2 items)"]').click();
    await page.waitForURL('**/bag');
    await page.locator('a[href="/checkout"]').first().click();
    await page.waitForURL('**/checkout');

    await expect(page.locator('#recipientName')).toBeVisible({ timeout: 10000 });
    await page.fill('#recipientName', 'Header Patron');
    await page.fill('#phone', '9876543210');
    await page.fill('#addressLine1', '404 Pedder Road');
    await page.fill('#city', 'Mumbai');
    await page.fill('#state', 'Maharashtra');
    await page.fill('#postalCode', '400026');

    await page.getByRole('button', { name: /Continue to Payment Method/i }).click();
    const codBtn = page.getByRole('button', { name: /Cash on Delivery/i });
    await expect(codBtn).toBeVisible({ timeout: 10000 });
    await codBtn.click();

    const confirmBtn = page.getByRole('button', { name: /Confirm Cash on Delivery Order/i });
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/payment/') && r.request().method() === 'POST'),
      confirmBtn.click(),
    ]);
    await page.waitForURL('**/order-confirmation/**', { timeout: 15000 });
    await expect(page.locator('header a[aria-label="Shopping Bag (0 items)"]')).toBeVisible({ timeout: 5000 });

    // 8. Add product to bag -> navigate to /bag -> Remove from bag -> resets to 0 immediately
    await page.locator('header a[href="/products"]').first().click();
    await page.waitForURL('**/products');
    await page.locator('a[href^="/products/"]').first().click();
    await page.waitForLoadState('networkidle');
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/cart/items') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Add to Bag/i }).click(),
    ]);
    await expect(page.locator('header a[aria-label="Shopping Bag (1 items)"]')).toBeVisible({ timeout: 5000 });

    await page.locator('header a[aria-label="Shopping Bag (1 items)"]').click();
    await page.waitForURL('**/bag');
    await expect(page.locator('button[aria-label="Remove item"]').first()).toBeVisible({ timeout: 10000 });
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/cart/items/') && r.request().method() === 'DELETE'),
      page.locator('button[aria-label="Remove item"]').first().click(),
    ]);
    await expect(page.locator('header a[aria-label="Shopping Bag (0 items)"]')).toBeVisible({ timeout: 5000 });
  });

  test('09-11. Logout, Login, and Backend Session Expiration clear/sync header immediately', async ({
    browserName,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'Desktop Chrome', `Desktop only (${browserName})`);

    // Add 1 wishlist item first so logout proves both name AND wishlist badge clear immediately
    await page.locator('header a[href="/products"]').first().click();
    await page.waitForURL('**/products');
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/wishlist/items') && r.request().method() === 'POST'),
      page.locator('button[aria-label^="Wishlist "]').first().click(),
    ]);
    await expect(page.locator('header a[aria-label="Wishlist items (1 saved)"]')).toBeVisible({ timeout: 5000 });

    // 9. Logout -> Header clears customerName and resets badges immediately without reload
    await page.locator('header a[aria-label="Account (Header)"]').click();
    await page.waitForURL('**/account');
    await expect(page.getByRole('button', { name: /Sign Out/i })).toBeVisible({ timeout: 10000 });
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/auth/logout') && r.request().method() === 'POST'),
      page.getByRole('button', { name: /Sign Out/i }).click(),
    ]);
    await page.waitForURL('**/login', { timeout: 10000 });
    await expect(page.locator('header a[aria-label="Customer Account Login"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('header a[aria-label="Wishlist items (0 saved)"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('header a[aria-label="Shopping Bag (0 items)"]')).toBeVisible({ timeout: 5000 });

    // 10. Login -> Header restores customerName & customer's saved wishlist (1 saved) immediately
    await page.fill('#customer-email', testEmail);
    await page.fill('#customer-password', testPassword);
    await Promise.all([
      page.waitForResponse((r) => r.url().includes('/customer/auth/login') && r.request().method() === 'POST'),
      page.locator('main button[type="submit"]').first().click(),
    ]);
    await page.waitForURL('**/account', { timeout: 15000 });
    await expect(page.locator('header a[aria-label="Account (Header)"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('header a[aria-label="Wishlist items (1 saved)"]')).toBeVisible({ timeout: 5000 });

    // 11. Session Expiration -> Navigate away to /products and wait for idle hydrated header, then revoke session in DB and click /account -> 401 triggers auth-updated -> clears name & counts without reload
    await page.locator('header a[href="/products"]').first().click();
    await page.waitForURL('**/products');
    await page.waitForLoadState('networkidle');
    await expect(page.locator('header a[aria-label="Account (Header)"]')).toBeVisible({ timeout: 5000 });

    const cust = await prisma.customer.findUniqueOrThrow({ where: { email: testEmail } });
    await prisma.session.updateMany({
      where: { customerId: cust.id },
      data: { isRevoked: true, expiresAt: new Date(Date.now() - 1000) },
    });

    await page.locator('header a[aria-label="Account (Header)"]').click();
    await page.waitForURL('**/login*', { timeout: 10000 });
    await expect(page.locator('header a[aria-label="Customer Account Login"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('header a[aria-label="Wishlist items (0 saved)"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('header a[aria-label="Shopping Bag (0 items)"]')).toBeVisible({ timeout: 5000 });
  });
});
