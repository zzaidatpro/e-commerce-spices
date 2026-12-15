import { defineConfig, devices } from '@playwright/test';
import { config as charger } from 'dotenv';
import path from 'node:path';

charger({ path: path.resolve(__dirname, 'apps/admin/.env.test'), override: true });
const env = process.env;

export default defineConfig({
  testDir: '.',
  globalSetup: './e2e/global-setup.ts',
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  retries: env.CI ? 1 : 0,

  projects: [
    // --- Projets E2E (centralisés dans ./e2e) ---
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

    // --- Projets Intégration (restent dans apps/*) ---
    {
      name: 'integration-admin',
      testDir: './apps/admin/tests/integration',
    },
    {
      name: 'integration-web',
      testDir: './apps/web/tests/integration',
    },
  ],

  // Démarrage des serveurs Next.js uniquement si nécessaire
  webServer: [
    // ... gardez votre configuration webServer actuelle
  ],
});
