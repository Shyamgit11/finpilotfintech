import { defineConfig } from '@playwright/test'

const launchOptions = process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 2,
  reporter: 'list',
  use: { launchOptions, timezoneId: 'Asia/Kolkata', locale: 'en-IN', trace: 'retain-on-failure' },
  projects: [
    { name: 'demo', testMatch: 'demo.spec.js', use: { baseURL: 'http://localhost:4180' } },
    { name: 'signed-in', testMatch: 'cloud.spec.js', use: { baseURL: 'http://localhost:4181' } },
  ],
  webServer: [
    { command: 'npm run build && npx vite preview --port 4180 --strictPort', url: 'http://localhost:4180', timeout: 120000, env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' } },
    // Points at a host that does not exist: cloud.spec.js answers its requests.
    { command: 'npx vite --port 4181 --strictPort', url: 'http://localhost:4181', env: { VITE_SUPABASE_URL: 'http://supabase.test', VITE_SUPABASE_ANON_KEY: 'test-publishable-key', VITE_ENABLE_AI_ANALYST: 'true' } },
  ],
})
