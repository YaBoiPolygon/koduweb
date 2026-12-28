import { defineConfig } from 'vite';
// Relative addresses, so the site works under any path (GitHub Pages serves it from /koduweb/).
export default defineConfig({ base: './', build: { target: 'es2022', modulePreload: { polyfill: false }, rollupOptions: { input: ['index.html', 'et/index.html', 'ru/index.html'] } }, server: { watch: { ignored: ['**/_*/**', '**/.filament/**', '**/.pymeshlab/**', '**/art/**'] } } });
