import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist', assetsInlineLimit: 0, chunkSizeWarningLimit: 4000,
    // proto.html = landscape side-view + cut-out rig prototype (see NOTES-proto.md)
    // core.html = 핵심 재미 실험 (주사위 → 족보 → 토끼 발동, see NOTES-core.md)
    rolldownOptions: { input: { main: resolve(__dirname, 'index.html'), proto: resolve(__dirname, 'proto.html'), core: resolve(__dirname, 'core.html') } },
  },
  test: { include: ['tests/**/*.test.ts'] },
} as any);
