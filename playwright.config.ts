import { defineConfig, devices } from '@playwright/test'

/** Runs the production build against local Supabase. LOCAL_BUILD allows cookies over plain http. */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: [['list']],
  use: { actionTimeout: 10_000, ...devices['Pixel 7'], baseURL: 'http://namuna.localhost:3100', trace: 'retain-on-failure', contextOptions: { reducedMotion: 'reduce' } },
  webServer: [
    { command: 'LOCAL_BUILD=1 HOSTING_TOKEN=test HOSTING_PROJECT_ID=test HOSTING_API_URL=http://localhost:3101 npx next start -p 3100', url: 'http://localhost:3100', reuseExistingServer: false },
    // Stands in for the hosting provider. The real one is a manual check.
    { command: 'node tests/e2e/hosting-mock.mjs', url: 'http://localhost:3101/health', reuseExistingServer: false },
  ],
  projects: [
    { name: 'login', testMatch: /login\.setup\.ts/ },
    { name: 'app', testMatch: /\.spec\.ts/, dependencies: ['login'] },
  ],
})
