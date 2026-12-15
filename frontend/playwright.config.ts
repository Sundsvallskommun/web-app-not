import { defineConfig, devices } from '@playwright/test';

import { NEXT_SERVER_ENV } from './e2e/test-env';

// Not 3000, so the suite can run next to a `next dev` of your own.
const port = process.env.E2E_PORT ?? '3100';
const baseURL = `http://localhost:${port}${NEXT_SERVER_ENV.NEXT_PUBLIC_BASE_PATH}`;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['html', { open: 'never' }], ['list']] : 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  // Boots Next (TEST=true) before the suite, built into its own folder (NEXT_DIST_DIR) so it does not
  // clash with a `next dev` of your own. CI tests a production build; locally `next dev` starts faster,
  // and an e2e server already running on the port is reused. No backend runs: specs mock it in the
  // browser (e2e/fixtures/backend.ts).
  webServer: {
    command: process.env.CI ? `yarn build:test && yarn start -p ${port}` : `yarn dev -p ${port}`,
    // Poll the public /login path for readiness: the proxy middleware lets it through without a
    // backend session, whereas protected paths would 500 while no backend is running.
    url: `${baseURL}/login`,
    reuseExistingServer: !process.env.CI,
    // CI builds first.
    timeout: process.env.CI ? 300_000 : 120_000,
    env: NEXT_SERVER_ENV,
  },
});
