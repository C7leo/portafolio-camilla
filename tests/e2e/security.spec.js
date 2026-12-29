import { expect } from '@playwright/test';
import { test } from './support.js';

test('public documents enforce the production policy and keep the API response private', async ({ page, request }) => {
  const response = await page.goto('/libro.html');
  const headers = response.headers();
  expect(headers['content-security-policy']).toContain("script-src 'self'");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['content-security-policy']).toContain("form-action 'self'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['x-frame-options']).toBe('DENY');
  expect(headers['permissions-policy']).toContain('camera=()');
  expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');

  const contact = await request.get('/api/contact');
  expect(contact.status()).toBe(405);
  expect(contact.headers()['cache-control']).toBe('no-store');
  expect(await contact.json()).toEqual({ state: 'rejected' });
});
