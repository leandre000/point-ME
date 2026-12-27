import { defineConfig } from '@playwright/test';

/** Needs the API on :4000 and the web app on :3000, both built. CI starts them: see .github/workflows/ci.yml. */
export default defineConfig({
  testDir: 'e2e', outputDir: 'test-results', workers: 1, timeout: 60_000, globalTimeout: 900_000, expect: { timeout: 15_000 }, forbidOnly: true,
  reporter: [['list']],
  use: { ...(process.env['PW_CHANNEL'] ? { channel: process.env['PW_CHANNEL'] } : {}), actionTimeout: 10_000, navigationTimeout: 20_000, baseURL: process.env['WEB_URL'] ?? 'http://localhost:3000', locale: 'en-GB', timezoneId: 'Africa/Kigali', geolocation: { latitude: -1.9366, longitude: 30.1301 }, launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] }, permissions: ['geolocation', 'microphone'], trace: 'retain-on-failure' },
});
