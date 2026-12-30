import { defineConfig } from 'vite';

export default defineConfig({
  define: {
    __WECHAT__: 'true',
  },
  build: {
    outDir: 'dist/wechat',
    emptyOutDir: true,
    target: 'es2020',
    lib: {
      entry: 'src/main.ts',
      name: 'VoicePetGame',
      formats: ['iife'],
      fileName: () => 'game.bundle.js',
    },
  },
});
