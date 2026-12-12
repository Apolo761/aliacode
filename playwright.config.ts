import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: process.env.BASE_URL || 'http://127.0.0.1:4321', trace: 'retain-on-failure' },
  webServer: process.env.BASE_URL ? undefined : { command: 'npm run preview', url: 'http://127.0.0.1:4321', reuseExistingServer: false },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: {width:1440,height:1000} } },
    { name: 'mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium' } },
    ...(process.env.CROSS_BROWSER === 'true' ? [
      { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 900 } } },
      { name: 'webkit', use: { ...devices['iPhone 13'] } },
    ] : []),
  ],
});
