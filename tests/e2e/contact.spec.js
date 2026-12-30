import { expect } from '@playwright/test';
import { test, openBook, nextPage, previousPage, mobilePageLabel } from './support.js';

async function checkEmail(page) {
  const email = page.locator('.enlace-contacto[href^="mailto:"]');
  await expect(email).toHaveAccessibleName('Escríbeme');
  await expect(email).toHaveAttribute('href', 'mailto:cleo.espivas@gmail.com');
  await expect(email).toBeInViewport({ ratio: 1 });
  await expect(page.locator('form, textarea')).toHaveCount(0);
  await email.click({ trial: true });
  await email.focus();
  await expect(email).toBeFocused();
  await page.locator('#idioma').click();
  await expect(email).toHaveAccessibleName('Email me');
  await expect(email).toBeInViewport({ ratio: 1 });
}

test('desktop spread keeps all three original links and one email link', async ({ page }) => {
  await openBook(page);
  for (let step = 0; step < 6; step++) await page.keyboard.press('ArrowRight');
  const links = page.locator('.enlace-contacto:visible');
  await expect(links).toHaveCount(4);
  await expect(links.nth(0)).toHaveAttribute('download', 'CV_Camilla_Espinoza.pdf');
  await expect(links.nth(1)).toHaveAttribute('href', /^https:\/\/www.linkedin.com\/in\//);
  await expect(links.nth(2)).toHaveAttribute('href', 'https://github.com/C7leo');
  await checkEmail(page);
  await expect(links.nth(0)).toHaveAccessibleName('Download CV');
  await previousPage(page).click();
  await expect(links).toHaveCount(0);
});

test.describe('small phone', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

  test('each face exposes only its own links, also after switching languages', async ({ page }) => {
    await openBook(page);
    await page.getByRole('button', { name: 'Contacto', exact: true }).tap();
    const links = page.locator('.enlace-contacto:visible');
    await expect(links).toHaveCount(3);
    await expect(links.first()).toHaveAccessibleName('Descargar CV');
    await nextPage(page).tap();
    await expect(mobilePageLabel(page)).toHaveText('Contacto · 2/2');
    await expect(links).toHaveCount(1);
    await checkEmail(page);
    await previousPage(page).tap();
    await expect(mobilePageLabel(page)).toHaveText('Contact · 1/2');
    await expect(links).toHaveCount(3);
    await expect(links.first()).toHaveAccessibleName('Download CV');
  });
});
