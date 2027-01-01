import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { visualizer } from 'rollup-plugin-visualizer';
import { handleIcsProxyRequest } from './server/icsProxy.mjs';

function icsProxyPlugin() {
  return {
    name: 'ics-proxy',
    configureServer(server) {
      server.middlewares.use('/api/ics-proxy', handleIcsProxyRequest);
    },
  };
}

// Strict default connect-src permits only same-origin plus Gemini & OpenAI HTTPS endpoints.
// Local BYOK models (Ollama :11434, LM Studio :1234) are intentionally NOT allowed in default
// production CSP to avoid localhost port-probing from public origins; self-hosters who need them
// can append: http://127.0.0.1:11434 http://localhost:11434 http://127.0.0.1:1234 http://localhost:1234
const PROD_CSP_CONTENT =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self' https://generativelanguage.googleapis.com https://api.openai.com; manifest-src 'self'; worker-src 'self'; form-action 'self'; object-src 'none'; base-uri 'self';";

function prodCspMetaPlugin() {
  return {
    name: 'prod-csp-meta',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta name="referrer" content="no-referrer" />',
        `<meta name="referrer" content="no-referrer" />\n    <meta http-equiv="Content-Security-Policy" content="${PROD_CSP_CONTENT}" />`
      );
    },
  };
}

export default defineConfig(({ mode }) => {
  const isAnalyze = mode === 'analyze';
  const plugins = [
    tailwindcss(),
    react(),
    icsProxyPlugin(),
    prodCspMetaPlugin(),
    ...(isAnalyze
      ? [
          visualizer({
            filename: 'dist/stats.html',
            title: 'Loom Bundle Analysis',
            template: 'treemap',
            gzipSize: true,
            brotliSize: true,
            open: false,
          }),
        ]
      : []),
  ];

  return {
    plugins,
    worker: {
      format: 'es',
    },
    build: {
      // Keep self-hosted font files external so strict CSP `font-src 'self'` never blocks inlined data: URIs
      assetsInlineLimit: 0,
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'vendor-react',
                test: /[\\/]node_modules[\\/](react|react-dom)[\\/]/,
              },
              {
                name: 'vendor-dates',
                test: /[\\/]node_modules[\\/]date-fns[\\/]/,
              },
            ],
          },
        },
      },
    },
    server: {
      port: 3000,
      host: '127.0.0.1',
    },
  };
});
