import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:5214';

export default defineConfig({
  testDir: './tests/e2e',
  outputDir: 'test-results/e2e',
  snapshotPathTemplate: '{testDir}/snapshots/{projectName}/{arg}{ext}',
  timeout: 120_000,
  expect: { timeout: 15_000, toHaveScreenshot: { maxDiffPixelRatio: 0.01 } },
  updateSnapshots: 'none',
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'test-results/baseline/browser-tests.json' }]],
  use: {
    baseURL,
    locale: 'es-PE',
    reducedMotion: 'reduce',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
      },
    },
    { name: 'webkit', testIgnore: '**/visual.spec.js', use: { ...devices['Desktop Safari'] } },
  ],
  webServer: { command: 'node tests/baseline/local-site.js', url: baseURL, timeout: 60_000 },
});
