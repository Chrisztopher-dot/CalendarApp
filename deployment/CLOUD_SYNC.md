# Optional End-to-End Encrypted Cloud Sync

LifeAtlas stays **local-first** by default with zero required backend. When you want multi-device sync between desktop and mobile without exposing your journal, moods, or photos to a server, use [`src/services/syncAdapter.js`](../src/services/syncAdapter.js).

## Design

- All payloads are encrypted client-side with **AES-GCM-256** (`PBKDF2-SHA256`, 310,000 iterations) before upload.
- The backend only ever stores an opaque JSON envelope:
  ```json
  {
    "version": 1,
    "updatedAt": "2026-12-24T10:00:00.000Z",
    "payload": { "encrypted": true, "alg": "AES-GCM-PBKDF2-SHA256", "..." : "..." }
  }
  ```

## Recommended Backends

| Provider | Storage | Best For |
| :--- | :--- | :--- |
| **Supabase** | Postgres `sync_blobs` table + RLS | Quick managed setup with Auth |
| **PocketBase** | Single Go binary + SQLite | Simple self-hosting alongside Docker |
| **Cloudflare Workers + D1/R2** | Edge KV/SQL + object storage | Minimal cost & global latency |

## Self-Hosting Fonts Offline

LifeAtlas ships 100% offline on first load (zero Google Fonts requests): `Plus Jakarta Sans` is bundled locally via `@fontsource/plus-jakarta-sans` in `src/main.jsx`, with strict `font-src 'self'` CSP enforced in `deployment/security-headers.conf`.
