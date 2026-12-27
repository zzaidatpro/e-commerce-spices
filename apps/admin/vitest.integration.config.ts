import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.test.ts'],
    setupFiles: ['tests/setup-env.ts'],
    testTimeout: 30_000,
    fileParallelism: false,
    
  },
  resolve: { alias: { '@': path.resolve(import.meta.dirname, '.') } },
});