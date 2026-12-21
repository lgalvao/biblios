import { defineConfig } from '@playwright/test'

const baseURL = 'http://localhost:3180'

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.pw.js',
  workers: 1,
  use: { baseURL },
  webServer: {
    command: 'node e2e/server.mjs',
    url: baseURL,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
