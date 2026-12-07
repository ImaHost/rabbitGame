import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 4000,
    // proto.html = landscape side-view + cut-out rig prototype (see NOTES-proto.md)
    rolldownOptions: { input: { main: resolve(__dirname, 'index.html'), proto: resolve(__dirname, 'proto.html') } },
  },
  test: { include: ['tests/**/*.test.ts'] },
} as any);
