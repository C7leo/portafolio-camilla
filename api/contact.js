import { isIP } from 'node:net';
import { contactFields, validateContact } from '../src/features/contact/domain/contact.js';
import { formspreeEndpoint, sendToFormspree } from '../src/features/contact/infrastructure/server/formspree.js';

export const config = { maxDuration: 20, useWebApi: true };

const maxBodyBytes = 16_384;
const windowMs = 10 * 60_000;
const requestsPerWindow = 5;
const maxTrackedClients = 4096;
const allowedFields = new Set([...Object.keys(contactFields), '_gotcha']);

function reply(status, state, headers = {}) {
  return Response.json({ state }, {
    status,
    headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

function createRateLimiter(now) {
  const clients = new Map();
  return address => {
    const time = now();
    for (const [key, entry] of clients) {
      if (entry.until > time) break;
      clients.delete(key);
    }
    const entry = clients.get(address);
    if (entry) {
      if (entry.count >= requestsPerWindow) return Math.ceil((entry.until - time) / 1000);
      entry.count++;
    } else {
      if (clients.size >= maxTrackedClients) return Math.ceil(windowMs / 1000);
      clients.set(address, { count: 1, until: time + windowMs });
    }
    return 0;
  };
}

async function readContact(request) {
  if (!request.body) return { status: 400 };
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => {});
  }, 4000);
  let text = '';
  let bytes = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (timedOut) return { status: 408 };
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBodyBytes) {
        void reader.cancel().catch(() => {});
        return { status: 413 };
      }
      text += decoder.decode(value, { stream: true });
    }
    return { data: JSON.parse(text + decoder.decode()) };
  } catch {
    return { status: timedOut ? 408 : 400 };
  } finally {
    clearTimeout(timeout);
    reader.releaseLock();
  }
}

export function createContactHandler({ endpoint, deliver = sendToFormspree, now = Date.now }) {
  const url = formspreeEndpoint(endpoint);
  const rateLimit = createRateLimiter(now);

  return async (request, address) => {
    if (request.method !== 'POST') return reply(405, 'rejected', { Allow: 'POST' });
    const origin = new URL(request.url).origin;
    const sender = request.headers.get('origin');
    if ((sender && sender !== origin) || request.headers.get('sec-fetch-site') === 'cross-site') {
      return reply(403, 'rejected');
    }
    const retryAfter = rateLimit(isIP(address ?? '') ? address : 'unknown');
    if (retryAfter) return reply(429, 'rate-limited', { 'Retry-After': String(retryAfter) });
    if (!url) return reply(503, 'unavailable');
    if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return reply(415, 'invalid');
    }
    if (Number(request.headers.get('content-length')) > maxBodyBytes) return reply(413, 'invalid');

    const { data, status } = await readContact(request);
    if (status) return reply(status, status === 408 ? 'rejected' : 'invalid');
    if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).some(key => !allowedFields.has(key))) {
      return reply(422, 'invalid');
    }
    if (data._gotcha !== undefined && data._gotcha !== '') return reply(422, 'invalid');
    const { values } = validateContact(data);
    if (!values) return reply(422, 'invalid');

    const referer = request.headers.get('referer');
    const source = referer && URL.canParse(referer) && new URL(referer).origin === origin ? origin : undefined;
    let result;
    try {
      result = await deliver(url, values, source);
    } catch {
      return reply(502, 'unconfirmed');
    }
    if (result === 'confirmed') return reply(200, 'sent');
    if (result === 'unavailable') return reply(503, 'unavailable');
    if (result === 'rate-limited') return reply(429, 'rate-limited', { 'Retry-After': '60' });
    if (result === 'rejected') return reply(422, 'rejected');
    if (result === 'timed-out') return reply(504, 'unconfirmed');
    return reply(502, 'unconfirmed');
  };
}

const handle = createContactHandler({ endpoint: process.env.FORMSPREE_URL });
export default {
  fetch(request) {
    const address = process.env.VERCEL === '1' ? request.headers.get('x-vercel-forwarded-for') : undefined;
    return handle(request, address);
  },
};
