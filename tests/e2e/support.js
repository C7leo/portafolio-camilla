import { expect, test as base } from '@playwright/test';

export const test = base.extend({
  context: async ({ context, baseURL }, use) => {
    // Keep browser runs on the fixture server, including when a link changes unexpectedly.
    const origin = new URL(baseURL).origin;
    await context.route('**/*', route => {
      const { origin: requestOrigin, protocol } = new URL(route.request().url());
      return requestOrigin === origin || protocol === 'data:' || protocol === 'blob:'
        ? route.fallback() : route.abort('blockedbyclient');
    });
    await use(context);
  },
});

export async function openBook(page) {
  await page.goto('/');
  await expect(page.locator('body')).toHaveAttribute('data-escena', 'lista', { timeout: 60_000 });
  await expect(page.locator('canvas.escena-libro')).toBeVisible();
}

export const nextPage = page => page.locator('[data-direccion="1"]');
export const previousPage = page => page.locator('[data-direccion="-1"]');
export const mobilePageLabel = page => page.locator('.pagina-movil-estado span');

export async function selectTheme(page, mode) {
  await page.locator('#ambiente').click();
  await page.locator(`[data-modo="${mode}"]`).click();
  await expect(page.locator('body')).toHaveAttribute('data-luz', mode);
}

export async function openMobileContact(page) {
  await page.getByRole('button', { name: 'Contacto', exact: true }).tap();
  await expect(mobilePageLabel(page)).toHaveText('Contacto · 1/2');
  await nextPage(page).tap();
  await expect(mobilePageLabel(page)).toHaveText('Contacto · 2/2');
  await expect(page.locator('.enlace-contacto[href^="mailto:"]')).toBeVisible();
}
