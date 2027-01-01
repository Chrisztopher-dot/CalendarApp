import process from 'node:process';
import { defineConfig } from '@playwright/test';

const recordDemo = process.env.LOOM_RECORD_DEMO === '1';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: 'http://127.0.0.1:4173',
    headless: true,
    viewport: { width: 1280, height: 800 },
    video: recordDemo ? { mode: 'on', size: { width: 1280, height: 720 } } : 'off',
  },
  webServer: {
    command: 'npx vite preview --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
