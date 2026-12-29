import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, devices } from '@playwright/test';
import { preview } from 'vite';

const label = process.argv[2] ?? 'local';
if (!/^[a-z0-9-]+$/.test(label)) throw new Error('Use a simple report label');
process.env.FORMSPREE_URL = 'disabled-for-baseline';
const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ ...devices['Pixel 5'], reducedMotion: 'reduce' });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: 150, downloadThroughput: 200 * 1024, uploadThroughput: 84 * 1024,
  });
  await page.addInitScript(() => {
    const entries = {};
    for (const type of ['largest-contentful-paint', 'longtask', 'event', 'layout-shift']) {
      entries[type] = [];
      new PerformanceObserver(list => {
        for (const item of list.getEntries()) {
          entries[type].push({ ...item.toJSON(), ...(item.element && { element: item.element.tagName }) });
        }
      }).observe({ type, buffered: true, ...(type === 'event' && { durationThreshold: 16 }) });
    }
    const gl = {};
    const measure = (name, target, fn, args) => {
      const start = performance.now();
      try { return fn.apply(target, args); }
      finally {
        const entry = gl[name] ??= { calls: 0, totalMs: 0, maxMs: 0 };
        const elapsed = performance.now() - start;
        entry.calls++;
        entry.totalMs += elapsed;
        entry.maxMs = Math.max(entry.maxMs, elapsed);
      }
    };
    for (const name of ['compileShader', 'linkProgram', 'getProgramParameter', 'texImage2D', 'texSubImage2D',
      'generateMipmap', 'drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const native = WebGL2RenderingContext.prototype[name];
      WebGL2RenderingContext.prototype[name] = function (...args) { return measure(name, this, native, args); };
    }
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? measure('getContext', this, context, [type, ...args]) : context.call(this, type, ...args);
    };
    window.startupProfile = { entries, gl };
    new MutationObserver(() => {
      if (document.body?.dataset.escena === 'lista' && !performance.getEntriesByName('scene-ready').length) {
        performance.mark('scene-ready');
      }
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-escena'] });
  });
  await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/`, { waitUntil: 'domcontentloaded' });
  await page.locator('body[data-escena="lista"]').waitFor({ state: 'attached', timeout: 90_000 });
  const startup = await page.evaluate(() => ({
    ...startupProfile,
    resources: performance.getEntriesByType('resource').map(({ name, startTime, responseEnd, transferSize }) => ({
      url: new URL(name).pathname, startTime, responseEnd, transferSize,
    })),
    marks: performance.getEntriesByType('mark').map(entry => entry.toJSON()),
  }));
  const metrics = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(({ name, value }) => [name, value]));
  await page.locator('[data-direccion="1"]').tap();
  await page.locator('.lectura-movil:visible').waitFor({ timeout: 60_000 });
  const interactions = await page.evaluate(() => startupProfile.entries.event);
  await mkdir('test-results/baseline', { recursive: true });
  await writeFile(`test-results/baseline/phase-4-${label}-profile.json`, JSON.stringify({ startup, metrics, interactions }, null, 2));
  console.log(JSON.stringify({
    lcp: startup.entries['largest-contentful-paint'].at(-1), marks: startup.marks,
    longestTask: Math.max(...startup.entries.longtask.map(task => task.duration), 0),
    gl: startup.gl, jsHeapUsed: metrics.JSHeapUsedSize, interactionMs: Math.max(...interactions.map(event => event.duration), 0),
  }, null, 2));
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
