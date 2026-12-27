import { defineConfig } from '@playwright/test';

/**
 * The whole journey on a running test site, never on a real one.
 * WEB_URL=https://... SANDBOX_CODE=... playwright test -c playwright.live.config.ts
 */
export default defineConfig({
  testDir: 'e2e-live', outputDir: 'test-results-live', workers: 1, timeout: 420_000, expect: { timeout: 45_000 }, forbidOnly: true, reporter: [['list']],
  use: { ...(process.env['PW_CHANNEL'] ? { channel: process.env['PW_CHANNEL'] } : {}), actionTimeout: 30_000, navigationTimeout: 60_000, baseURL: process.env['WEB_URL'], timezoneId: 'Africa/Kigali', geolocation: { latitude: -1.9366, longitude: 30.1301 }, permissions: ['geolocation'] },
});
