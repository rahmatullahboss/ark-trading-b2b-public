import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './test/e2e',
  testMatch: ['seo-browser.spec.ts', 'seo-form.spec.ts'],
  reporter: 'list',
  workers: 2,
  timeout: 45000,
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 5'] } },
  ],
});
