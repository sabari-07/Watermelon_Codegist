// Local screenshot preview: same app, with @forge/bridge replaced by fixtures.
// Build with: npx vite build --config vite.preview.config.ts --mode preview
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'url';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@forge/bridge': fileURLToPath(new URL('./preview/mock-bridge.ts', import.meta.url)) },
  },
  build: { outDir: 'preview-dist', sourcemap: false },
  base: './',
});
