import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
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
  plugins: [react(), icsProxyPlugin()],
  server: {
    port: 3000,
    host: '127.0.0.1',
  },
});
