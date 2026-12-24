import http from 'node:http';
import dns from 'node:dns/promises';
import { pathToFileURL } from 'node:url';

export const MAX_ICS_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_REDIRECTS = 3;
export const FETCH_TIMEOUT_MS = 10000;

export function isBlockedHost(hostname) {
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

export function validateTargetUrl(rawUrl) {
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

async function assertHostnameResolvesPublic(hostname) {
  try {
    const records = await dns.lookup(hostname, { all: true, verbatim: true });
    for (const rec of records) {
      if (isBlockedHost(rec.address)) {
        throw Object.assign(new Error('Resolved host address is not allowed'), { statusCode: 400 });
      }
    }
  } catch (err) {
    if (err?.statusCode === 400) throw err;
    throw Object.assign(new Error('Could not resolve target host'), { statusCode: 502 });
  }
}

export async function fetchWithSafeRedirects(initialUrl, fetchImpl = fetch, skipDnsCheck = false) {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const validated = validateTargetUrl(currentUrl);
    if (!validated) {
      throw Object.assign(new Error('URL host or protocol not allowed'), { statusCode: 400 });
    }

    if (!skipDnsCheck) {
      await assertHostnameResolvesPublic(validated.hostname);
    }

    const upstream = await fetchImpl(validated.toString(), {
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

export async function handleIcsProxyRequest(req, res) {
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
    res.setHeader('Cache-Control', 'no-store');
    res.end(body);
  } catch (err) {
    res.statusCode = err?.statusCode || 502;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: err?.message || 'Proxy fetch failed' }));
  }
}

// Standalone HTTP server when invoked directly (used by Docker Compose sidecar)
const isDirectRun =
  process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;

if (isDirectRun) {
  const port = Number(process.env.PORT || 8081);
  const server = http.createServer((req, res) => {
    const pathname = (req.url || '/').split('?')[0];
    if (pathname === '/healthz') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (pathname === '/api/ics-proxy' && req.method === 'GET') {
      handleIcsProxyRequest(req, res);
      return;
    }
    res.statusCode = 404;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.listen(port, '0.0.0.0', () => {
    console.log(`LifeAtlas ICS proxy listening on :${port}`);
  });
}
