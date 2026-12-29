import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const run = promisify(execFile);
const directory = resolve('test-results/baseline');
const lighthouse = fileURLToPath(new URL('../cli/index.js', import.meta.resolve('lighthouse')));
const production = process.argv.includes('--production');
const environment = production ? 'production-synthetic' : 'local';
const productionUrl = 'https://portafolio-camilla.vercel.app/';
process.env.FORMSPREE_URL = 'disabled-for-baseline';
await mkdir(directory, { recursive: true });
const server = production ? undefined : await preview({
  preview: { host: '127.0.0.1', port: 5215, strictPort: true }, logLevel: 'error',
});
const url = production ? productionUrl : `http://127.0.0.1:${server.httpServer.address().port}/`;

try {
  const results = [];
  for (const profile of ['mobile', 'desktop']) {
    const output = resolve(directory, `${environment}-${profile}.json`);
    const args = [lighthouse, url, '--only-categories=performance,accessibility', '--output=json', `--output-path=${output}`,
      '--chrome-flags=--headless=new --use-angle=swiftshader --enable-unsafe-swiftshader', '--quiet'];
    if (profile === 'desktop') args.push('--preset=desktop');
    await run(process.execPath, args, {
      timeout: 120_000,
      env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH || chromium.executablePath() },
    });
    const report = JSON.parse(await readFile(output, 'utf8'));
    const { audits } = report;
    const measurements = ['largest-contentful-paint', 'cumulative-layout-shift', 'total-blocking-time'];
    if (report.runtimeError || measurements.some(key => !Number.isFinite(audits[key]?.numericValue))) {
      throw new Error(`Lighthouse could not measure the ${environment} ${profile} navigation.`);
    }
    results.push({
      profile, lighthouse: report.lighthouseVersion,
      lcpMs: Math.round(audits['largest-contentful-paint'].numericValue),
      cls: Number(audits['cumulative-layout-shift'].numericValue.toFixed(4)),
      tbtMs: Math.round(audits['total-blocking-time'].numericValue),
      transferredBytes: audits['total-byte-weight']?.numericValue,
      performance: Math.round(report.categories.performance.score * 100),
      accessibility: Math.round(report.categories.accessibility.score * 100),
      accessibilityFindings: report.categories.accessibility.auditRefs.map(ref => ref.id).filter(id => audits[id].score === 0),
    });
  }
  await writeFile(resolve(directory, `${environment}-performance.json`),
    JSON.stringify({ environment, observation: 'Synthetic lab navigation; no field INP', url, results }, null, 2));
  console.table(results);
} finally {
  if (server) await new Promise(resolve => server.httpServer.close(resolve));
}
