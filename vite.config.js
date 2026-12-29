import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { handleIcsProxyRequest } from './server/icsProxy.mjs';

function icsProxyPlugin() {
  return {
    name: 'ics-proxy',
    configureServer(server) {
      server.middlewares.use('/api/ics-proxy', handleIcsProxyRequest);
    },
  };
}

export default defineConfig({
  plugins: [tailwindcss(), react(), icsProxyPlugin()],
  build: {
    // Keep self-hosted font files external so strict CSP `font-src 'self'` never blocks inlined data: URIs
    assetsInlineLimit: 0,
  },
  server: {
    port: 3000,
    host: '127.0.0.1',
  },
});
