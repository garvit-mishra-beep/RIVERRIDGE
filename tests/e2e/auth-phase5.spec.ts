import { test, expect } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';
import { getPersonaPlaintextPassword } from '../../apps/api/src/lib/credentials';

const OWNER_PASSWORD = getPersonaPlaintextPassword('OWNER');

const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
const REPORTS_SCREENSHOTS_DIR = path.join(__dirname, '..', '..', 'docs', 'phases', 'reports', 'phase-05', 'screenshots');
const ARTIFACT_SCREENSHOTS_DIR = process.env.ARTIFACT_SCREENSHOTS_DIR || path.join(__dirname, 'screenshots');

test.describe('Phase 05 Authentication, Identity & Session Security E2E Suite', () => {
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

  const testCustomerPassword = 'SecurePassword2026!';

  // ===========================================================================
  // 1. CUSTOMER AUTHENTICATION JOURNEY
  // ===========================================================================

  test('01. Customer Login Page (Desktop 1440x900)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/login', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    // Verify editorial design elements
    await expect(page.locator('h1')).toContainText('Sign In to Your Account');
    await expect(page.locator('#customer-email')).toBeVisible();
    await expect(page.locator('#customer-password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();
    await expect(page.locator('text=Create a member account')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase5-customer-login-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase5-customer-login-desktop.png');
  });

  test('02. Customer Registration Page (Desktop 1440x900)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const response = await page.goto('http://127.0.0.1:3000/register', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('Create Your Account');
    await expect(page.locator('#register-firstname')).toBeVisible();
    await expect(page.locator('#register-lastname')).toBeVisible();
    await expect(page.locator('#register-email')).toBeVisible();
    await expect(page.locator('#register-password')).toBeVisible();
    await expect(page.locator('#register-confirm-password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Complete Enrolment' })).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase5-customer-register-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase5-customer-register-desktop.png');
  });

  test('03. Customer Registration -> Account Page (Desktop 1440x900)', async ({ page }) => {
    const registrationEmail = `e2e.shopper.${Date.now()}.${Math.floor(Math.random() * 10000)}@riverridge.in`;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3000/register', { waitUntil: 'networkidle' });

    await page.fill('#register-firstname', 'Kavita');
    await page.fill('#register-lastname', 'Menon');
    await page.fill('#register-email', registrationEmail);
    await page.fill('#register-phone', '9876543210');
    await page.fill('#register-password', testCustomerPassword);
    await page.fill('#register-confirm-password', testCustomerPassword);

    await page.click('button[type="submit"]');

    // Should redirect to /account upon successful registration
    await page.waitForURL('**/account', { timeout: 15000 });
    await expect(page.locator('h1')).toContainText('Kavita Menon');
    await expect(page.locator(`text=${registrationEmail}`)).toBeVisible();
    await expect(page.locator('text=Active').first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase5-customer-account-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase5-customer-account-desktop.png');
  });

  test('04. Customer Login Page (Mobile 390x844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto('http://127.0.0.1:3000/login', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toContainText('Sign In to Your Account');
    await expect(page.locator('#customer-email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Sign In' })).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase5-customer-login-mobile.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase5-customer-login-mobile.png');
  });

  // ===========================================================================
  // 2. WORKER PORTAL & RBAC JOURNEY
  // ===========================================================================

  test('05. Worker Portal Protected Redirect -> Login Page (Desktop 1440x900)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Attempt visiting root of worker portal
    await page.goto('http://127.0.0.1:3001/', { waitUntil: 'networkidle' });

    // Should automatically redirect unauthenticated worker to /login
    await page.waitForURL('**/login', { timeout: 15000 });
    await expect(page.locator('h2')).toContainText('Worker Authentication');
    await expect(page.locator('text=LOOPBACK RESTRICTED')).toBeVisible();
    await expect(page.locator('#worker-identifier')).toBeVisible();
    await expect(page.locator('#worker-password')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase5-worker-login-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase5-worker-login-desktop.png');
  });

  test('06. Worker Login -> Authenticated Dashboard (Desktop 1440x900)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/login', { waitUntil: 'networkidle' });

    // Login as Meera Patel (EMP-001 / OWNER)
    await page.fill('#worker-identifier', 'EMP-001');
    await page.fill('#worker-password', OWNER_PASSWORD);
    await page.click('button[type="submit"]');

    // Should redirect to dashboard root
    await page.waitForURL('http://127.0.0.1:3001/', { timeout: 15000 });
    await expect(page.locator('h1')).toContainText('Meera');
    await expect(page.locator('text=Operational Telemetry').first()).toBeVisible();
    await expect(page.locator('a[href="/admin/workers"]').first()).toBeVisible();
    await expect(page.locator('a[href="/admin/roles"]').first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase5-worker-dashboard-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase5-worker-dashboard-desktop.png');
  });

  test('07. Worker Account Management (Desktop 1440x900)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Login first
    await page.goto('http://127.0.0.1:3001/login', { waitUntil: 'networkidle' });
    await page.fill('#worker-identifier', 'EMP-001');
    await page.fill('#worker-password', OWNER_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('http://127.0.0.1:3001/', { timeout: 15000 });

    // Navigate to /admin/workers
    await page.goto('http://127.0.0.1:3001/admin/workers', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('Worker Directory & Governance');
    await expect(page.locator('text=Create Worker Account')).toBeVisible();
    await expect(page.locator('text=EMP-001').first()).toBeVisible();
    await expect(page.locator('text=Meera Patel').first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase5-worker-admin-workers-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase5-worker-admin-workers-desktop.png');
  });

  test('08. Role & Permission Matrix (Desktop 1440x900)', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // Login first
    await page.goto('http://127.0.0.1:3001/login', { waitUntil: 'networkidle' });
    await page.fill('#worker-identifier', 'EMP-001');
    await page.fill('#worker-password', OWNER_PASSWORD);
    await page.click('button[type="submit"]');
    await page.waitForURL('http://127.0.0.1:3001/', { timeout: 15000 });

    // Navigate to /admin/roles
    await page.goto('http://127.0.0.1:3001/admin/roles', { waitUntil: 'networkidle' });
    await expect(page.locator('h1')).toContainText('Roles & Configurable RBAC Matrix');
    await expect(page.locator('text=Create Custom Role')).toBeVisible();
    await expect(page.locator('text=OWNER').first()).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase5-worker-admin-roles-desktop.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase5-worker-admin-roles-desktop.png');
  });

  test('09. Worker Login Page (Mobile 390x844)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const response = await page.goto('http://127.0.0.1:3001/login', { waitUntil: 'networkidle' });
    expect(response?.status()).toBe(200);

    await expect(page.locator('h2')).toContainText('Worker Authentication');
    await expect(page.locator('#worker-identifier')).toBeVisible();
    await expect(page.locator('button[type="submit"]')).toBeVisible();

    const screenshotPath = path.join(SCREENSHOTS_DIR, 'phase5-worker-login-mobile.png');
    await page.screenshot({ path: screenshotPath });
    syncScreenshot('phase5-worker-login-mobile.png');
  });
});
