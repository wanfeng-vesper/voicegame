import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  define: {
    __WECHAT__: 'false',
  },
  build: {
    outDir: 'dist/web',
    emptyOutDir: true,
    target: 'es2020',
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
