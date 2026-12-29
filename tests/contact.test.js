import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createContactHandler } from '../api/contact.js';
import { submitMessage } from '../src/features/contact/application/submitMessage.js';
import { validateContact } from '../src/features/contact/domain/contact.js';
import { formspreeEndpoint, sendToFormspree } from '../src/features/contact/infrastructure/server/formspree.js';

const site = 'https://portfolio.test';
const endpoint = 'https://formspree.io/f/testfixture';
const fields = { name: ' Persona de prueba ', email: 'test@example.com', message: 'Mensaje de prueba' };
const post = (data = fields, headers = {}) => new Request(`${site}/api/contact`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...headers },
  body: JSON.stringify(data),
});

test('validation accepts blank padding and rejects invalid addresses and oversized fields', () => {
  assert.equal(validateContact(fields).values.name, 'Persona de prueba');
  assert.equal(validateContact({ ...fields, email: 'visitor@' }).field, 'email');
  assert.equal(validateContact({ ...fields, message: '😀'.repeat(1501) }).reason, 'too-long');
  assert.equal(validateContact({ ...fields, name: 'Name\r\nSubject' }).reason, 'invalid');
});

test('provider endpoint must be canonical HTTPS with no user info, query or path suffix', () => {
  assert.equal(formspreeEndpoint(` ${endpoint} `), endpoint);
  for (const url of [undefined, 'http://formspree.io/f/testfixture', `${endpoint}?token=secret`,
    `${endpoint}/`, 'https://formspree.io@elsewhere.test/f/testfixture']) {
    assert.equal(formspreeEndpoint(url), undefined);
  }
});

for (const { label, makeResponse, state } of [
  { label: 'next-only confirmation', makeResponse: () => Response.json({ next: '/thanks' }), state: 'confirmed' },
  { label: 'explicit confirmation', makeResponse: () => Response.json({ ok: true }), state: 'confirmed' },
  { label: 'error JSON takes precedence', makeResponse: () => Response.json({ next: '/thanks', errors: [{ message: 'private' }] }), state: 'rejected' },
  { label: 'unrecognized JSON', makeResponse: () => Response.json({}), state: 'unconfirmed' },
  { label: 'malformed JSON', makeResponse: () => new Response('{'), state: 'unconfirmed' },
  { label: 'redirect', makeResponse: () => Response.redirect('https://example.com', 307), state: 'unconfirmed' },
  { label: 'provider rejection', makeResponse: () => new Response(null, { status: 422 }), state: 'rejected' },
  { label: 'provider rate limit', makeResponse: () => new Response(null, { status: 429 }), state: 'rate-limited' },
  { label: 'provider timeout', makeResponse: () => new Response(null, { status: 408 }), state: 'timed-out' },
  { label: 'provider server error', makeResponse: () => Response.json({ ok: true }, { status: 503 }), state: 'unconfirmed' },
]) {
  test(`provider: ${label} makes one POST without redirects or retries`, async () => {
    let calls = 0;
    const fetcher = async (url, options) => {
      calls++;
      assert.equal(url, endpoint);
      assert.equal(options.method, 'POST');
      assert.equal(options.redirect, 'manual');
      assert.equal(options.headers.Referer, `${site}/`);
      assert.deepEqual(Object.fromEntries(options.body), fields);
      return makeResponse();
    };
    assert.equal(await sendToFormspree(endpoint, fields, site, { fetcher }), state);
    assert.equal(calls, 1);
  });
}

test('provider: connection loss or abort keeps delivery unconfirmed and never retries', async () => {
  let calls = 0;
  const keepAlive = setTimeout(() => {}, 1_000);
  try {
    const result = await sendToFormspree(endpoint, fields, undefined, {
      timeout: 10,
      fetcher: async (_url, { signal }) => {
        calls++;
        return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
      },
    });
    assert.equal(result, 'timed-out');
  } finally {
    clearTimeout(keepAlive);
  }
  assert.equal(calls, 1);
  assert.equal(await submitMessage(fields, async () => { throw new TypeError('Network error'); }), 'unconfirmed');
});

