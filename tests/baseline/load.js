import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { Readable } from 'node:stream';
import { setTimeout as delay } from 'node:timers/promises';
import { createContactHandler } from '../../api/contact.js';

const attemptsPerUser = 5;
const providerLatencyMs = 40;

async function measure(users) {
  const received = new Set();
  let forwarded = 0;
  let active = 0;
  let peak = 0;
  const handle = createContactHandler({
    endpoint: 'https://formspree.io/f/testfixture',
    deliver: async (_endpoint, fields) => {
      forwarded++;
      received.add(fields.message);
      peak = Math.max(peak, ++active);
      await delay(providerLatencyMs);
      active--;
      return 'confirmed';
    },
  });
  const server = createServer(async (incoming, outgoing) => {
    try {
      const address = incoming.headers['x-baseline-client'];
      if (incoming.method !== 'POST' || incoming.url !== '/api/contact' || !/^\d{1,2}$/.test(address ?? '')) {
        outgoing.writeHead(400).end();
        return;
      }
      const request = new Request(`http://${incoming.headers.host}/api/contact`, {
        method: incoming.method,
        headers: incoming.headers,
        body: Readable.toWeb(incoming),
        duplex: 'half',
      });
      const response = await handle(request, `192.0.2.${address}`);
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(await response.text());
    } catch {
      outgoing.writeHead(500).end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const destination = `http://127.0.0.1:${server.address().port}/api/contact`;
  const start = performance.now();
  const cpuStart = process.cpuUsage();
  const rssStart = process.memoryUsage.rss();
  let peakRss = rssStart;
  const sample = setInterval(() => { peakRss = Math.max(peakRss, process.memoryUsage.rss()); }, 20);
  sample.unref();
  try {
    const requests = (await Promise.all(Array.from({ length: users }, async (_, index) => {
      const results = [];
      for (let attempt = 0; attempt < attemptsPerUser; attempt++) {
        const sentAt = performance.now();
        const response = await fetch(destination, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Baseline-Client': String(index + 1) },
          body: JSON.stringify({ name: 'Prueba local', email: 'test@example.test', message: `user-${index}-attempt-${attempt}` }),
          signal: AbortSignal.timeout(5_000),
        });
        const body = await response.json().catch(() => null);
        results.push({ ms: performance.now() - sentAt, ok: response.status === 200 && body?.state === 'sent' });
      }
      return results;
    }))).flat();
    const durationSeconds = (performance.now() - start) / 1000;
    const elapsed = requests.map(result => result.ms).sort((a, b) => a - b);
    const errors = requests.filter(result => !result.ok).length;
    const fullClientSequences = Array.from({ length: users }, (_, user) =>
      Array.from({ length: attemptsPerUser }, (_, attempt) => received.has(`user-${user}-attempt-${attempt}`)).every(Boolean),
    ).filter(Boolean).length;
    const cpu = process.cpuUsage(cpuStart);
    return {
      users, requests: requests.length, errors, errorPercent: Number((100 * errors / requests.length).toFixed(2)),
      providerCalls: forwarded, distinctProviderMessages: received.size, peakProviderInFlight: peak,
      fullClientSequences, cpuMs: Number(((cpu.user + cpu.system) / 1000).toFixed(1)),
      peakRssMiB: Number((Math.max(peakRss, process.memoryUsage.rss()) / (1024 * 1024)).toFixed(1)),
      p95Ms: Number(elapsed[Math.ceil(elapsed.length * 0.95) - 1].toFixed(1)),
      throughput: Number((requests.length / durationSeconds).toFixed(1)),
    };
  } finally {
    clearInterval(sample);
    await new Promise(resolve => server.close(resolve));
  }
}

const scenarios = [];
for (const users of [10, 25, 50]) scenarios.push(await measure(users));
await mkdir('test-results/baseline', { recursive: true });
await writeFile('test-results/baseline/load.json', JSON.stringify({ environment: 'local / loopback',
  node: process.version, provider: 'in-process fixture; no outbound requests', providerLatencyMs, attemptsPerUser, scenarios }, null, 2));
console.table(scenarios);
for (const result of scenarios) {
  assert.equal(result.errors, 0, `${result.users} users returned unexpected states`);
  assert.equal(result.providerCalls, result.requests);
  assert.equal(result.distinctProviderMessages, result.requests);
  assert.equal(result.fullClientSequences, result.users);
}
