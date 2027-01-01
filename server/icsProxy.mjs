import http from 'node:http';
import net from 'node:net';
import dns from 'node:dns/promises';
import { pathToFileURL } from 'node:url';

export const MAX_ICS_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_REDIRECTS = 3;
export const FETCH_TIMEOUT_MS = 10000;
export const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute
export const RATE_LIMIT_MAX_REQUESTS = 20;
const MAX_RATE_BUCKETS = 1024;
const rateBuckets = new Map();

export function isAllowedContentType(rawHeader) {
  if (!rawHeader || typeof rawHeader !== 'string') return true;
  const mediaType = rawHeader.split(';')[0].trim().toLowerCase();
  if (!mediaType) return true;
  return mediaType === 'text/calendar' || mediaType === 'text/plain';
}

export function checkProxyRateLimit(clientKey, { now = Date.now(), windowMs = RATE_LIMIT_WINDOW_MS, maxRequests = RATE_LIMIT_MAX_REQUESTS } = {}) {
  const key = String(clientKey || 'local').slice(0, 128);
  // Bound memory usage against spoofed IPs
  if (rateBuckets.size > MAX_RATE_BUCKETS) {
    for (const [k, timestamps] of rateBuckets.entries()) {
      const fresh = timestamps.filter((t) => now - t < windowMs);
      if (fresh.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, fresh);
    }
    if (rateBuckets.size > MAX_RATE_BUCKETS) {
      rateBuckets.clear();
    }
  }
  const existing = rateBuckets.get(key) || [];
  const active = existing.filter((t) => now - t < windowMs);
  if (active.length >= maxRequests) {
    rateBuckets.set(key, active);
    return false;
  }
  active.push(now);
  rateBuckets.set(key, active);
  return true;
}

export function resetProxyRateLimit() {
  rateBuckets.clear();
}

function isPrivateIpv4Octets(a, b, c, d) {
  if ([a, b, c, d].some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / IMDS
  if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
  if (a === 192 && b === 168) return true; // RFC1918
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // IETF / TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  if (a >= 224) return true; // multicast / reserved / broadcast
  return false;
}

function parseIpv4(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => (/^\d+$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => n < 0 || n > 255)) return null;
  return nums;
}

function parseIpv6ToGroups(rawIp) {
  // Strip zone ID (e.g. fe80::1%eth0)
  const ip = rawIp.split('%')[0].toLowerCase();
  const doubleColonParts = ip.split('::');
  if (doubleColonParts.length > 2) return null;

  const parseSide = (side) => {
    if (!side) return [];
    const tokens = side.split(':');
    const out = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const tok = tokens[i];
      if (tok.includes('.')) {
        if (i !== tokens.length - 1) return null;
        const v4 = parseIpv4(tok);
        if (!v4) return null;
        out.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(tok)) return null;
        out.push(parseInt(tok, 16));
      }
    }
    return out;
  };

  const left = parseSide(doubleColonParts[0]);
  if (!left) return null;
  if (doubleColonParts.length === 1) {
    return left.length === 8 ? left : null;
  }
  const right = parseSide(doubleColonParts[1]);
  if (!right) return null;
  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;
  return [...left, ...Array(missing).fill(0), ...right];
}

