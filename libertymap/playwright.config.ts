import { defineConfig, devices } from '@playwright/test'

// E2E runs against the production build served under /libertymap/, like GitHub Pages. Run `npm run build` first.
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  retries: 0,
  use: { baseURL: 'http://localhost:4174/libertymap/' },
  webServer: { command: 'node scripts/serve-subpath.mjs', env: { PORT: '4174' }, url: 'http://localhost:4174/libertymap/', reuseExistingServer: false },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 900 } } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
})
