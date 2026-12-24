import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    setupFiles: ['./tests/setup.ts'],
    testTimeout: 20_000,
    env: {
      JWT_SECRET: 'test-secret-that-is-at-least-32-characters',
      IMAGE_DIR: 'storage/test-images',
      PUBLISH_MAX_ATTEMPTS: '3',
    },
  },
});
