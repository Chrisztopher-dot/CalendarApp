# ADR 0004: BYOK AI Context Scoping & Human-in-the-Loop Actions

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

Adding an AI assistant to a local-first personal workspace introduces four distinct risks:

1. **Over-sharing private context:** Silently sending a user's entire database (photos, mood history, archived notes, sealed time capsules) to a cloud LLM violates privacy-by-design and bloats token usage.
2. **Credential leakage:** Storing user-supplied API keys in `localStorage`, URL params, or exportable backup JSON exposes them to XSS persistence, backups, or accidental sharing.
3. **Prompt injection & untrusted mutations:** Calendar titles, `.ics` descriptions, or journal excerpts may contain adversarial instructions. Allowing an LLM to directly mutate IndexedDB risks silent data corruption, spoofed events, or prototype pollution.
4. **Forced vendor lock-in / paywall:** Reviewers and privacy-conscious users need a working assistant with zero API key or cloud account.

## Decision

1. **Provider/Adapter Pattern with zero-cost local default (`src/services/aiAssistant.js`):**
   - Default to `'local'` mode, generating deterministic, context-aware responses and proposals completely on-device with zero network requests.
   - Support opt-in **BYOK** adapters for **Gemini**, **OpenAI-compatible cloud APIs**, and **local developer servers** (`http://localhost` / `http://127.0.0.1` only for plain HTTP, enforcing `https:` everywhere else via `isValidAiEndpoint()`).
   - Restrict production CSP `connect-src` explicitly to `'self' https://generativelanguage.googleapis.com https://api.openai.com` — no wildcards.
2. **Isolated API key storage (`loom_ai_config`):**
   - Store BYOK provider settings and API keys exclusively in a dedicated IndexedDB record (`loom_ai_config`).
   - Never mirror to `localStorage`, never include in JSON/gzip/encrypted backups, never transmit to `/api/ics-proxy`, never log, and provide a 1-click **Clear Key** reset in Settings.
3. **Strictly opt-in, typed `contextBuilder.ts` with live token budget:**
   - Default scopes include only `calendar` and `energyAndHabits` (`mood`, `goals`, and `journal` default to `false`).
   - Unchecked domains are **completely omitted** from the serialized payload — not sent as empty placeholders.
   - Enforce hard per-domain caps (`12` today events, `12` upcoming events, `10` habits, `6` goals, `5` journal excerpts, `21` mood logs) and clip field lengths.
   - Permanently exclude media blobs, data URLs, auth metadata, archived notes, and **sealed future-self time capsules** (`unlockDate > todayStr`).
   - Display a live `~tok` estimate (`estimateContextTokens()`) in the Assistant drawer so users see the exact footprint of what leaves the browser.
4. **Strict runtime schema validation (`validateProposedActions()`):**
   - Treat all model responses as untrusted input. Allow only 7 known action types (`create_event`, `create_journal_note`, `log_mood`, `start_pomodoro`, `reschedule_event`, `open_ritual`, `open_weekly_review`), capped at `5` proposals per turn.
   - Reject prototype-pollution keys (`__proto__`, `constructor`, `prototype`), invalid ISO dates, invalid `HH:MM` ranges, unknown enums, non-integer mood scores outside `1–5`, and `reschedule_event` proposals referencing unknown `eventId`s.
5. **Mandatory Human-in-the-Loop (HITL) Action Cards:**
   - No AI response ever mutates IndexedDB automatically. Every validated proposal renders as an interactive **Action Card** requiring explicit **Confirm / Apply** or **Dismiss**.
   - Applied mutations integrate with Loom's global **`Cmd/Ctrl + Z`** Undo toast stack for immediate reversibility.

## Alternatives Considered

| Alternative | Why Not Chosen |
| :--- | :--- |
| **Server-hosted AI proxy with shared API key** | Creates recurring cost, rate-limit abuse risk, and means private personal data traverses a backend we operate. |
| **Autonomous tool-calling agent** | High blast radius under prompt injection; unacceptable for a personal calendar and journal without explicit user review. |
| **Send full user state in system prompt** | Violates data minimization, leaks sealed time capsules, inflates token cost, and degrades response relevance. |
| **Store BYOK key in `localStorage`** | Easier to leak accidentally via state dumps or backup routines than an isolated IndexedDB record. |

## Trade-offs & Consequences

- **Positive:** Reviewers get an immediate zero-key assistant; privacy-conscious users control every domain toggle and see live token cost; prompt-injection blast radius is contained to capped, schema-validated, user-confirmed Action Cards with Undo.
- **Accepted Limitations:** Users who want to use a third-party cloud endpoint other than Gemini or OpenAI (e.g., a custom HTTPS gateway) must adjust the CSP `connect-src` directive in their self-hosted deployment, because Loom deliberately avoids `connect-src https:` wildcards.
- **Follow-ups:** Keep `validateProposedActions()` and `buildAssistantContext()` strictly tested in `tests/loom.vitest.mjs` (covering prompt-injection payloads, prototype pollution, sealed capsules, and unknown event IDs).
