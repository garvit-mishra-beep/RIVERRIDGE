import { test, expect, Page } from '@playwright/test';
import { randomUUID } from 'crypto';
import * as path from 'path';
import * as fs from 'fs';
import { hashPassword } from '../../apps/api/src/lib/password';
import { prisma } from '../../apps/api/src/lib/prisma';
import { injectWorkerSession } from './helpers/session-helper';

const SCREENSHOTS_DIR = path.join(__dirname, 'screenshots');
const REPORTS_SCREENSHOTS_DIR = path.join(
  __dirname,
  '..',
  '..',
  'docs',
  'phases',
  'reports',
  'phase-09',
  'screenshots'
);
const ARTIFACT_SCREENSHOTS_DIR =
  process.env.ARTIFACT_SCREENSHOTS_DIR || path.join(__dirname, 'screenshots');

test.describe.serial('Phase 09 — Complete Worker Catalogue Administration & Storefront Sync E2E Suite', () => {
  let page: Page;
  const suffix = randomUUID().slice(0, 6).toLowerCase();
  const productCode = `RR-E2E-${suffix.toUpperCase()}`;
  const productName = `Heritage Oxford Atelier Shirt ${suffix.toUpperCase()}`;
  const updatedProductName = `Heritage Oxford Tailor Reserve ${suffix.toUpperCase()}`;
  const productSlug = `heritage-oxford-atelier-shirt-${suffix}`;
  const couponCode = `E2EWIN${suffix.toUpperCase()}`;
  let createdProductId = '';
  let limitedWorkerId = '';
  let limitedRoleId = '';
  let originalMerch: any = null;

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

    originalMerch = await prisma.merchandisingConfig.findUnique({ where: { key: 'HOMEPAGE_PRIMARY' } });

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    await injectWorkerSession(context);
    page = await context.newPage();
    await page.goto('http://127.0.0.1:3001/', { waitUntil: 'networkidle' });
  });

  test.afterAll(async () => {
    await page.close();

    if (originalMerch) {
      await prisma.merchandisingConfig.update({
        where: { key: 'HOMEPAGE_PRIMARY' },
        data: {
          heroEyebrow: originalMerch.heroEyebrow,
          heroTitle: originalMerch.heroTitle,
          heroSubtitle: originalMerch.heroSubtitle,
          heroCtaLabel: originalMerch.heroCtaLabel,
          heroCtaHref: originalMerch.heroCtaHref,
          campaignBannerTitle: originalMerch.campaignBannerTitle,
          campaignBannerSubtitle: originalMerch.campaignBannerSubtitle,
          campaignBannerActive: originalMerch.campaignBannerActive,
        },
      });
    }

    if (createdProductId) {
      await prisma.productMedia.deleteMany({ where: { productId: createdProductId } });
      await prisma.collectionProduct.deleteMany({ where: { productId: createdProductId } });
      await prisma.stockPosition.deleteMany({ where: { variant: { productId: createdProductId } } });
      await prisma.wholesalePricing.deleteMany({ where: { variant: { productId: createdProductId } } });
      await prisma.productVariant.deleteMany({ where: { productId: createdProductId } });
      await prisma.product.deleteMany({ where: { id: createdProductId } });
    }
    await prisma.coupon.deleteMany({ where: { code: couponCode } });

    if (limitedWorkerId) {
      await prisma.session.deleteMany({ where: { workerId: limitedWorkerId } });
      await prisma.workerRole.deleteMany({ where: { workerId: limitedWorkerId } });
      await prisma.worker.deleteMany({ where: { id: limitedWorkerId } });
    }
    if (limitedRoleId) {
      await prisma.rolePermission.deleteMany({ where: { roleId: limitedRoleId } });
      await prisma.role.deleteMany({ where: { id: limitedRoleId } });
    }
  });

  test('01. Catalogue Master Overview & Server Filtered Table', async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('http://127.0.0.1:3001/products', { waitUntil: 'networkidle' });

    await expect(page.locator('text=Catalogue Administration').first()).toBeVisible();
    await expect(page.locator('text=Total Products').first()).toBeVisible();
    await syncScreenshot('p09-01-catalogue-overview-desktop.png', false);

    // Search filter
    const searchInput = page.locator('input[placeholder*="Search product"]');
    await searchInput.fill('Oxford');
    await page.waitForTimeout(450);
    await syncScreenshot('p09-02-catalogue-filtered-search.png', false);
  });

  test('02. Create Product Draft (/products/new) -> Edit Metadata', async () => {
    await page.goto('http://127.0.0.1:3001/products/new', { waitUntil: 'networkidle' });

    await page.fill('input[name="productCode"]', productCode);
    await page.fill('input[name="name"]', productName);
    await page.fill('input[name="slug"]', productSlug);
    await page.fill(
      'input[name="shortDescription"]',
      'Structured atelier cotton weave engineered with mother-of-pearl shanks.'
    );
    await page.fill(
      'textarea[name="description"]',
      'Tailored from two-ply long-staple cotton in our studio workshop with reinforced gussets and fine single-needle seams.'
    );
    await page.fill('input[name="fabricInfo"]', '100% Two-Ply Supima Cotton, 185 GSM');
    await page.fill('input[name="careInstructions"]', 'Machine wash cold gentle cycle, warm steam iron.');
    await syncScreenshot('p09-03-create-product-draft.png', true);

    await Promise.all([
      page.waitForURL((url) => url.pathname.startsWith('/products/') && !url.pathname.endsWith('/new'), {
        timeout: 15000,
      }),
      page.click('button[type="submit"]'),
    ]);
    await page.waitForLoadState('networkidle');
    createdProductId = page.url().split('/').pop() || '';
    expect(createdProductId).toBeTruthy();

    await expect(page.locator('text=Optimistic Lock Version').first()).toBeVisible();
    await syncScreenshot('p09-04-product-detail-edit.png', false);
  });

  test('03. Selective Variant SKU Generation, Retail & Private Wholesale Pricing', async () => {
    await page.click('[data-testid="tab-variants"]');
    await page.waitForTimeout(300);

    // Select first 2 colours and first 2 sizes from canonical attributes -> 4 combinations
    const navLabel = page.locator('label', { hasText: 'NAV' }).first();
    const ecrLabel = page.locator('label', { hasText: 'ECR' }).first();
    await navLabel.locator('input[type="checkbox"]').check();
    await ecrLabel.locator('input[type="checkbox"]').check();
    const sizeCheckboxes = page
      .locator('p:has-text("2. Select Size Attributes")')
      .locator('..')
      .locator('input[type="checkbox"]');
    await sizeCheckboxes.nth(0).check();
    await sizeCheckboxes.nth(1).check();

    await expect(page.locator('text=Selected Combinations: 4').first()).toBeVisible();
    await syncScreenshot('p09-05-variant-sku-generator.png', false);

    await page.click('button:has-text("Generate Selected SKUs")');
    await page.waitForSelector('text=0 / 0 / 0', { timeout: 10000 });

    // Publish all generated variants so the product passes readiness checklist
    const statusSelects = page.locator('select[aria-label^="Status for "]');
    const count = await statusSelects.count();
    expect(count).toBe(4);
    for (let i = 0; i < count; i++) {
      await statusSelects.nth(i).selectOption('PUBLISHED');
      await page.waitForTimeout(250);
    }

    // Update wholesale price on first variant
    const firstWsInput = page.locator('input[aria-label^="Wholesale price for "]').first();
    await firstWsInput.fill('1550');
    await page.locator('button[title="Save Wholesale Price"]').first().click();
    await page.waitForTimeout(300);
    await syncScreenshot('p09-06-retail-wholesale-pricing.png', false);
  });

  test('04. Upload Verified Studio Media Asset & Publish Product', async () => {
    await page.click('[data-testid="tab-media"]');
    await page.waitForTimeout(200);

    const sampleImgPath = path.resolve(__dirname, '../../apps/storefront/public/images/prod-oxford-shirt.jpg');
    await page.setInputFiles('input[type="file"]', sampleImgPath);
    await page.click('button:has-text("Upload & Process Asset")');
    await page.waitForSelector('text=Primary', { timeout: 10000 });
    await syncScreenshot('p09-07-media-gallery-upload.png', false);

    // Readiness Checklist & Publish
    await page.click('[data-testid="tab-lifecycle"]');
    await page.waitForSelector('text=READY TO PUBLISH', { timeout: 10000 });
    await page.click('button:has-text("Publish to Storefront")');
    await page.waitForSelector('span:text-is("PUBLISHED")', { timeout: 10000 });
    await syncScreenshot('p09-08-readiness-checklist-publish.png', true);
  });

  test('05. Verify Live Storefront Sync (New Product + Zero Stock -> Live Price Update)', async () => {
    test.setTimeout(60000);
    await page.goto(`http://127.0.0.1:3000/products/${productSlug}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator(`text=${productName}`).first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=Sold Out in this configuration').first()).toBeVisible({ timeout: 10000 });
    await expect(page.locator('button:has-text("Currently Unavailable")').first()).toBeDisabled();
    await syncScreenshot('p09-09-storefront-live-pdp.png', false);

    // Worker updates name + retail price -> reflects live on Storefront!
    await page.goto(`http://127.0.0.1:3001/products/${createdProductId}`, { waitUntil: 'domcontentloaded' });
    const nameInput = page
      .locator('label:has-text("Product Name")')
      .locator('..')
      .locator('input');
    await nameInput.waitFor({ state: 'visible', timeout: 15000 });
    await nameInput.fill(updatedProductName);
    const saveBtn = page.locator('[data-testid="save-metadata-btn"]');
    await saveBtn.waitFor({ state: 'visible', timeout: 10000 });
    await saveBtn.click();
    await page.waitForSelector('text=saved cleanly', { timeout: 10000 });

    await page.click('[data-testid="tab-variants"]');
    const firstRetailInput = page.locator('input[aria-label^="Retail price for "]').first();
    await firstRetailInput.fill('2699');
    await page.locator('button[title="Save Retail Price"]').first().click();
    await page.waitForTimeout(400);

    await page.goto(`http://127.0.0.1:3000/products/${productSlug}`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator(`text=${updatedProductName}`).first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('text=2,699').first()).toBeVisible({ timeout: 10000 });
    await syncScreenshot('p09-10-product-price-sync-storefront.png', false);
  });

  test('06. Categories, Attributes, Size Guides, Collections & Merchandising Sync', async () => {
    await page.goto('http://127.0.0.1:3001/categories', { waitUntil: 'networkidle' });
    await expect(page.locator('text=Category Taxonomy Tree').first()).toBeVisible();
    await syncScreenshot('p09-11-categories-hierarchy.png', false);

    await page.goto('http://127.0.0.1:3001/attributes', { waitUntil: 'networkidle' });
    await expect(page.locator('text=Canonical Colour Swatches').first()).toBeVisible();
    await syncScreenshot('p09-12-attributes-swatches-sizes.png', false);

    await page.goto('http://127.0.0.1:3001/size-guides', { waitUntil: 'networkidle' });
    await expect(page.locator('text=Garment Size Guides').first()).toBeVisible();
    await syncScreenshot('p09-13-size-guides-matrix.png', false);

    await page.goto('http://127.0.0.1:3001/collections', { waitUntil: 'networkidle' });
    await expect(page.locator('text=Editorial Collections').first()).toBeVisible();
    await syncScreenshot('p09-14-collections-curation.png', false);

    // Merchandising live banner update -> Storefront homepage verification
    await page.goto('http://127.0.0.1:3001/merchandising', { waitUntil: 'networkidle' });
    const bannerInput = page.locator('input[placeholder*="Autumn / Winter Atelier Drop"]');
    await bannerInput.fill(`Atelier Winter Dispatch ${suffix.toUpperCase()}`);
    const bannerCheckbox = page.locator('label', { hasText: 'Show Storefront Campaign Banner' }).locator('input');
    await bannerCheckbox.check();
    await page.click('button:has-text("Publish Merchandising Updates")');
    await page.waitForSelector('text=synchronized live', { timeout: 10000 });

    await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
    await expect(page.locator('[data-testid="storefront-campaign-banner"]')).toContainText(
      `Atelier Winter Dispatch ${suffix.toUpperCase()}`
    );
    await syncScreenshot('p09-15-merchandising-storefront-hero.png', false);
  });

  test('07. Coupons Administration, Bulk Unpublish & Storefront Removal', async () => {
    await page.goto('http://127.0.0.1:3001/coupons', { waitUntil: 'networkidle' });
    await page.click('button:has-text("Create Coupon")');
    await page.fill('input[placeholder="ATELIER15"]', couponCode);
    await page.click('button:has-text("Save Coupon")');
    await page.waitForSelector(`text=${couponCode}`, { timeout: 10000 });
    await syncScreenshot('p09-16-coupons-registry.png', false);

    // Unpublish product from Products Master & verify storefront 404
    await page.goto('http://127.0.0.1:3001/products', { waitUntil: 'networkidle' });
    const searchInput = page.locator('input[placeholder*="Search product"]');
    await searchInput.fill(productCode);
    await page.waitForTimeout(500);

    const rowCheckbox = page.locator('tbody input[type="checkbox"]').first();
    await rowCheckbox.check();
    await page.click('button:has-text("Unpublish")');
    await page.waitForSelector('text=Bulk UNPUBLISH: 1 succeeded', { timeout: 10000 });
    await syncScreenshot('p09-17-bulk-action-unpublish.png', false);

    await page.goto(`http://127.0.0.1:3000/products/${productSlug}`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('text=This Garment Does Not Exist').first()).toBeVisible({ timeout: 10000 });
    const proxyCheck = await page.request.get(
      `http://127.0.0.1:3000/api/proxy/api/v1/public/products/${productSlug}`
    );
    expect(proxyCheck.status()).toBe(404);
  });

  test('08. RBAC Limited Worker Restriction & Mobile Responsive Layout', async ({ browser }) => {
    // Provision temporary limited worker with CATALOG_READ only
    const permRead = await prisma.permission.findUniqueOrThrow({ where: { code: 'CATALOG_READ' } });
    const role = await prisma.role.create({
      data: { name: `E2E_LIMITED_${suffix.toUpperCase()}`, description: 'Read-only catalog viewer' },
    });
    limitedRoleId = role.id;
    await prisma.rolePermission.create({ data: { roleId: role.id, permissionId: permRead.id } });
    const pwdHash = await hashPassword('E2ERead#2026!');
    const worker = await prisma.worker.create({
      data: {
        employeeCode: `EMP-E2E-${suffix.toUpperCase()}`,
        email: `e2ecat-${suffix}@riverridge.internal`,
        fullName: 'Limited Catalog Viewer',
        department: 'Catalog',
        passwordHash: pwdHash,
        status: 'ACTIVE',
      },
    });
    limitedWorkerId = worker.id;
    await prisma.workerRole.create({ data: { workerId: worker.id, roleId: role.id } });

    const limCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const limPage = await limCtx.newPage();

    await limPage.goto('http://127.0.0.1:3001/login', { waitUntil: 'domcontentloaded' });
    await limPage.fill('#worker-identifier', worker.employeeCode);
    await limPage.fill('#worker-password', 'E2ERead#2026!');
    await Promise.all([
      limPage.waitForURL('http://127.0.0.1:3001/', { timeout: 15000 }),
      limPage.click('button[type="submit"]'),
    ]);

    await limPage.goto(`http://127.0.0.1:3001/products/${createdProductId}`, { waitUntil: 'networkidle' });
    await limPage.click('[data-testid="tab-variants"]');
    await expect(limPage.locator('text=Wholesale cost fields restricted by RBAC').first()).toBeVisible();

    const destReport = path.join(REPORTS_SCREENSHOTS_DIR, 'p09-18-rbac-restricted-worker.png');
    await limPage.screenshot({ path: destReport });
    fs.copyFileSync(destReport, path.join(SCREENSHOTS_DIR, 'p09-18-rbac-restricted-worker.png'));
    try {
      if (fs.existsSync(ARTIFACT_SCREENSHOTS_DIR)) {
        fs.copyFileSync(destReport, path.join(ARTIFACT_SCREENSHOTS_DIR, 'p09-18-rbac-restricted-worker.png'));
      }
    } catch {
      // Best effort
    }
    await limCtx.close();

    // Mobile 390x844 responsive check on main owner session
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('http://127.0.0.1:3001/products', { waitUntil: 'networkidle' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    expect(overflow).toBe(false);
    await syncScreenshot('p09-19-catalogue-mobile-responsive.png', false);
  });
});
