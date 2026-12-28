import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.ts'],
    fileParallelism: false,
    pool: 'forks',
    poolOptions: {
      forks: {
        singleFork: true,
      },
    },
  },
  resolve: {
    alias: {
      '@riverridge/design-system': path.resolve(__dirname, 'packages/design-system/src/index.ts'),
      '@riverridge/shared-types': path.resolve(__dirname, 'packages/shared-types/src/index.ts'),
      '@riverridge/validation': path.resolve(__dirname, 'packages/validation/src/index.ts'),
      '@riverridge/utilities': path.resolve(__dirname, 'packages/utilities/src/index.ts'),
      '@riverridge/configuration': path.resolve(__dirname, 'packages/configuration/src/index.ts'),
    },
  },
});
