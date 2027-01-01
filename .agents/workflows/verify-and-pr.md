---
description: Återanvändbar checklista för att verifiera ändringar, köra Playwright E2E och förbereda en PR-beskrivning för Loom.
---

# Verify & PR Workflow — Loom

Följ stegen i ordning innan du öppnar eller uppdaterar en Pull Request. Motsvarar CI-pipeline i `.github/workflows/ci.yml`.

## 1. Diff- och säkerhetsgranskning

- Kör `git status` och `git diff --stat` för att bekräfta att inga temporära filer, cachefiler eller hemligheter följer med.
- Kontrollera att `.agents/`-regler/workflows inte hamnar i `dist/` eller Docker-bygget.
- Säkerställ att inga API-nycklar, tokens, `console.log` eller osäkra DOM-mönster introducerats i `src/`.
- Om nya i18n-nycklar lagts till: verifiera att de finns i samtliga 8 språk (`sv`, `en`, `de`, `es`, `fr`, `nb`, `da`, `fi`).

## 2. Statiska kontroller & enhetstester

Kör hela basverifieringen:

```bash
npm run lint
npm run typecheck
npm test
```

- Kontrollera att faktiska testantal från `npm test` (node:test + Vitest) stämmer med `README.md` (badge + Commands-tabell). Uppdatera `README.md` om antalet ändrats.

## 3. Produktionsbygge

```bash
npm run build
```

- Valfritt vid beroende- eller bundle-ändringar: kör `npm run build:analyze` och inspektera `dist/stats.html`.
- Bekräfta att CSP-meta-taggen injiceras korrekt i `dist/index.html` och att typsnitt förblir externa (`font-src 'self'`).

## 4. Playwright E2E-tester

`playwright.config.js` kör `vite preview` på `http://127.0.0.1:4173`, så kör alltid `npm run build` först.

```bash
npm run test:e2e
```

- Om Chromium saknas lokalt (förstagångskörning): kör `npx playwright install --with-deps chromium` och därefter `npm run test:e2e`.
- Vid E2E-fel: kontrollera `playwright-report/` eller `test-results/` utan att committa artefakterna.

## 5. Docker-kontroll (vid ändringar i Dockerfile, Nginx, Compose eller proxy)

```bash
docker compose config --quiet
docker build -t loom-app:ci -f Dockerfile .
```

- Vid behov: verifiera `/health`-svaret (`OK`) i container med `--read-only --tmpfs /tmp --cap-drop ALL --security-opt no-new-privileges:true`.

## 6. Förbered PR-beskrivning

Använd denna korta mall (fyll i verkliga utfall, inga gissningar):

```markdown
## Sammanfattning
- <kort beskrivning av vad som ändrades och varför>

## Påverkade områden
- <lista över nyckelfiler/moduler>

## Verifiering
- [ ] `npm run lint` (0 fel, <N> symmetriska i18n-nycklar över 8 språk)
- [ ] `npm run typecheck` (0 fel)
- [ ] `npm test` (<X>/<X> — <A> node:test + <B> Vitest; `README.md` synkad)
- [ ] `npm run build`
- [ ] `npm run test:e2e`
- [ ] Docker-kontroll (`docker compose config` / `docker build`, om relevant)

## Säkerhet & design
- [ ] Local-first (`loom_db`), strikt CSP, inga hemligheter i kod/`localStorage`
- [ ] HITL (`Confirm`/`Dismiss`) bevarad för muterande AI-åtgärder (om berört)
- [ ] Designsystem & `prefers-reduced-motion` respekterade (om UI berört)
```
