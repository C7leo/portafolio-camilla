import { expect } from '@playwright/test';
import { test, openBook, openMobileContact } from './support.js';

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

test('contact privacy, validation, network failures and one confirmed submission', async ({ page }) => {
  const scenarios = ['server-error', 'connection-lost', 'timeout', 'unavailable', 'rejected', 'confirmed'];
  const requests = [];
  let releaseConfirmation;
  const confirmation = new Promise(resolve => { releaseConfirmation = resolve; });

  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'onLine', { get: () => !window.baselineOffline });
    const normalSetTimeout = window.setTimeout.bind(window);
    window.setTimeout = (callback, delay, ...args) => normalSetTimeout(callback,
      window.baselineShortTimeout && delay === 18_000 ? 650 : delay, ...args);
  });
  await page.route('**/api/contact', async route => {
    expect(route.request().method()).toBe('POST');
    const scenario = scenarios[requests.length];
    requests.push(route.request().postDataJSON());
    if (scenario === 'connection-lost') return route.abort('failed');
    if (scenario === 'timeout') {
      await page.locator('#formulario-contacto output[data-state="uncertain"]').waitFor();
      return route.abort().catch(() => {});
    }
    if (scenario === 'unavailable') return route.fulfill({ status: 503, json: { state: 'unavailable' } });
    if (scenario === 'rejected') return route.fulfill({ status: 422, json: { state: 'rejected' } });
    if (scenario === 'confirmed') {
      await confirmation;
      return route.fulfill({ status: 200, json: { state: 'sent' } });
    }
    return route.fulfill({ status: 502, json: { state: 'unconfirmed' } });
  });

  await openBook(page);
  await openMobileContact(page);
  const form = page.locator('#formulario-contacto');
  const privacy = form.locator('#contacto-privacidad');
  const output = form.locator('output');
  const name = form.getByRole('textbox', { name: 'Nombre', exact: true });
  const email = form.getByRole('textbox', { name: 'Correo electrónico' });
  const message = form.getByRole('textbox', { name: 'Mensaje', exact: true });
  const submit = form.getByRole('button', { name: 'Enviar mensaje' });
  await expect(privacy).toHaveText('Tus datos se almacenan en Formspree para responder a tu mensaje. Política de privacidad.');
  await expect(privacy.locator('a')).toHaveAttribute('href', 'https://formspree.io/legal/privacy-policy/');
  await expect(form).toHaveAttribute('aria-describedby', 'contacto-privacidad');
  const note = await privacy.boundingBox();
  expect(note.x).toBeGreaterThanOrEqual(0);
  expect(note.x + note.width).toBeLessThanOrEqual(321);

  await name.fill('Persona de prueba');
  await email.fill('invalido');
  await message.fill('Mensaje simulado');
  await submit.tap();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  expect(requests).toHaveLength(0);
  await email.fill('test@example.com');
  await page.evaluate(() => { window.baselineOffline = true; });
  await submit.tap();
  await expect(output).toContainText('Sin conexión');
  expect(requests).toHaveLength(0);
  await page.evaluate(() => { window.baselineOffline = false; });

  for (let attempt = 1; attempt <= 3; attempt++) {
    if (attempt === 3) await page.evaluate(() => { window.baselineShortTimeout = true; });
    await submit.tap();
    if (attempt === 3) await expect(submit).toHaveAttribute('aria-busy', 'true');
    await expect(output).toHaveAttribute('data-state', 'uncertain');
    await expect(submit).toBeEnabled();
    expect(requests).toHaveLength(attempt);
    await expect(name).toHaveValue('Persona de prueba');
  }
  await page.evaluate(() => { window.baselineShortTimeout = false; });
  await submit.tap();
  await expect(output).toHaveText('El envío no está disponible en este momento.');
  await expect(name).toHaveValue('Persona de prueba');
  await expect(email).toHaveValue('test@example.com');
  await expect(message).toHaveValue('Mensaje simulado');
  expect(requests).toHaveLength(4);

  await submit.tap();
  await expect(output).toHaveText('No se aceptó el mensaje.');
  await expect(name).toHaveValue('Persona de prueba');

  try {
    await form.evaluate(element => { element.requestSubmit(); element.requestSubmit(); });
    await expect(submit).toBeDisabled();
    await expect(submit).toHaveAttribute('aria-busy', 'true');
    await expect.poll(() => requests.length).toBe(6);
  } finally {
    releaseConfirmation();
  }
  await expect(output).toHaveText('¡Mensaje enviado!');
  await expect(name).toHaveValue('');
  await expect(email).toHaveValue('');
  await expect(message).toHaveValue('');
  expect(requests).toHaveLength(6);
  expect(requests.at(-1).email).toBe('test@example.com');
  await page.locator('#idioma').tap();
  await expect(privacy).toHaveText('Your data is stored in Formspree to respond to your message. Privacy policy.');
  await expect(output).toHaveText('Message sent!');
});
