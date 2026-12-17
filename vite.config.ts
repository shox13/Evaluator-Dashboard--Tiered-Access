import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { defineConfig } from 'vitest/config';

// `npm run build:share` uses mode "share": everything (JS, CSS) is inlined into one
// HTML file that works when opened straight from disk, for sending to people.
// It targets older browsers too (ES2018: Safari 12+, Chrome/Edge/Firefox from 2018 on),
// since the people it is sent to may not have current ones.
export default defineConfig(({ mode }) => ({
  plugins: mode === 'share' ? [react(), viteSingleFile()] : [react()],
  base: mode === 'share' ? './' : '/',
  build: mode === 'share' ? { outDir: 'release', emptyOutDir: true, target: 'es2018' } : {},
  test: {
    environment: 'node',
  },
}));
