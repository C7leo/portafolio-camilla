import { expect } from '@playwright/test';
import { test, openBook, nextPage, mobilePageLabel, openMobileContact, selectTheme } from './support.js';

// Renderers and system fonts differ between operating systems. CI uses the same OS family.
test.skip(process.platform !== 'win32', 'The reference PNGs use Chromium with SwiftShader on Windows.');

async function capture(page, name) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].filter(img => !img.loading || img.loading === 'eager')
      .map(img => img.decode().catch(() => {})));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await expect(page).toHaveScreenshot(`${name}.png`, { animations: 'disabled', timeout: 30_000 });
}

test.describe('desktop visual baseline', () => {
  test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

  test('cover, open spread and night lighting', async ({ page }) => {
    await openBook(page);
    await capture(page, 'desktop-cover-day');
    for (let turn = 0; turn < 4; turn++) await nextPage(page).click();
    await expect(page.locator('.enlace-proyecto:visible').first()).toBeVisible();
    await page.mouse.move(640, 10);
    await capture(page, 'desktop-projects-day');
    await selectTheme(page, 'noche');
    await page.mouse.move(640, 10);
    await capture(page, 'desktop-projects-night');
  });
});

test.describe('mobile visual baseline', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

  test('cover, first face and contact closing page', async ({ page }) => {
    await openBook(page);
    await capture(page, 'mobile-cover-day');
    await nextPage(page).tap();
    await expect(mobilePageLabel(page)).toHaveText('Introducción · 1/2');
    await expect(page.locator('.lectura-movil')).toBeVisible();
    await capture(page, 'mobile-introduction-day');
    await openMobileContact(page);
    await selectTheme(page, 'noche');
    await capture(page, 'mobile-contact-night');
  });
});
