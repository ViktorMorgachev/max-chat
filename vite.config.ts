import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Относительные пути: сборка работает и в корне домена, и на GitHub Pages.
  base: './',
  plugins: [react()],
  test: { environment: 'jsdom' },
});
