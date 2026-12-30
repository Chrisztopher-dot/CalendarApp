# ADR 0003: SSRF-Hardened `/api/ics-proxy` Sidecar

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

Loom supports subscribing to external `.ics` (iCalendar) feeds from Google Calendar, Outlook, and other providers. Most calendar servers do not emit permissive CORS headers, so direct browser `fetch()` calls fail in production.

Introducing a server-side fetch proxy immediately creates a high-severity **Server-Side Request Forgery (SSRF)** attack surface. Without strict defenses, an attacker could supply crafted URLs to:

- Probe internal Docker/VPC services (e.g., `http://127.0.0.1:8080`, `http://ics-proxy:8081`, RFC1918 subnets).
- Steal cloud credentials from the AWS EC2 Instance Metadata Service (`http://169.254.169.254/latest/meta-data/`).
- Bypass naive blocklists using IPv4-mapped IPv6 (`::ffff:7f00:1`, `::ffff:a9fe:a9fe`), NAT64 (`64:ff9b::/96`), trailing-dot FQDNs (`localhost.`), zone IDs, or HTTP `302` redirects pointing to internal hosts.
- Exhaust proxy memory or CPU via oversized responses, slowloris/hanging connections, or request flooding.

## Decision

Deploy a minimal, zero-dependency Node.js sidecar (`server/icsProxy.mjs`, mounted in dev via Vite middleware and in production behind Nginx `location = /api/ics-proxy`) enforcing layered defense-in-depth:

1. **Method & Parameter Allowlisting:** Accept only `GET` requests with a required `url` query parameter. Reject embedded credentials (`user:pass@host`) and any scheme other than `http:` / `https:`.
2. **Strict Host, IPv4 & IPv6 Validation:**
   - Reject `localhost`, `*.local`, `*.internal`, `*.localhost`, and trailing-dot variants.
   - Parse IPv4 octets explicitly, blocking `0.0.0.0/8`, `10.0.0.0/8`, `100.64.0.0/10` (CGNAT), `127.0.0.0/8`, `169.254.0.0/16` (link-local / IMDS), `172.16.0.0/12`, `192.0.0.0/24`, `192.0.2.0/24`, `192.168.0.0/16`, `198.18.0.0/15`, and `224.0.0.0/4+`.
   - Parse IPv6 into 8 canonical 16-bit groups (stripping `%zoneId` and **failing closed** on unparseable inputs). Block `::`, `::1`, IPv4-mapped `::ffff:0:0/96`, IPv4-compatible `::/96`, NAT64 `64:ff9b::/96`, unique-local `fc00::/7`, link-local `fe80::/10`, deprecated site-local `fec0::/10`, and multicast `ff00::/8`.
3. **DNS Resolution Validation & Manual Redirect Re-validation:**
   - Resolve hostnames via `dns.lookup(host, { all: true, verbatim: true })` and verify **every** returned address is public before issuing a request.
   - Use `redirect: 'manual'` with `MAX_REDIRECTS = 3`. Every redirect target is re-parsed, validated, and re-resolved through DNS before following.
4. **Content-Type, Timeout & Streaming Size Caps:**
   - Require upstream `Content-Type` (when present) to be `text/calendar` or `text/plain` (HTTP `415` otherwise).
   - Enforce `FETCH_TIMEOUT_MS = 10_000` via `AbortSignal.timeout()`.
   - Check `Content-Length` upfront and enforce a **streaming byte counter** (`MAX_ICS_BYTES = 5 MB`, cancelling the reader and returning HTTP `413` as soon as exceeded).
5. **Rate Limiting & Container Hardening:**
   - In-memory sliding-window limiter (`20 req/min/IP`, bounded to `1024` buckets to prevent memory exhaustion from spoofed headers), layered behind Nginx `limit_req`.
   - Run as non-root `node` with `read_only: true`, `cap_drop: [ALL]`, and `no-new-privileges:true` in Docker Compose.
   - Return `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`.

## Alternatives Considered

| Alternative | Why Not Chosen |
| :--- | :--- |
| **Client-side fetch only (no proxy)** | Breaks live `.ics` subscriptions for Google Calendar, iCloud, and Outlook due to missing CORS headers. |
| **Open CORS proxy (e.g. `cors-anywhere`)** | Exposes the host to arbitrary SSRF, abuse as an open relay, and third-party data interception. |
| **Third-party URL validation package** | Adds dependency risk and still often misses IPv4-mapped hex IPv6, NAT64, or post-redirect DNS checks. |

## Trade-offs & Consequences

- **Positive:** Self-contained, auditable SSRF defense verified by automated tests in `tests/lifeatlas.test.mjs`, works identically in Vite dev server and hardened Docker Compose deployments, and minimizes memory usage under hostile responses.
- **Accepted Limitations:** DNS-rebinding risk between `dns.lookup()` and `fetch()`'s internal resolver is minimized by short timeouts and re-checking redirects, though pinning the resolved IP on a custom `http.Agent`/`https.Agent` would close the TOCTOU window completely in a high-assurance multi-tenant deployment. In-memory rate limiting is per-container (sufficient for single-node personal/self-hosted deployments).
- **Follow-ups:** Continue gating `.ics` parsing on the client with `MAX_PARSED_EVENTS = 5000`, ASCII control-char stripping, and `URL:` scheme sanitization, and offload large feeds (>100 events) to `computeWorker`.