function isPrivateIpv6(ip) {
  const g = parseIpv6ToGroups(ip);
  if (!g) return true; // fail closed on unparseable IPv6

  // :: (unspecified) and ::1 (loopback)
  const allZeroPrefix = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0;
  if (allZeroPrefix && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;

  // IPv4-mapped (::ffff:0:0/96) and IPv4-compatible (::/96) — covers both ::ffff:127.0.0.1 and ::ffff:7f00:1 / ::ffff:a9fe:a9fe
  if (g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && (g[5] === 0xffff || g[5] === 0)) {
    const a = (g[6] >> 8) & 0xff;
    const b = g[6] & 0xff;
    const c = (g[7] >> 8) & 0xff;
    const d = g[7] & 0xff;
    if (isPrivateIpv4Octets(a, b, c, d)) return true;
  }

  // NAT64 well-known prefix 64:ff9b::/96
  if (g[0] === 0x0064 && g[1] === 0xff9b && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) {
    const a = (g[6] >> 8) & 0xff;
    const b = g[6] & 0xff;
    const c = (g[7] >> 8) & 0xff;
    const d = g[7] & 0xff;
    if (isPrivateIpv4Octets(a, b, c, d)) return true;
  }

  // Unique local fc00::/7 (fc00..fdff)
  if ((g[0] & 0xfe00) === 0xfc00) return true;
  // Link-local fe80::/10 (fe80..febf)
  if ((g[0] & 0xffc0) === 0xfe80) return true;
  // Site-local deprecated fec0::/10
  if ((g[0] & 0xffc0) === 0xfec0) return true;
  // Multicast ff00::/8
  if ((g[0] & 0xff00) === 0xff00) return true;

  return false;
}

export function isBlockedHost(hostname) {
  const raw = (hostname || '').toLowerCase().trim();
  const h = raw.startsWith('[') && raw.endsWith(']') ? raw.slice(1, -1) : raw;
  if (!h) return true;

  // Strip trailing dot from FQDN (e.g. localhost.)
  const cleanHost = h.endsWith('.') ? h.slice(0, -1) : h;
  if (!cleanHost) return true;

  if (
    cleanHost === 'localhost' ||
    cleanHost.endsWith('.local') ||
    cleanHost.endsWith('.internal') ||
    cleanHost.endsWith('.localhost')
  ) {
    return true;
  }

  const ipVersion = net.isIP(cleanHost.split('%')[0]);
  if (ipVersion === 4) {
    const octets = parseIpv4(cleanHost);
    return !octets || isPrivateIpv4Octets(...octets);
  }
  if (ipVersion === 6) {
    return isPrivateIpv6(cleanHost);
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
  const bare = hostname.startsWith('[') && hostname.endsWith(']')
    ? hostname.slice(1, -1)
    : hostname;
  if (net.isIP(bare.split('%')[0])) {
    if (isBlockedHost(bare)) {
      throw Object.assign(new Error('Resolved host address is not allowed'), { statusCode: 400 });
    }
    return;
  }
  try {
    const records = await dns.lookup(bare, { all: true, verbatim: true });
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

export async function readResponseTextWithLimit(upstream, maxBytes = MAX_ICS_BYTES) {
  if (!upstream.body || typeof upstream.body.getReader !== 'function') {
    const text = await upstream.text();
    if (Buffer.byteLength(text, 'utf8') > maxBytes) {
      throw Object.assign(new Error('Upstream calendar file exceeds size limit'), { statusCode: 413 });
    }
    return text;
  }

  const reader = upstream.body.getReader();
  const chunks = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          throw Object.assign(new Error('Upstream calendar file exceeds size limit'), { statusCode: 413 });
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength))).toString('utf8');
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
      await upstream.body?.cancel?.().catch(() => {});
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
    if (req.method && req.method !== 'GET') {
      res.statusCode = 405;
      res.setHeader('Allow', 'GET');
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    const realIpHeader = String(req.headers?.['x-real-ip'] || '').trim();
    const xffParts = String(req.headers?.['x-forwarded-for'] || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    // Prefer X-Real-IP (set by trusted Nginx/Caddy); fall back to rightmost XFF entry
    // appended by the reverse proxy rather than leftmost client-supplied header.
    const clientIp =
      realIpHeader ||
      (xffParts.length > 0 ? xffParts[xffParts.length - 1] : '') ||
      req.socket?.remoteAddress ||
      'local';
    if (!checkProxyRateLimit(clientIp)) {
      res.statusCode = 429;
      res.setHeader('Retry-After', '60');
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Too many requests' }));
      return;
    }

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

    const upstreamContentType = upstream.headers.get('content-type') || '';
    if (!isAllowedContentType(upstreamContentType)) {
      res.statusCode = 415;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Unsupported upstream content type' }));
      return;
    }

    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > MAX_ICS_BYTES) {
      res.statusCode = 413;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Upstream calendar file exceeds size limit' }));
      return;
    }

    const body = await readResponseTextWithLimit(upstream, MAX_ICS_BYTES);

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
    console.log(`Loom ICS proxy listening on :${port}`);
  });
}
