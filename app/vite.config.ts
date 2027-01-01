import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Lets phones install the game. */
const installable: Plugin = {
  name: 'installable',
  transformIndexHtml: { handler: (_html, { path }) => (path === '/index.html' ? [
    { tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' },
    { tag: 'link', attrs: { rel: 'icon', href: './icon.svg' }, injectTo: 'head' },
    { tag: 'meta', attrs: { name: 'theme-color', content: '#1d3a9e' }, injectTo: 'head' },
  ] : []) },
};

// Two pages: the game, and the owner's admin page. stats/ is the admin page's first address and still works.
export default defineConfig({
  base: './', publicDir: 'static', plugins: [react(), installable],
  build: { target: 'es2022', emptyOutDir: true, modulePreload: false, rollupOptions: { input: ['index.html', 'admin/index.html', 'stats/index.html'] } },
});
