import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';

// use the system Chromium when there is one, so nothing extra has to be downloaded
const system = process.env.CHROMIUM_PATH ?? '/usr/bin/chromium';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Pixel 7'],
    baseURL: 'http://localhost:4174',
    serviceWorkers: 'allow',
    launchOptions: existsSync(system) ? { executablePath: system } : {},
  },
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4174',
    reuseExistingServer: false,
    timeout: 180_000,
  },
});
