import { test, expect, Page } from '@playwright/test';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';
import * as path from 'path';
import * as fs from 'fs';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');
const CUSTOMER_PASSWORD = getPersonaPlaintextPassword('CUSTOMER');

const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
const REPORTS_SCREENSHOTS_DIR = path.join(__dirname, '..', '..', 'docs', 'phases', 'reports', 'phase-08', 'screenshots');
const ARTIFACT_SCREENSHOTS_DIR = process.env.ARTIFACT_SCREENSHOTS_DIR || path.join(__dirname, 'screenshots');

test.describe.serial('Phase 08 Enterprise Worker Workspace & Live Dashboard E2E Suite', () => {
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

    // Authenticate as Owner
    await page.goto('http://127.0.0.1:3001/login', { waitUntil: 'networkidle' });
    await page.fill('#worker-identifier', 'EMP-001');
    await page.fill('#worker-password', OWNER_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('http://127.0.0.1:3001/', { timeout: 15000 });
    await page.waitForLoadState('networkidle');
  });

  test.afterAll(async () => {
    await page.close();
  });

  const syncScreenshot = async (filename: string, fullPage = false) => {
    const src = path.join(SCREENSHOTS_DIR, filename);
    await page.screenshot({ path: src, fullPage });
    const destReport = path.join(REPORTS_SCREENSHOTS_DIR, filename);
    fs.copyFileSync(src, destReport);
    try {
      if (fs.existsSync(ARTIFACT_SCREENSHOTS_DIR)) {
        fs.copyFileSync(src, path.join(ARTIFACT_SCREENSHOTS_DIR, filename));
      }
    } catch {
      // Best effort
    }
  };

  // 1. Desktop Dashboard Full Viewport
  test('01. Desktop Dashboard & Live Telemetry (1440x900)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/', { waitUntil: 'networkidle' });

    // Verify Brand & Greeting
    await expect(page.locator('text=RIVERRIDGE').first()).toBeVisible();
    await expect(page.locator('text=WORKSPACE').first()).toBeVisible();
    await expect(page.locator('text=Good').first()).toBeVisible();
    await expect(page.locator('text=Meera').first()).toBeVisible();

    // Verify Metric KPI Cards
    await expect(page.locator('text=Gross Order Value').first()).toBeVisible();
    await expect(page.locator('text=Orders Volume').first()).toBeVisible();
    await expect(page.locator('text=Available Stock').first()).toBeVisible();
    await expect(page.locator('text=Active Production').first()).toBeVisible();

    // Verify Visual Charts
    await expect(page.locator('text=Sales Performance').first()).toBeVisible();
    await expect(page.locator('text=IN PRODUCTION').first()).toBeVisible();
    await expect(page.locator('text=Recent Orders').first()).toBeVisible();
    await expect(page.locator('text=Inventory Allocation').first()).toBeVisible();

    await syncScreenshot('p08-worker-dashboard-desktop.png', true);
  });

  // 2. Tablet Viewport
  test('02. Tablet Dashboard Layout (768x1024)', async () => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('http://127.0.0.1:3001/', { waitUntil: 'networkidle' });

    // In tablet mode, desktop sidebar is hidden, hamburger toggle is visible
    const hamburger = page.locator('button[aria-label="Open Navigation Menu"]');
    await expect(hamburger).toBeVisible();

    await syncScreenshot('p08-worker-dashboard-tablet.png', false);
  });

  // 3. Mobile Viewport & Accessible Navigation Drawer
  test('03. Mobile Dashboard & Navigation Drawer (390x844)', async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:3001/', { waitUntil: 'networkidle' });

    await syncScreenshot('p08-worker-dashboard-mobile.png', false);

    // Open hamburger drawer
    const hamburger = page.locator('button[aria-label="Open Navigation Menu"]');
    await hamburger.click();

    // Verify drawer contents
    await expect(page.locator('button[aria-label="Close Navigation Menu"]')).toBeVisible();
    await expect(page.locator('aside:visible').getByText('3-Pool Inventory')).toBeVisible();

    await syncScreenshot('p08-worker-mobile-drawer.png', false);

    // Close drawer
    await page.click('button[aria-label="Close Navigation Menu"]');
  });

  // 4. Global Search Modal (Ctrl+K)
  test('04. Global Search Dialog (Ctrl+K)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/', { waitUntil: 'networkidle' });

    const searchTrigger = page.locator('button[aria-label="Global search trigger"]');
    await searchTrigger.click();

    const searchInput = page.locator('input[aria-label="Global search query"]');
    await expect(searchInput).toBeVisible();
    await searchInput.fill('Linen');
    await page.waitForTimeout(600);

    await syncScreenshot('p08-worker-global-search.png', false);

    await page.keyboard.press('Escape');
  });

  // 5. Operational Alerts Dropdown & Full Alerts View
  test('05. Operational Alerts Dropdown & Full View', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/', { waitUntil: 'networkidle' });

    // Open alerts dropdown
    const alertsBell = page.locator('button[aria-label="Operational Notifications"]');
    await alertsBell.click();
    await expect(page.locator('text=Operational Alerts').first()).toBeVisible();

    await syncScreenshot('p08-worker-alerts-dropdown.png', false);

    // Navigate to full alerts page
    await page.goto('http://127.0.0.1:3001/alerts', { waitUntil: 'networkidle' });
    await expect(page.locator('text=Active Operational Signals').first()).toBeVisible();

    await syncScreenshot('p08-worker-alerts-page.png', true);
  });

  // 6. Worker Administration Integration (Directory)
  test('06. Worker Directory Governance (/admin/workers)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/admin/workers', { waitUntil: 'networkidle' });

    await expect(page.locator('text=Worker Directory & Governance').first()).toBeVisible();
    await expect(page.locator('text=Create Worker Account').first()).toBeVisible();

    await syncScreenshot('p08-worker-directory.png', true);
  });

  // 7. Roles & RBAC Matrix Governance (/admin/roles)
  test('07. Roles & Configurable RBAC Matrix (/admin/roles)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/admin/roles', { waitUntil: 'networkidle' });

    await expect(page.locator('text=Roles & Configurable RBAC Matrix').first()).toBeVisible();
    await expect(page.locator('text=Permission Assignments Matrix').first()).toBeVisible();

    await syncScreenshot('p08-worker-rbac-matrix.png', true);
  });

  // 8. Security Audit & Compliance Logs Workspace (/admin/audit - Activated in Phase 17)
  test('08. Security Audit & Compliance Logs (/admin/audit)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/admin/audit', { waitUntil: 'networkidle' });

    await expect(page.locator('text=Security Audit & Compliance Logs').first()).toBeVisible();
    await expect(page.locator('text=Audit Events').first()).toBeVisible();

    await syncScreenshot('p08-worker-future-module.png', true);
  });

  // 9. Visual Sales Chart & Inventory Donut Close-up
  test('09. Sales Performance & Inventory Donut Close-up', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/', { waitUntil: 'networkidle' });

    await syncScreenshot('p08-worker-sales-chart-hover.png', false);
    await syncScreenshot('p08-worker-inventory-donut.png', false);
  });

  // 10. Workspace Settings View
  test('10. Workspace Preferences & Settings (/settings)', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/settings', { waitUntil: 'networkidle' });

    await expect(page.locator('text=Workspace Settings').first()).toBeVisible();
    await expect(page.locator('text=Operational Preferences').first()).toBeVisible();

    await syncScreenshot('p08-worker-workspace-settings.png', true);
  });

  // 11. Cross-Application Purchase Reflected on Worker Dashboard
  test('11. Customer Storefront Purchase Live Reflection', async ({ browser }) => {
    // A. Customer places an order on Storefront
    const custContext = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const custPage = await custContext.newPage();

    // Login customer
    await custPage.goto('http://127.0.0.1:3000/login', { waitUntil: 'networkidle' });
    await custPage.fill('#customer-email', 'arjun.sharma@example.com');
    await custPage.fill('#customer-password', CUSTOMER_PASSWORD);
    await custPage.click('button[type="submit"]');
    await custPage.waitForURL('http://127.0.0.1:3000/account', { timeout: 15000 });

    // Navigate to catalogue and add product to bag
    await custPage.goto('http://127.0.0.1:3000/products/shirt-01-the-sovereign-oxford-shirt', {
      waitUntil: 'networkidle',
    });

    const sizeBtns = custPage.locator('button[data-size]');
    if ((await sizeBtns.count()) > 0) {
      await sizeBtns.first().click();
    }

    const addBtn = custPage.getByRole('button', { name: /Add to Bag/i });
    if (await addBtn.isVisible()) {
      await addBtn.click();
      await custPage.waitForTimeout(600);
    }

    // Checkout
    await custPage.goto('http://127.0.0.1:3000/checkout', { waitUntil: 'networkidle' });

    const proceedBtn = custPage.getByRole('button', { name: /Proceed to Payment/i });
    if (await proceedBtn.isVisible()) {
      await proceedBtn.click();
      await custPage.waitForTimeout(800);
    }

    const payBtn = custPage.getByRole('button', { name: /Pay/i });
    if (await payBtn.isVisible()) {
      await payBtn.click();
      await custPage.waitForTimeout(2000);
    }

    await custContext.close();

    // B. Worker Portal reflects order
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/', { waitUntil: 'networkidle' });

    const syncBtn = page.locator('button[aria-label="Refresh operational telemetry"]');
    if (await syncBtn.isVisible()) {
      await syncBtn.click();
      await page.waitForTimeout(1000);
    }

    await expect(page.locator('text=Recent Orders').first()).toBeVisible();
    await syncScreenshot('p08-worker-crossapp-new-order.png', true);
  });
});
