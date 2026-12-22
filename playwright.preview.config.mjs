import { defineConfig } from '@playwright/test'

const baseURL = 'http://localhost:3181'

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/vue-default-entry.pw.js',
  workers: 1,
  use: { baseURL },
  webServer: {
    command: 'npm run build && node e2e/server.mjs --preview',
    url: baseURL,
    timeout: 120_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
