import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['lib-admin/**/*.test.ts', 'components/**/*.test.ts'],
    exclude: ['tests/integration/**'],
  },
});