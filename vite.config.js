import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const MAX_ICS_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 10000;

function isBlockedHost(hostname) {
  const raw = (hostname || '').toLowerCase().trim();
  const h = raw.startsWith('[') && raw.endsWith(']') ? raw.slice(1, -1) : raw;
  if (!h) return true;

  // Strip IPv4-mapped IPv6 prefix (e.g. ::ffff:127.0.0.1)
  const ipv4Candidate = h.startsWith('::ffff:') ? h.slice(7) : h;

  if (
    h === 'localhost' ||
    h === '::1' ||
    h === '::' ||
    h === '0.0.0.0' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    h.endsWith('.localhost') ||
    h.startsWith('fe80:') ||
    h.startsWith('fc') ||
    h.startsWith('fd')
  ) {
    return true;
  }

  // Block private, loopback, link-local, and CGNAT IPv4 ranges
  if (
    /^127\./.test(ipv4Candidate) ||
    /^0\./.test(ipv4Candidate) ||
    /^10\./.test(ipv4Candidate) ||
    /^192\.168\./.test(ipv4Candidate) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(ipv4Candidate) ||
    /^169\.254\./.test(ipv4Candidate) ||
    /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(ipv4Candidate)
  ) {
    return true;
  }

  return false;
}

function validateTargetUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  if (isBlockedHost(parsed.hostname)) return null;
  return parsed;
}

async function fetchWithSafeRedirects(initialUrl) {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const validated = validateTargetUrl(currentUrl);
    if (!validated) {
      throw Object.assign(new Error('URL host or protocol not allowed'), { statusCode: 400 });
    }

    const upstream = await fetch(validated.toString(), {
      headers: { Accept: 'text/calendar, text/plain, */*' },
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (upstream.status >= 300 && upstream.status < 400) {
      const location = upstream.headers.get('location');
      if (!location || hop === MAX_REDIRECTS) {
        throw Object.assign(new Error('Too many or invalid redirects'), { statusCode: 502 });
      }
      currentUrl = new URL(location, validated).toString();
      continue;
    }

    return upstream;
  }

  throw Object.assign(new Error('Too many redirects'), { statusCode: 502 });
}

function icsProxyPlugin() {
  return {
    name: 'ics-proxy',
    configureServer(server) {
      server.middlewares.use('/api/ics-proxy', async (req, res) => {
        try {
          const reqUrl = new URL(req.url || '', 'http://localhost');
          const target = reqUrl.searchParams.get('url');
          if (!target) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Missing url query parameter' }));
            return;
          }

          const upstream = await fetchWithSafeRedirects(target);

          if (!upstream.ok) {
            res.statusCode = upstream.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: `Upstream returned ${upstream.status}` }));
            return;
          }

          const contentLength = Number(upstream.headers.get('content-length') || 0);
          if (contentLength > MAX_ICS_BYTES) {
            res.statusCode = 413;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Upstream calendar file exceeds size limit' }));
            return;
          }

          const body = await upstream.text();
          if (Buffer.byteLength(body, 'utf8') > MAX_ICS_BYTES) {
            res.statusCode = 413;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: 'Upstream calendar file exceeds size limit' }));
            return;
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.end(body);
        } catch (err) {
          res.statusCode = err?.statusCode || 502;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: err?.message || 'Proxy fetch failed' }));
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), icsProxyPlugin()],
  server: {
    port: 3000,
    host: true,
  },
});
