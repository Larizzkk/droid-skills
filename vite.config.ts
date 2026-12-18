import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// Relative base keeps assets working on project pages:
// https://<user>.github.io/<repository>/
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    restoreMocks: true,
    clearMocks: true,
  },
});
