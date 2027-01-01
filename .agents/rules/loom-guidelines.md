---
description: Looms arkitektur-, säkerhets-, design- och verifieringsregler för Antigravity-agenter.
---

# Loom — Agentregler

Håll ändringar små, fokuserade och utan onödigt brus som påverkar produktionsbygget.

## Arkitektur & säkerhet

- **100 % local-first:** All användardata lagras lokalt i **IndexedDB** (`loom_db`, med bakåtkompatibel migrering från `lifeatlas_db`). Lägg inte till obligatorisk backend eller externa spårare/analysverktyg.
- **Strikt CSP & XSS-skydd:** Produktionsbygget injicerar `<meta http-equiv="Content-Security-Policy">` via `vite.config.js` (`font-src 'self'`, `assetsInlineLimit: 0`) tillsammans med HTTP-headers i `nginx.conf` / `deployment/security-headers.conf`. Undvik `dangerouslySetInnerHTML`, `eval()`, `new Function()`, `.innerHTML =` och `console.log` i `src/` (tvingas av `scripts/lint.mjs`).
- **Inga hemligheter i kod eller `localStorage`:** Committa aldrig API-nycklar, tokens eller `.env`-filer. Valfri BYOK-nyckel lagras enbart isolerat i IndexedDB-posten `loom_ai_config` och exkluderas alltid från exporter, backuper och `/api/ics-proxy`.
- **HITL (Human-in-the-Loop) för AI:** Alla muterande AI-åtgärder (`create_event`, `create_journal_note`, `log_mood`, `start_pomodoro`, `reschedule_event`) måste gå genom `validateProposedActions()` och kräva explicit **Confirm / Dismiss** via Action Card (med stöd för `Cmd/Ctrl + Z`-ångra).
- **Känsliga gränser:** Bevara SSRF-skyddet i `server/icsProxy.mjs`, URL-sanering i Markdown/`.ics`-import och symmetrisk i18n-paritet över samtliga 8 språk (`sv`, `en`, `de`, `es`, `fr`, `nb`, `da`, `fi`).

## Designsystem — Scandinavian Craft

- **Färgpalett:** Mörkt läge neutral charcoal `#0E0E10`, ljust läge warm paper `#F7F6F3`, med en återhållsam salvia-accent (`#466A5B` ljust / `#7BA895` mörkt).
- **Typografi:** Självhostade `Inter` och `JetBrains Mono` med `font-variant-numeric: tabular-nums` på tider, datum, ISO-veckor och numeriska värden.
- **Ytor & rörelse:** Hairline `1px`-ramar, plana solida paneler (glassmorphism enbart på overlays) och full respekt för `@media (prefers-reduced-motion: reduce)`.

## Verifieringskrav

- Kör **alltid** följande innan en uppgift markeras som klar:
  1. `npm run lint` (säkerhets-/i18n-paritetskontroll + ESLint)
  2. `npm run typecheck` (strikt `tsc --noEmit`)
  3. `npm test` (`node --test tests/lifeatlas.test.mjs && vitest run`)
- **Håll `README.md` synkad:** Uppdatera badge och kommandotabell i `README.md` direkt när antalet enhetstester ändras (nuvarande status: **39/39** = 18 `node --test` + 21 Vitest).
- Vid ändringar i UI, routing, CSP eller bygge: kör även `npm run build` och Playwright E2E (`npm run test:e2e`).
