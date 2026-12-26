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
    // A reset gives the sample plots new ids, so a list kept from an earlier run must go.
    { command: 'rm -rf .next/cache/fetch-cache && LOCAL_BUILD=1 HOSTING_TOKEN=test HOSTING_PROJECT_ID=test HOSTING_API_URL=http://localhost:3101 JOB_SECRET=test-job WHATSAPP_TOKEN=test WHATSAPP_APP_SECRET=test-app WHATSAPP_VERIFY_TOKEN=test-verify WHATSAPP_API_URL=http://localhost:3102 PUSH_TEST_HOST=localhost:3102 PROVIDER_API_URL=http://localhost:3102 SEND_EMAIL_HOOK_SECRET=v1,whsec_dGVzdC1zZWNyZXQtZm9yLWVtYWlsLWhvb2s= RAZORPAY_KEY_ID=rzp_test_mock RAZORPAY_KEY_SECRET=mock-secret RAZORPAY_WEBHOOK_SECRET=mock-hook RAZORPAY_API_URL=http://localhost:3103 npx next start -p 3100', url: 'http://localhost:3100', reuseExistingServer: false },
    // Stands in for the hosting provider. The real one is a manual check.
    { command: 'node tests/e2e/hosting-mock.mjs', url: 'http://localhost:3101/health', reuseExistingServer: false },
    // Stands in for WhatsApp and the push services.
    { command: 'node tests/e2e/message-mock.mjs', url: 'http://localhost:3102/health', reuseExistingServer: false },
    // Stands in for Razorpay.
    { command: 'node tests/e2e/payment-mock.mjs', url: 'http://localhost:3103/health', reuseExistingServer: false },
  ],
  projects: [
    { name: 'login', testMatch: /login\.setup\.ts/ },
    { name: 'app', testMatch: /\.spec\.ts/, dependencies: ['login'] },
  ],
})
