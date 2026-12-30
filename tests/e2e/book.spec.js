import { expect } from '@playwright/test';
import { test, openBook, nextPage, previousPage, mobilePageLabel, selectTheme } from './support.js';

test('desktop book opens with the keyboard, shows links, changes language and light, and closes', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await openBook(page);
  await expect(previousPage(page)).toBeDisabled();
  await nextPage(page).focus();
  await page.keyboard.press('Enter');
  await expect(previousPage(page)).toBeEnabled();
  for (let turn = 0; turn < 3; turn++) await nextPage(page).click();
  const projectLinks = page.locator('.enlace-proyecto:visible');
  await expect(projectLinks.first()).toBeVisible();
  await page.locator('#idioma').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await selectTheme(page, 'noche');
  await expect(projectLinks.first()).toBeVisible();
  await expect(projectLinks.first()).toHaveAttribute('aria-label', /^View /);
  await selectTheme(page, 'tarde');
  await selectTheme(page, 'dia');
  for (let turn = 0; turn < 4; turn++) await previousPage(page).click();
  await expect(previousPage(page)).toBeDisabled();
  await expect(projectLinks).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe('tablet with a coarse pointer', () => {
  test.use({ viewport: { width: 768, height: 1024 }, hasTouch: true, deviceScaleFactor: 1 });

  test('keeps notebook navigation and controls available', async ({ page }) => {
    await openBook(page);
    await expect(page.locator('.pestanas-moviles')).toBeHidden();
    await nextPage(page).tap();
    await expect(previousPage(page)).toBeEnabled();
    await selectTheme(page, 'noche');
    await previousPage(page).tap();
    await expect(previousPage(page)).toBeDisabled();
  });
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

  test('swipes, anchors the pinch, pans, and leaves controls independent of zoom', async ({ page, browserName }) => {
    await openBook(page);
    const paper = page.locator('.lectura-movil');
    const canvas = page.locator('canvas.escena-libro');
    const controls = page.locator('#idioma, #ambiente, nav button:visible');
    const controlBoxes = () => controls.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    const cdp = browserName === 'chromium' && await page.context().newCDPSession(page);
    async function touch(type, points, ended = []) {
      if (cdp) {
        await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      } else {
        // WebKit has no CDP touch injection. Exercise the application's touch listeners.
        await canvas.evaluate((target, { type, points, ended }) => {
          const asTouch = ({ id, x, y }) => ({ identifier: id, clientX: x, clientY: y, target });
          const event = new Event(type.toLowerCase(), { bubbles: true, cancelable: true });
          Object.defineProperties(event, {
            touches: { value: points.map(asTouch) },
            changedTouches: { value: (ended.length ? ended : points).map(asTouch) },
          });
          target.dispatchEvent(event);
        }, { type, points, ended });
      }
    }
    const point = (id, x, y) => ({ id, x, y });
    async function swipe() {
      const start = point(1, 295, 395);
      const end = point(1, 100, 402);
      await touch('touchStart', [start]);
      await touch('touchMove', [end]);
      await touch('touchEnd', [], [end]);
    }
    await swipe();
    await expect(mobilePageLabel(page)).toHaveText('Introducción · 1/2');
    await expect(paper).toBeVisible();
    const base = await paper.boundingBox();
    const fixedControls = await controlBoxes();
    await touch('touchStart', [point(1, 145, 422), point(2, 245, 422)]);
    await touch('touchMove', [point(1, 95, 422), point(2, 295, 422)]);
    await expect.poll(async () => (await paper.boundingBox()).width / base.width).toBeCloseTo(2, 1);
    const zoom = await paper.boundingBox();
    expect(zoom.x + zoom.width / 2).toBeCloseTo(base.x + base.width / 2, 0);
    const fingers = [point(1, 125, 447), point(2, 325, 447)];
    await touch('touchMove', fingers);
    await expect.poll(async () => (await paper.boundingBox()).x - zoom.x).toBeCloseTo(30, 0);
    expect((await paper.boundingBox()).y - zoom.y).toBeCloseTo(25, 0);
    await touch('touchEnd', [fingers[0]], [fingers[1]]);
    const remainingFinger = point(1, 275, 447);
    await touch('touchMove', [remainingFinger]);
    await touch('touchEnd', [], [remainingFinger]);
    await expect(mobilePageLabel(page)).toHaveText('Introducción · 1/2');
    expect(await controlBoxes()).toEqual(fixedControls);
    expect(await page.evaluate(() => visualViewport.scale)).toBe(1);
    await touch('touchStart', [point(1, 45, 422), point(2, 345, 422)]);
    const zoomOut = [point(1, 190, 422), point(2, 200, 422)];
    await touch('touchMove', zoomOut);
    await touch('touchEnd', [], zoomOut);
    await expect.poll(async () => (await paper.boundingBox()).width / base.width).toBeCloseTo(0.8, 1);
    await swipe();
    await expect(mobilePageLabel(page)).toHaveText('Introducción · 2/2');
    await expect(paper).toHaveAttribute('data-lado', '1');
    await expect.poll(async () => (await paper.boundingBox()).width / base.width).toBeCloseTo(1, 1);
    await swipe();
    await expect(mobilePageLabel(page)).toHaveText('Sobre mí · 1/2');
    await page.locator('#idioma').tap();
    await expect(mobilePageLabel(page)).toHaveText('About · 1/2');
    await selectTheme(page, 'noche');
    await page.getByRole('button', { name: 'Projects', exact: true }).tap();
    await expect(mobilePageLabel(page)).toHaveText('Projects · 1/2');
    await expect(page.locator('.enlace-proyecto:visible').first()).toBeVisible();
  });

  test('the five section bookmarks load their content', async ({ page, browserName }) => {
    test.slow();
    const loaded = new Set();
    const errors = [];
    page.on('response', response => {
      if (response.ok()) loaded.add(new URL(response.url()).pathname);
    });
    page.on('pageerror', error => errors.push(error.message));
    // Cover normal motion in WebKit. Chromium's software renderer keeps the
    // reduced-motion profile to avoid saturating the shared Windows runner.
    if (browserName === 'webkit') await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openBook(page);

    for (const name of ['Sobre mí', 'Servicios', 'Proyectos', 'Experiencia', 'Contacto']) {
      const bookmark = page.getByRole('button', { name, exact: true });
      await bookmark.tap();
      await expect(bookmark).toHaveAttribute('aria-current', 'page', { timeout: 45_000 });
      await expect(mobilePageLabel(page)).toHaveText(`${name} · 1/2`);
    }
    await nextPage(page).tap();
    await expect(page.locator('.enlace-contacto[href^="mailto:"]')).toBeVisible({ timeout: 60_000 });
    expect(loaded.has('/assets/portfolio/experience/timeline.svg')).toBe(true);
    expect([...loaded].some(path => path.startsWith('/assets/portfolio/experience/pins/'))).toBe(true);
    expect(errors).toEqual([]);
  });
});
