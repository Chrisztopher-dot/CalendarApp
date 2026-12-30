# ADR 0002: Deterministic Local Quick Capture Parser

- **Status:** Accepted
- **Date:** 2026-12-30

## Context

Loom's global Quick Capture (`Cmd/Ctrl + J` or the floating `+` button) is designed to capture fleeting thoughts, calendar blocks, and mood check-ins without breaking focus. In many modern apps, natural-language capture calls an LLM endpoint for every keystroke or submit. For a local-first, privacy-focused workspace, sending every capture to a remote LLM introduces:

- **Latency (400 ms – 2 s+)** that destroys the instant feel of a keyboard-first capture modal.
- **Privacy leakage**, transmitting private journal fragments and schedules to external vendors before the user has even opted in to AI.
- **Recurring API cost and offline breakage**, violating Loom's core guarantee that every workflow works offline and free in Demo Mode.
- **Non-deterministic parsing**, causing occasional hallucinated dates, wrong life areas, or unintended fields.

## Decision

Implement a **deterministic, zero-cost, 100% local parser** in `src/services/quickCaptureParser.ts` (originally `.js`) that runs synchronously on every input change:

- **Multilingual keyword detection** covering Loom's supported languages (e.g., `today`/`idag`/`heute`/`hoy`/`aujourd'hui`/`tänään`, `tomorrow`/`imorgon`/`morgen`/`mañana`/`demain`/`huomenna`, and English/Swedish weekdays).
- **Explicit ISO dates & validation:** Detects `YYYY-MM-DD` and validates real calendar dates via UTC round-tripping so invalid dates like `2026-02-31` are rejected instead of rolling over silently.
- **Time ranges & single times:** Parses `18:00-19:30`, `kl 09:30`, and `9.30` (normalizing single times to a default 45-minute duration and validating `endTime >= startTime`).
- **`#LifeArea` hashtag routing:** Maps localized tags (`#hälsa`, `#health`, `#träning`, `#arbete`, `#design`, etc.) to canonical section IDs (`Work`, `Health`, `Activities`, `Hobbies`, `Production`).
- **Quick mood extraction:** Detects localized patterns like `mood 4`, `humör 5/5`, or `feeling 3` and classifies the capture kind (`mood`, `event`, or `note`) deterministically.
- **Live chip preview:** Because parsing is pure and sub-millisecond, the UI renders extracted date, time, tag, and mood chips live as the user types—giving immediate confidence before hitting `Enter`.

## Alternatives Considered

| Alternative | Why Not Chosen |
| :--- | :--- |
| **LLM call per capture** | Adds latency, API cost, privacy exposure, non-determinism, and breaks offline usage. |
| **Heavy NLP library (e.g., `chrono-node`)** | Adds substantial bundle size for limited multilingual (Nordic + 8-language) parity and less predictable hashtag/mood rules. |
| **Structured multi-field form only** | Higher friction than typing `"Lunch with Alex tomorrow 12:30-13:30 #Health"` in a single input box. |

## Trade-offs & Consequences

- **Positive:** Sub-millisecond synchronous parsing, live visual confirmation chips, zero network calls, zero token cost, works identically offline and in unit tests, and easy to reason about and expand.
- **Accepted Limitations:** Does not interpret complex, ambiguous phrasing such as *"next Tuesday after my dentist appointment"* or *"every second Thursday for two months."* Users with richer conversational requests can explicitly invoke the opt-in **Loom Assistant** (`G` then `A`), which handles complex scheduling proposals behind Human-in-the-Loop Action Cards.
- **Follow-ups:** Keep parser rules covered by Vitest unit tests (`tests/loom.vitest.mjs`) and migrate the module to strict TypeScript (`strict: true`).
