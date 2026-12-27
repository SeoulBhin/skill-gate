import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  // The only network code should be src/github.ts: drop Vite's modulepreload polyfill (it contains fetch).
  build: { modulePreload: { polyfill: false } },
  test: { include: ['src/**/*.test.ts'] } });
