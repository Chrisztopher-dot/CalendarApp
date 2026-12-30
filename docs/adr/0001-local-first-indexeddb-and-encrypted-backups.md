# ADR 0001: Local-First IndexedDB Storage & AES-GCM-256 Backups

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

Loom is a personal productivity, calendar, mood, habit, and journaling workspace that stores deeply sensitive user data (private notes, sealed future-self time capsules, mood history, photos, and daily schedules). Running a mandatory multi-tenant cloud backend would introduce:

- Ongoing database hosting, auth lifecycle, GDPR/data-residency compliance, and breach liability.
- Friction for reviewers and self-hosters who want to try the app immediately with zero account creation.
- Network latency and degraded offline reliability inside a PWA.

At the same time, browser `localStorage` is capped at ~5–10 MB per origin and is strictly synchronous, which blocks the main thread and breaks quickly once users upload compressed WebP/JPEG photos or accumulate years of history. Finally, existing users upgrading from Loom's previous identity (**LifeAtlas**) already had records stored under `lifeatlas_db`.

## Decision

1. **Primary storage in IndexedDB (`loom_db`):**
   - Persist per-user workspaces in IndexedDB via a zero-dependency wrapper (`src/services/idbStorage.js`, object store `user_data`), partitioned by normalized email key (`organizerData_<email>`).
   - Pair IndexedDB with an in-memory cache and `BroadcastChannel` (`loom-data-sync`) in `src/services/storage.js` so UI reads stay synchronous and edits propagate live across tabs.
   - Maintain graceful fallback/no-op behavior when IndexedDB is unavailable (e.g., SSR, unit tests, restricted private browsing).
2. **Seamless legacy migration (`lifeatlas_db` → `loom_db`):**
   - On cache/DB miss in `idbGet(key)`, check `indexedDB.databases()` before opening `lifeatlas_db` (avoiding creating an empty legacy database unnecessarily). If found, read the record, write it forward into `loom_db`, and return it transparently.
3. **Portable, zero-trust encrypted backups (`schemaVersion: 2`):**
   - Provide passphrase-protected exports in `src/services/cryptoBackup.js` using the native Web Crypto API: **PBKDF2-SHA256** (default **310,000** iterations; imports enforce bounds of `100,000–1,000,000`) deriving a non-extractable **AES-GCM-256** key.
   - Generate a fresh random **16-byte salt** and **12-byte IV** per export, reject passphrases under 8 characters, and return a non-leaking generic decryption error (`"Unable to decrypt backup — incorrect passphrase or corrupted data."`).
   - Support native `CompressionStream` / `DecompressionStream` gzip backups (`.json.gz`) with a strict **50 MB decompressed safety cap** to prevent zip-bomb DoS attacks.
4. **Strict credential & config isolation:**
   - Local auth uses salted PBKDF2-SHA256 (310,000 iterations) in `src/services/auth.js`.
   - Optional BYOK AI credentials live in a dedicated IndexedDB key (`loom_ai_config`) that is never mirrored to `localStorage` and never included in exports.

## Alternatives Considered

| Alternative | Why Not Chosen |
| :--- | :--- |
| **Mandatory backend (Postgres + REST/GraphQL)** | Adds server attack surface, operational cost, GDPR obligations, and removes instant offline Demo Mode. |
| **`localStorage` only** | Hard ~5–10 MB quota breaks media gallery and long-term history; synchronous serialization degrades performance. |
| **Third-party crypto library (e.g. CryptoJS)** | Unnecessary bundle bloat and supply-chain surface when native Web Crypto API provides hardware-accelerated PBKDF2 and AES-GCM. |
| **Plaintext JSON backups only** | Unsafe when users store backups in cloud drives or transfer them between devices. |
| **SQLite WASM (OPFS)** | Adds significant binary payload and COOP/COEP complexity compared to IndexedDB for document-shaped per-user state. |

## Trade-offs & Consequences

- **Positive:** Zero mandatory server infrastructure, instant offline-first PWA experience, zero tracking, seamless migration from `lifeatlas_db`, and strong cryptographic backup portability with zero crypto dependencies.
- **Accepted Limitations:** Client-side storage and auth are scoped to single-device personal use and self-hosted setups—not multi-tenant SaaS. Clearing browser site data without a backup deletes local state (mitigated by prominent StorageManager quota warnings and 1-click encrypted exports).
- **Follow-ups:** Offload PBKDF2-SHA256 key derivation and AES-GCM encryption/decryption to a dedicated Web Worker (`src/workers/computeWorker.ts`) so exports and restores stay responsive on mobile CPUs.
