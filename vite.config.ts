import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  // No network code in the bundle: drop Vite's modulepreload polyfill (it contains fetch).
  build: { modulePreload: { polyfill: false } },
  test: { include: ['src/**/*.test.ts'] } });
