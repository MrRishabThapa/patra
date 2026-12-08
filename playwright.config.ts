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
  webServer: [
    {
      command: 'npm run build && npm run preview',
      url: 'http://localhost:4174',
      // no login, whatever .env.local says
      env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
      reuseExistingServer: false,
      timeout: 180_000,
    },
    {
      // a second build with sync on, pointed at a made-up project that e2e/sync.spec.ts stands in for
      command: 'npx vite build --outDir dist-sync-test && npx vite preview --outDir dist-sync-test --port 4175 --strictPort',
      url: 'http://localhost:4175',
      env: { VITE_SUPABASE_URL: 'https://patra-test.supabase.co', VITE_SUPABASE_ANON_KEY: 'sb_publishable_browser_test_only' },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
