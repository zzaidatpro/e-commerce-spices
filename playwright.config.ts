import { defineConfig, devices } from '@playwright/test';
import { config as charger } from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';

for (const envFile of ['apps/admin/.env.test', '.env.test']) {
  const fullPath = path.resolve(__dirname, envFile);
  if (fs.existsSync(fullPath)) {
    charger({ path: fullPath, override: true });
    break;
  }
}

const env = process.env;
const WEB_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: env.SUPABASE_URL!,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY!,
  NEXT_PUBLIC_AUTH_COOKIE_NAME: 'sb-web-auth',
  NEXT_PUBLIC_WEB_URL: 'http://localhost:3000',
};

const ADMIN_ENV = {
  NEXT_PUBLIC_SUPABASE_URL: env.SUPABASE_URL!,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: env.SUPABASE_ANON_KEY!,
  SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY!,
  NEXT_PUBLIC_AUTH_COOKIE_NAME: 'sb-admin-auth',
  NEXT_PUBLIC_WEB_URL: 'http://localhost:3000',
};

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/global-setup.ts',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  retries: env.CI ? 1 : 0,
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },

  projects: [
    {
      name: 'e2e-admin',
      testDir: './e2e/admin',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:3001' },
    },
    {
      name: 'e2e-web',
      testDir: './e2e/web',
      use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:3000' },
    },
  ],

  webServer: [
    {
      command: 'pnpm --filter web dev',
      url: 'http://localhost:3000',
      reuseExistingServer: false,
      timeout: 180_000,
      stdout: 'pipe',
      stderr: 'pipe',
      env: WEB_ENV,
    },
    {
      command: 'pnpm --filter admin dev',
      url: 'http://localhost:3001',
      reuseExistingServer: false,
      timeout: 120_000,
      env : ADMIN_ENV,
    },
  ],
});