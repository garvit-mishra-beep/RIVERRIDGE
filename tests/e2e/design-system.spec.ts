import { test, expect } from '@playwright/test';

test.describe('Design System — Storefront Component Gallery (E2E)', () => {
  test('loads successfully with luxury editorial styling and 0px sharp corners', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    const response = await page.goto('http://localhost:3000/design-system');
    expect(response?.status()).toBe(200);

    // Verify Title and Subtitle
    await expect(page.locator('h1').first()).toContainText('Storefront UI Foundation');
    await expect(page.locator('text=95% LUXURY EDITORIAL / 5% RESTRAINED QUIRKY').first()).toBeVisible();

    // Verify Zero Gradients Invariant
    const gradientElements = await page.evaluate(() => {
      const allElements = document.querySelectorAll('*');
      const violators: string[] = [];
      allElements.forEach((el) => {
        const style = window.getComputedStyle(el);
        const bgImg = style.backgroundImage;
        if (
          bgImg &&
          bgImg !== 'none' &&
          (bgImg.includes('gradient') || bgImg.includes('linear-gradient') || bgImg.includes('radial-gradient'))
        ) {
          violators.push(`${el.tagName}.${el.className}: ${bgImg}`);
        }
      });
      return violators;
    });
    expect(gradientElements).toHaveLength(0);

    // Verify Zero Glassmorphism Invariant (no backdrop blur)
    const blurElements = await page.evaluate(() => {
      const allElements = document.querySelectorAll('*');
      const violators: string[] = [];
      allElements.forEach((el) => {
        const style = window.getComputedStyle(el);
        const backdrop = style.backdropFilter || (style as unknown as Record<string, string>)['-webkit-backdrop-filter'];
        if (backdrop && backdrop !== 'none' && backdrop.includes('blur')) {
          violators.push(`${el.tagName}.${el.className}: ${backdrop}`);
        }
      });
      return violators;
    });
    expect(blurElements).toHaveLength(0);

    // Verify Color Swatches in Foundations Tab
    await expect(page.locator('text=Ink Black').first()).toBeVisible();
    await expect(page.locator('text=Deep Burgundy').first()).toBeVisible();
    await expect(page.locator('text=Warm Ivory').first()).toBeVisible();
    await expect(page.locator('text=Warm Stone').first()).toBeVisible();
    await expect(page.locator('text=Raw Silk').first()).toBeVisible();

    // Switch to Commerce Tab and verify products
    await page.locator('button:has-text("Commerce & Products")').click();
    await expect(page.locator('text=Featured Silhouettes').first()).toBeVisible();
    await expect(page.locator('text=Classic Oxford Button-Down Shirt').first()).toBeVisible();
    await expect(page.locator('text=₹3,990').first()).toBeVisible();

    // Verify 0px Sharp Corner Border Radius on Storefront Buttons
    const buttonRadii = await page.evaluate(() => {
      const buttons = document.querySelectorAll('button');
      const radii: string[] = [];
      buttons.forEach((btn) => {
        if (!btn.className.includes('rounded-full')) {
          radii.push(window.getComputedStyle(btn).borderRadius);
        }
      });
      return radii;
    });
    const nonSharpButtons = buttonRadii.filter((r) => r !== '0px' && r !== '0');
    expect(nonSharpButtons).toHaveLength(0);

    // Verify zero console errors
    expect(consoleErrors).toHaveLength(0);

    // Capture visual screenshot
    await page.screenshot({ path: 'tests/e2e/screenshots/storefront-design-system-desktop.png', fullPage: true });
  });

  test('renders cleanly on mobile viewport without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('http://localhost:3000/design-system');

    await expect(page.locator('h1').first()).toContainText('Storefront UI Foundation');

    // Verify no horizontal overflow on mobile
    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);

    // Capture mobile screenshot
    await page.screenshot({ path: 'tests/e2e/screenshots/storefront-design-system-mobile.png', fullPage: false });
  });

  test('supports interactive UI primitives (Tabs, Accordion, Cart Drawer, Modal)', async ({ page }) => {
    await page.goto('http://localhost:3000/design-system');

    // Switch to Overlays & Feedback Tab
    await page.locator('button:has-text("Overlays & Feedback")').click();

    // Test Accordion toggle
    const accordionTrigger = page.locator('button:has-text("Material Composition & Fabric Origin")');
    await expect(accordionTrigger).toBeVisible();
    await accordionTrigger.click();
    await expect(page.locator('text=100% Giza 87 Egyptian Long-Staple Cotton')).toBeVisible();

    // Test Sample Modal Dialog
    const modalBtn = page.locator('button:has-text("Open Sample Modal")').first();
    await modalBtn.click();
    await expect(page.locator('text=Collar & Cuff Sizing Architecture')).toBeVisible();
    await page.locator('button:has-text("Close")').click();

    // Test Cart Drawer Sheet & Stepper
    const cartBtn = page.locator('button:has-text("View Cart Drawer")').first();
    await cartBtn.click();
    await expect(page.locator('text=YOUR SHOPPING BAG')).toBeVisible();
    const stepperPlus = page.locator('button[aria-label="Increase quantity"]').first();
    await expect(stepperPlus).toBeVisible();
    await stepperPlus.click();
    await expect(page.locator('text=2').first()).toBeVisible();
  });
});

