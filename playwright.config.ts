import { defineConfig } from '@playwright/test';

const port = 4173;
const chrome = { channel: 'chrome', baseURL: `http://127.0.0.1:${port}` } as const;

export default defineConfig({
  testDir: 'tests',
  outputDir: 'qa-artifacts/traces',
  fullyParallel: true,
  // Some gates measure time; leave cores free so that the tests do not slow each other down.
  workers: 4,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  reporter: [['line'], ['./tests/reporter.ts']],
  use: { ...chrome, screenshot: 'only-on-failure', actionTimeout: 5_000, navigationTimeout: 10_000 },
  webServer: { command: 'node scripts/serve-static.mjs', url: chrome.baseURL, env: { PORT: String(port) }, reuseExistingServer: false },
  projects: [
    { name: 'unit', testDir: 'tests/unit' },
    { name: 'desktop', testDir: 'tests/e2e', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'laptop', testDir: 'tests/e2e', use: { viewport: { width: 1280, height: 800 } } },
    { name: 'mobile', testDir: 'tests/e2e', use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } },
    { name: 'reduced-motion', testDir: 'tests/e2e', use: { viewport: { width: 1440, height: 900 }, contextOptions: { reducedMotion: 'reduce' } } },
  ],
});
