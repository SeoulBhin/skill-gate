import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  // The only network code should be src/github.ts: drop Vite's modulepreload polyfill (it contains fetch).
  // Fonts stay as files: the CSP does not allow data: fonts.
  build: { modulePreload: { polyfill: false }, assetsInlineLimit: 0 },
  test: { include: ['src/**/*.test.ts'] } });