test.describe('Design System — Worker Portal Component Gallery (E2E)', () => {
  test('loads successfully with dense enterprise styling on loopback port 3001', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    const response = await page.goto('http://127.0.0.1:3001/design-system');
    expect(response?.status()).toBe(200);

    // Verify Header and Facility
    await expect(page.locator('text=Good afternoon, Meera')).toBeVisible();
    await expect(page.locator('text=Central Bangalore Manufacturing & Fulfillment Hub')).toBeVisible();

    // Verify Dark Slate Sidebar (Visible on desktop viewports >= 768px)
    const viewport = page.viewportSize();
    if (viewport && viewport.width >= 768) {
      await expect(page.locator('button:has-text("Shopfloor MES")')).toBeVisible();
    }

    // Verify 4-Column KPI Cards
    await expect(page.locator('text=Total Revenue (Nov 2026)')).toBeVisible();
    await expect(page.locator('text=Available Finished Stock')).toBeVisible();

    // Verify Dense Enterprise Table with Tabular Figures
    await expect(page.locator('text=RECENT COMMERCIAL DISPATCHES & ORDERS')).toBeVisible();
    await expect(page.locator('text=ORD-002000')).toBeVisible();
    await expect(page.locator('text=WSO-000250')).toBeVisible();

    // Verify Zero Gradients Invariant
    const gradientElements = await page.evaluate(() => {
      const allElements = document.querySelectorAll('*');
      const violators: string[] = [];
      allElements.forEach((el) => {
        const style = window.getComputedStyle(el);
        const bgImg = style.backgroundImage;
        if (
          bgImg &&
          bgImg !== 'none' &&
          (bgImg.includes('gradient') || bgImg.includes('linear-gradient') || bgImg.includes('radial-gradient'))
        ) {
          violators.push(`${el.tagName}.${el.className}: ${bgImg}`);
        }
      });
      return violators;
    });
    expect(gradientElements).toHaveLength(0);

    // Verify Manufacturing & Production Batch Card
    await expect(page.locator('text=BATCH B-1042')).toBeVisible();
    await expect(page.locator('text=SEWING (Line 3)')).toBeVisible();

    // Verify zero console errors
    expect(consoleErrors).toHaveLength(0);

    // Capture visual screenshot
    await page.screenshot({ path: 'tests/e2e/screenshots/worker-design-system-desktop.png', fullPage: true });
  });

  test('renders cleanly on mobile viewport without horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('http://127.0.0.1:3001/design-system');

    await expect(page.locator('text=Good afternoon, Meera')).toBeVisible();

    // Verify no horizontal overflow
    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);

    // Capture mobile screenshot
    await page.screenshot({ path: 'tests/e2e/screenshots/worker-design-system-mobile.png', fullPage: false });
  });
});
