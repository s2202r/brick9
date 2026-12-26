import { defineConfig } from 'vitest/config'
import { fileURLToPath } from 'node:url'

export default defineConfig({
  resolve: { alias: {
    '@': fileURLToPath(new URL('.', import.meta.url)),
    // The guard throws outside a Next server build; its own empty file is what a server gets.
    'server-only': fileURLToPath(new URL('./node_modules/server-only/empty.js', import.meta.url)),
  } },
  test: { include: ['tests/unit/**/*.test.ts'] },
})