test('API rejects cross-origin, bot, bad JSON and oversized streamed data before forwarding', async () => {
  const handle = createContactHandler({ endpoint, deliver: () => assert.fail('Invalid request reached the provider') });
  const address = '192.0.2.1';
  assert.equal((await handle(new Request(`${site}/api/contact`), address)).status, 405);
  assert.equal((await handle(post(fields, { Origin: 'https://other.test' }), address)).status, 403);
  assert.equal((await handle(post({ ...fields, _gotcha: 'bot' }), address)).status, 422);
  assert.equal((await handle(post({ ...fields, hidden: 'unexpected' }), address)).status, 422);
  assert.equal((await handle(post(fields, { 'Content-Type': 'text/plain' }), address)).status, 415);
  const badJson = new Request(`${site}/api/contact`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  });
  assert.equal((await handle(badJson, address)).status, 400);
  const chunked = new Request(`${site}/api/contact`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, duplex: 'half',
    body: new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(16385)); controller.close(); } }),
  });
  assert.equal((await handle(chunked, address)).status, 413);
});

test('a retired Formspree endpoint is a service failure, not a rejection of a valid message', async () => {
  let calls = 0;
  const handle = createContactHandler({
    endpoint,
    deliver: (url, data, origin) => sendToFormspree(url, data, origin, {
      fetcher: async (destination, options) => {
        calls++;
        assert.equal(destination, endpoint);
        assert.equal(options.method, 'POST');
        assert.equal(options.headers.Referer, `${site}/`);
        assert.deepEqual(Object.fromEntries(options.body), { ...fields, name: fields.name.trim() });
        return Response.json({
          detail: 'No form exists with the configured ID.',
          errors: [{ code: 'FORM_NOT_FOUND', message: 'Form not found' }],
        }, { status: 404 });
      },
    }),
  });

  const response = await handle(post({ ...fields, _gotcha: '' }, {
    Origin: site,
    Referer: `${site}/libro.html`,
    'Sec-Fetch-Site': 'same-origin',
  }), '192.0.2.1');

  assert.equal(response.status, 503);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await response.json(), { state: 'unavailable' });
  assert.equal(calls, 1);
});

test('API confirms one forwarding per accepted request, separates outcomes and rate-limits by client', async () => {
  let now = 0;
  let forwarded = 0;
  let outcome = 'confirmed';
  const address = '192.0.2.1';
  const handle = createContactHandler({
    endpoint, now: () => now,
    deliver: async (url, data, origin) => {
      forwarded++;
      assert.equal(url, endpoint);
      assert.deepEqual(data, { ...fields, name: fields.name.trim() });
      assert.equal(origin, site);
      return outcome;
    },
  });
  const send = (ip = address) => handle(post({ ...fields, _gotcha: '' }, { Referer: `${site}/portfolio` }), ip);
  const confirmed = await send();
  assert.equal(confirmed.status, 200);
  assert.equal(confirmed.headers.get('Cache-Control'), 'no-store');
  assert.deepEqual(await confirmed.json(), { state: 'sent' });
  assert.equal(forwarded, 1);
  outcome = 'rejected';
  const rejected = await send();
  assert.equal(rejected.status, 422);
  assert.deepEqual(await rejected.json(), { state: 'rejected' });
  outcome = 'unconfirmed';
  const uncertain = await send();
  assert.equal(uncertain.status, 502);
  assert.deepEqual(await uncertain.json(), { state: 'unconfirmed' });
  outcome = 'timed-out';
  const timedOut = await send();
  assert.equal(timedOut.status, 504);
  assert.deepEqual(await timedOut.json(), { state: 'unconfirmed' });
  await send();
  const limited = await send();
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('Retry-After'), '600');
  assert.equal(forwarded, 5);
  assert.notEqual((await send('192.0.2.2')).status, 429);
  now += 600_000;
  assert.notEqual((await send()).status, 429);
  assert.equal((await createContactHandler({})(post(), address)).status, 503);
});
