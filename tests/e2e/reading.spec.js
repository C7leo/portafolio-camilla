import { expect } from '@playwright/test';
import { test, openBook, openMobileContact, mobilePageLabel } from './support.js';

async function disableWebGL(page) {
  await page.addInitScript(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...options) {
      return type.startsWith('webgl') ? null : native.call(this, type, ...options);
    };
  });
}

test('opens the HTML fallback even when the browser suspends initial animation frames', async ({ page }) => {
  await disableWebGL(page);
  await page.addInitScript(() => {
    window.requestAnimationFrame = () => 1;
  });
  await page.goto('/');
  await expect(page.locator('#reading-status')).toContainText('no está disponible');
  await expect(page.getByRole('heading', { name: 'Camilla Espinoza' })).toBeFocused();
});

function contrast(foreground, background) {
  const luminance = color => color.match(/\d+/g).slice(0, 3)
    .map(value => Number(value) / 255)
    .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
    .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + .05) / (values[1] + .05);
}

test('keyboard opens the semantic book, moves focus and returns to the same desktop spread', async ({ page }) => {
  await openBook(page);
  await page.keyboard.press('Tab');
  const readingButton = page.getByRole('button', { name: 'Leer el cuaderno en HTML' });
  await expect(readingButton).toBeFocused();
  await expect(readingButton).toBeInViewport();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Página anterior' })).toBeEnabled();
  await page.keyboard.press('Enter');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Camilla Espinoza' })).toBeFocused();
  await expect(page.locator('.escena-libro')).toBeHidden();
  const tree = await main.ariaSnapshot();
  for (const section of ['Introducción', 'Sobre mí', 'Servicios', 'Proyectos académicos', 'Experiencia', 'Contacto']) {
    expect(tree).toContain(`heading "${section}" [level=2]`);
  }
  await main.getByRole('link', { name: 'Experiencia', exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(main.getByRole('heading', { name: 'Experiencia', exact: true })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await main.getByRole('button', { name: 'Volver al cuaderno 3D' }).click();
  await expect(readingButton).toBeFocused();
  await expect(page.getByRole('button', { name: 'Página anterior' })).toBeEnabled();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('button', { name: 'Página anterior' })).toBeDisabled();
});

for (const viewport of [{ width: 320, height: 568 }, { width: 768, height: 1024 }]) {
  test(`WebGL unavailable at ${viewport.width}px keeps both languages, contrast and contact available`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await disableWebGL(page);
    await page.goto('/');
    await expect(page.locator('#reading-status')).toContainText('no está disponible');
    const main = page.getByRole('main');
    await expect(main.getByRole('heading', { name: 'Camilla Espinoza' })).toBeFocused();
    await expect(main.getByRole('link', { name: 'Descargar CV' })).toBeVisible();
    const theme = main.getByLabel('Iluminación');
    for (const mode of ['dia', 'tarde', 'noche']) {
      await theme.selectOption(mode);
      const colors = await main.evaluate(element => [
        getComputedStyle(element).color,
        getComputedStyle(element.querySelector('[data-reading-language]:not([hidden]) a')).color,
        getComputedStyle(element).backgroundColor,
      ]);
      expect(contrast(colors[0], colors[2])).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors[1], colors[2])).toBeGreaterThanOrEqual(4.5);
    }
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    await main.getByRole('button', { name: 'English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(main.getByLabel('Lighting')).toHaveValue('noche');
    await main.getByRole('link', { name: 'Contact', exact: true }).click();
    await expect(main.getByRole('heading', { name: 'Contact', exact: true })).toBeFocused();
    const form = main.getByRole('form', { name: 'Get in touch' });
    await form.getByRole('button', { name: 'Send message' }).click();
    await expect(form.getByRole('textbox', { name: 'Name', exact: true })).toBeFocused();
    await expect(form.getByRole('textbox', { name: 'Name', exact: true })).toHaveAccessibleDescription('Fill in all three fields.');
    await expect(main.getByRole('button', { name: 'Return to the 3D book' })).toHaveCount(0);
  });
}

test('without JavaScript the notebook and contact links are readable from the built alias', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  try {
    await page.goto('/libro.html');
    await expect(page.getByRole('main').getByRole('heading', { name: 'Camilla Espinoza' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'SmartCampus' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Descargar CV' })).toBeVisible();
    await expect(page.getByRole('form')).toHaveCount(0);
  } finally {
    await page.close();
  }
});

test('an unavailable image leaves the 3D book and semantic content usable', async ({ page }) => {
  const failed = [];
  await page.route('**/assets/book/cover/stickers/**', route => {
    failed.push(route.request().url());
    return route.abort('failed');
  });
  await openBook(page);
  expect(failed.length).toBeGreaterThan(0);
  await page.locator('#ambiente').click();
  await page.getByRole('group', { name: 'Modos de iluminación' })
    .getByRole('button', { name: 'Leer el cuaderno en HTML' }).click();
  await expect(page.getByRole('heading', { name: 'Camilla Espinoza' })).toBeFocused();
});

test.describe('phone context recovery', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

  test('a real WebGL context loss preserves the active page and an in-flight form', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'The injected software WebGL context extension is verified in Chromium.');
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    let count = 0;
    let confirm;
    const pending = new Promise(resolve => { confirm = resolve; });
    await page.route('**/api/contact', async route => {
      count++;
      await pending;
      await route.fulfill({ json: { state: 'sent' } });
    });
    await openBook(page);
    await openMobileContact(page);
    const form = page.locator('#formulario-contacto');
    await form.locator('[name="name"]').fill('Prueba local');
    await form.locator('[name="email"]').fill('test@example.com');
    await form.locator('[name="message"]').fill('Mensaje de prueba');
    await form.getByRole('button').click();
    await expect(form.getByRole('button')).toBeDisabled();
    const canvas = page.locator('.escena-libro');
    try {
      await canvas.evaluate(element => {
        window.testContext = element.getContext('webgl2').getExtension('WEBGL_lose_context');
        window.testContext.loseContext();
      });
      const main = page.getByRole('main');
      await expect(main.getByRole('heading', { name: 'Contacto', exact: true })).toBeFocused();
      await expect(page.getByRole('navigation')).toHaveCount(1);
      await expect(form.locator('[name="message"]')).toHaveValue('Mensaje de prueba');
      await expect(form.getByRole('button')).toBeDisabled();
      await form.evaluate(element => element.requestSubmit());
      await expect.poll(() => count).toBe(1);
      await main.getByRole('button', { name: 'English' }).click();
      await main.getByLabel('Lighting').selectOption('noche');
      await page.evaluate(() => window.testContext.restoreContext());
      await expect(main.getByRole('button', { name: 'Return to the 3D book' })).toBeVisible();
      await main.getByRole('button', { name: 'Return to the 3D book' }).click();
      await expect(canvas).toBeVisible();
      await expect(mobilePageLabel(page)).toHaveText('Contact · 2/2');
      await expect(page.locator('body')).toHaveAttribute('data-luz', 'noche');
      await expect(form.getByRole('button')).toBeDisabled();
    } finally {
      confirm();
    }
    await expect(form.locator('output')).toHaveText('Message sent!');
    expect(count).toBe(1);
    expect(errors).toEqual([]);
  });
});
