import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  workers: 1,
  timeout: 90_000,
  use: { baseURL: 'http://localhost:5183', ...devices['Pixel 7'], channel: process.env.E2E_CHANNEL ?? 'msedge', trace: 'retain-on-failure' },
  webServer: [
    { command: 'npx tsx e2e/server.ts', url: 'http://localhost:4100/api/health', timeout: 600_000, reuseExistingServer: false },
    { command: 'npm run dev:web', url: 'http://localhost:5183', env: { API_PORT: '4100', WEB_PORT: '5183' }, reuseExistingServer: false },
  ],
});
