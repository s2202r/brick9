import { defineConfig, devices } from '@playwright/test'

/** Runs the production build against local Supabase. LOCAL_BUILD allows cookies over plain http. */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: [['list']],
  use: { actionTimeout: 10_000, ...devices['Pixel 7'], baseURL: 'http://namuna.localhost:3100', trace: 'retain-on-failure', contextOptions: { reducedMotion: 'reduce' } },
  webServer: { command: 'LOCAL_BUILD=1 npx next start -p 3100', url: 'http://localhost:3100', reuseExistingServer: false },
  projects: [
    { name: 'login', testMatch: /login\.setup\.ts/ },
    { name: 'app', testMatch: /\.spec\.ts/, dependencies: ['login'] },
  ],
})
