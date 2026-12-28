import { defineConfig, devices } from '@playwright/test'

/** The tests read Hinglish. What a new visitor gets, English, is checked in language.spec.ts. */
export const hinglish = { cookies: ['localhost', 'namuna.localhost', 'namuna.preview.localhost', 'naya-udaharan.localhost', 'nobody.localhost', 'udaharan.localhost'].map((domain) => ({ name: 'lang', value: 'hi-Latn', domain, path: '/', expires: -1, httpOnly: false, secure: false, sameSite: 'Lax' as const })),
  // The offer to install the app would lie over what a test presses. install.spec.ts looks at it.
  origins: ['localhost', 'namuna.localhost', 'udaharan.localhost'].map((host) => ({ origin: `http://${host}:3100`, localStorage: [{ name: 'install-later', value: '9999999999999' }] })) }

/** Runs the production build against local Supabase. LOCAL_BUILD allows cookies over plain http. */
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 30_000,
  reporter: [['list']],
  use: { actionTimeout: 8000, storageState: hinglish, actionTimeout: 10_000, ...devices['Pixel 7'], baseURL: 'http://namuna.localhost:3100', trace: 'retain-on-failure', contextOptions: { reducedMotion: 'reduce' } },
  webServer: [
    // A reset gives the sample plots new ids, so a list kept from an earlier run must go.
    { command: 'rm -rf .next/cache/fetch-cache && LOCAL_BUILD=1 HOSTING_TOKEN=test HOSTING_PROJECT_ID=test HOSTING_API_URL=http://localhost:3101 JOB_SECRET=test-job WHATSAPP_TOKEN=test WHATSAPP_APP_SECRET=test-app WHATSAPP_VERIFY_TOKEN=test-verify WHATSAPP_API_URL=http://localhost:3102 PUSH_TEST_HOST=localhost:3102 PROVIDER_API_URL=http://localhost:3102 RAZORPAY_KEY_ID=rzp_test_mock RAZORPAY_KEY_SECRET=mock-secret RAZORPAY_WEBHOOK_SECRET=mock-hook RAZORPAY_API_URL=http://localhost:3103 npx next start -p 3100', url: 'http://localhost:3100', reuseExistingServer: false },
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
