<div align="center">

# Loom

### Time, habits & reflection — woven locally.

A calm, privacy-first personal workspace built with **React 19**, **Vite 8**, **Tailwind CSS 4**, **TypeScript**, and **IndexedDB** — weaving a focused 5-module layout, energy-based scheduling, on-device correlation analytics, daily rituals, global Quick Capture, and a zero-cost **Loom Assistant** (with optional BYOK AI) into one fast, offline-ready web app.

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-466a5b?style=flat-square&logo=react&logoColor=white" />
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-27272a?style=flat-square&logo=vite&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind-4-466a5b?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img alt="PWA Ready" src="https://img.shields.io/badge/PWA-loom--v2-3f3f46?style=flat-square&logo=pwa&logoColor=white" />
  <img alt="Local-First" src="https://img.shields.io/badge/Storage-IndexedDB-466a5b?style=flat-square" />
  <img alt="8 Languages" src="https://img.shields.io/badge/i18n-SV_%7C_EN_%7C_DE_%7C_ES_%7C_FR_%7C_NO_%7C_DA_%7C_FI-8c6e38?style=flat-square" />
  <img alt="Tests Passing" src="https://img.shields.io/badge/Tests-48%2F48_passing-466a5b?style=flat-square" />
  <img alt="Docker" src="https://img.shields.io/badge/Deploy-Docker_%2F_EC2-27272a?style=flat-square&logo=docker&logoColor=white" />
</p>

<p>
  <a href="#live-demo--walkthrough">Demo</a> •
  <a href="#highlights">Highlights</a> •
  <a href="#5-module-workspace">Workspace</a> •
  <a href="#architecture">Architecture</a> •
  <a href="docs/adr/README.md">ADRs</a> •
  <a href="#security">Security</a> •
  <a href="#keyboard-shortcuts">Shortcuts</a> •
  <a href="#quick-start-reviewers--developers">Quick Start</a> •
  <a href="#commands">Commands</a> •
  <a href="#project-structure">Structure</a>
</p>

</div>

---

## Live Demo & Walkthrough

Loom runs 100% client-side in **Demo Mode** (`demo@organizer.app`) with pre-seeded data — no account or API key required. Regenerate these screenshots and record a local WebM walkthrough anytime with `npm run test:e2e:demo`.

| 1. Quick Capture (`Cmd/Ctrl + J`) | 2. Calendar Energy & Undo (`G` `C`) | 3. Loom Assistant HITL (`G` `A`) |
| :---: | :---: | :---: |
| ![Quick Capture local parser chips](docs/assets/demo-1-quick-capture.png) | ![Calendar drag-and-drop, Energy Budget and Undo toast](docs/assets/demo-2-calendar-energy.png) | ![Loom Assistant live token estimate and HITL Action Card](docs/assets/demo-3-assistant-hitl.png) |

1. **Quick Capture (`Cmd/Ctrl + J`):** Type `Lunch med Alex imorgon 12:30-13:30 #Health` — the zero-cost local parser detects date, time range, and `#LifeArea` tag immediately.
2. **Calendar Drag-and-Drop (`G` then `C`):** Drag the event across days to update the **Energy Budget** meter in real time, then press `Cmd/Ctrl + Z` to undo.
3. **Loom Assistant HITL (`G` then `A`):** Toggle any opt-in context scope to update the live `~tok` estimate and confirm or dismiss actions via **Confirm / Dismiss** Action Cards.

---

## Highlights

| Area | What Makes Loom Stand Out |
| :--- | :--- |
| **Scandinavian Craft Design System** | Neutral charcoal dark (`#0E0E10`) & warm paper light (`#F7F6F3`) modes with one restrained sage accent (`#466A5B` / `#7BA895`), self-hosted **`Inter`** + **`JetBrains Mono`** (`tabular-nums`, CSP-safe `font-src 'self'`), hairline `1px` borders, flat solid panels, glassmorphism strictly on overlays, native **View Transitions API**, and an ultra-subtle **Solar Ambient Wash**. |
| **5-Module Personal OS** | Focused Linear / Things 3–inspired desktop left sidebar and 5-tab mobile bottom bar: **Today** (`Idag`), **Calendar** (`Kalender`), **Journal** (`Reflektion`), **Insights** (`Mönster`), and **Goals** (`Riktning`) — with legacy hash redirects (`#dashboard`, `#notes`, `#media`, `#stats`, `#mood`, `#sections`) preserved. |
| **Focused 3-Tier Today View** | Calm execution view featuring a top status bar (dynamic greeting, solar sunset/sunrise, compact **Energy Budget**, contextual *Morning Brief* / *Evening Shutdown*), a 2-column action area (vertical timeline with live **Now** line, Pomodoro buttons, habits with Undo & active time-slot Mood Check-in), and a compact bottom row (top active weekly goal + *On This Day* memory). |
| **Global Quick Capture & Zen Mode** | Instant **`Cmd/Ctrl + J`** modal (or floating **`+`** button) with a deterministic zero-cost local parser (`src/services/quickCaptureParser.ts`) detecting `today`/`idag`, `tomorrow`/`imorgon`, weekdays, times (`18:00`, `14:00-15:30`), `#LifeArea` tags, and quick moods (`humör 5/5`). Running a Pomodoro timer unlocks **Zen / Focus Lock Mode** with full-screen dimming and inline note logging. |
| **Context-Synced Loom Assistant** | Strict Provider/Adapter pattern (`src/services/aiAssistant.ts` + typed `src/services/contextBuilder.ts`) running **100% free Local Demo Mode** by default. Supports optional **BYOK** (**Gemini** or **OpenAI-compatible / free local Ollama & LM Studio**), **5 granular opt-in context toggles** with live token estimate (`~tok`), **Human-in-the-Loop Action Cards** (*Confirm / Dismiss* for `create_event`, `create_journal_note`, `log_mood`, `start_pomodoro`, `reschedule_event`), and **`Cmd/Ctrl + Z`** undo. |
| **Energy-Based Scheduling** | Aggregates event `energy` tags (`draining` / `neutral` / `energizing`) weighted by duration into daily and weekly capacity meters across Today, Calendar, and Assistant — flagging overloaded days and suggesting lighter days to reschedule to. |
| **On-Device Correlation Engine** | Zero-network deterministic analytics (`src/services/analyticsEngine.ts`) surfacing real patterns from IndexedDB: activity tag → evening mood lift, best 2.5h **Pomodoro completion window**, energy overload impact, and habit consistency boost. |
| **Rituals & Weekly Review** | Distraction-free **Morning Brief** & **Evening Shutdown** (remaining habits, voice/text note, 1-click rollover to tomorrow), plus a 3-step **Weekly Review Wizard** exporting formatted Markdown directly into Journal. |
| **8 Languages & Nordic Calendar** | Complete **8-language** localization (`SV`, `EN`, `DE`, `ES`, `FR`, `NO`, `DA`, `FI`) with **742 symmetric keys** per language verified by CI. `sv` and `en` bundle eagerly while the 6 extra locales **lazy-load on demand** to keep the initial JS fast. Includes native `date-fns` & BCP-47 speech recognition locales, Month/Week/Day views, drag-and-drop rescheduling, recurring events, Swedish holidays/name days (`sv`), US holidays (`en`), and neutral weekends elsewhere. |
| **Offline PWA & Encrypted Backups** | Service worker (`loom-v2`, offline app-shell caching with opt-in update activation and optional Web Push handler hooks; without a VAPID backend, reminders run strictly as local/foreground notifications), monochrome + sage woven Loom PNG/SVG icons, **IndexedDB** (`loom_db` with seamless migration from legacy `lifeatlas_db`), gzip `.json.gz`, and **AES-GCM-256** encrypted backups (`schemaVersion: 2`). |
| **Accessibility & Reduced Motion** | Reusable modal focus traps (`useFocusTrap.js`), localized `aria-label` controls, polite `aria-live` status updates for Pomodoro & Undo toasts, full `@media (prefers-reduced-motion: reduce)` handling (including View Transitions and ambient wash), and automated `@axe-core/playwright` audits in E2E. |

---

## 5-Module Workspace

| Module | Route (Legacy Aliases) | Chord | Included Capabilities |
| :--- | :--- | :--- | :--- |
| **Today** (`Idag`) | `#today` (`#dashboard`) | `G` `T` | Greeting & solar time, compact Energy Budget, contextual *Morning Brief* / *Evening Shutdown*, vertical timeline with **Now** line & Pomodoro triggers, daily habits with Undo, active time-slot Mood Check-in, top weekly goal & *On This Day*. |
| **Calendar** (`Kalender`) | `#calendar` | `G` `C` | Month / Week / Day views, drag-and-drop rescheduling with Undo, recurring events, Nordic/US holidays, solar times, Energy Budget bar & live `.ics` feed sync. |
| **Journal** (`Reflektion`) | `#journal` (`#notes`, `#media`) | `G` `J` | Consolidated sub-tabs: **Notes** (Markdown Write/Preview editor + archive filter with Undo), **Time Capsules & On This Day**, and **Media Gallery** (WebP/JPEG compression & lightbox). |
| **Insights** (`Mönster`) | `#insights` (`#stats`, `#mood`) | `G` `I` | Consolidated sub-tabs: **Analytics & Patterns** (Bezier Mood Curve with event/habit tick marks, Heatmap, Wrapped, On-Device Correlations) and **Mood History** (full 3×/day check-in editor). |
| **Goals** (`Riktning`) | `#goals` (`#sections`) | `G` `G` | Consolidated sub-tabs: **Goals & Milestones** (yearly/monthly/weekly tracking + Pomodoro Focus Timer) and **Life Areas Hub**. |

Settings/Account, Backup/Restore, Theme Toggle, 8-language `LanguageSwitcher`, Notification Bell, Command Palette (`⌘K`), Quick Capture (`⌘J`), and **Loom Assistant** (`G A`) remain globally accessible from the sidebar and floating corner controls.

---

## Architecture

For the reasoning behind major architectural trade-offs, see the [Architecture Decision Records (ADRs)](docs/adr/README.md).

```mermaid
flowchart TB
  subgraph UI["UI Layer (React 19 + Tailwind CSS 4)"]
    Modules["5 Core Modules\n(Today • Calendar • Journal • Insights • Goals)"]
    Overlays["Quick Capture (⌘J) • Command Palette (⌘K)\nZen Focus Mode • Rituals & Weekly Review"]
    AssistantUI["Loom Assistant Drawer (G A)\n(5 Opt-in Toggles • HITL Action Cards)"]
  end

  subgraph Services["Services & Web Worker Layer"]
    Core["Core Services\n(quickCaptureParser • energyBudget • analyticsEngine\nritualUtils • shortcuts)"]
    AI["Assistant Pipeline\n(aiAssistant + contextBuilder.ts\nSchema Guard & validateProposedActions)"]
    Crypto["Backup & Calendar\n(cryptoBackup • icsUtils • syncAdapter)"]
    Worker["Web Worker (computeWorker)\n(Correlations • PBKDF2 / AES-GCM-256 • Heavy .ics >100 events)"]
  end

  subgraph Storage["Storage Layer (Browser-Local)"]
    IDB["IndexedDB: loom_db\n(Per-email user data + legacy lifeatlas_db migration)"]
    AICfg["Isolated Record: loom_ai_config\n(BYOK key — excluded from exports & localStorage)"]
    Cache["localStorage Mirror & BroadcastChannel\n(Cross-tab live sync)"]
  end

  subgraph External["External Boundaries (Strictly Opt-In / Hardened)"]
    BYOK["BYOK AI Endpoint\n(Gemini / OpenAI / Local Ollama & LM Studio)"]
    Proxy["SSRF-Hardened /api/ics-proxy Sidecar\n(server/icsProxy.mjs • DNS/IP/Redirect/5MB/Rate-Limit)"]
    SW["Offline Service Worker\n(loom-v2 • App Shell Cache)"]
  end

  Modules --> Core
  Overlays --> Core
  AssistantUI --> AI
  Core --> Worker
  Crypto --> Worker
  AI --> IDB
  AI --> AICfg
  Core --> IDB
  Modules --> Cache
  SW -. "Offline Shell & Assets" .-> UI
  AI -. "Only when user enables BYOK" .-> BYOK
  Crypto -- "External .ics Subscriptions" --> Proxy
```

---

## Security

| Layer | Protection |
| :--- | :--- |
| **Local-First Storage** | User data lives strictly on-device in **IndexedDB** (`loom_db`, partitioned per email) with seamless read/migration from legacy `lifeatlas_db` and `lifeatlas_*` keys. Zero mandatory backend or tracking. |
| **BYOK AI Privacy** | Optional Gemini / OpenAI-compatible (or free local Ollama / LM Studio) API keys are stored solely inside a dedicated IndexedDB record (`loom_ai_config`) — never in `localStorage`, never included in backups/exports, never sent to `/api/ics-proxy`, never logged, and resettable via a 1-click **Clear Key** button in Settings. Default **Local Demo Mode** makes zero network requests. Production CSP `connect-src` explicitly allows only `'self'`, Gemini, and OpenAI HTTPS origins (to avoid localhost port-probing from public hosts); self-hosters using local Ollama (`:11434`) or LM Studio (`:1234`) can append those loopback origins explicitly in `vite.config.js` / `deployment/security-headers.conf`. |
| **Prompt Injection & HITL** | LLM outputs and imported data are treated as untrusted. `validateProposedActions()` enforces strict runtime schema validation (ISO dates, `HH:MM` ranges, enums, integer mood scores `1–5`, known `eventId` checks for `reschedule_event`, prototype-pollution guard), and every mutating Action Card requires explicit **Confirm / Apply** (with `Cmd/Ctrl + Z` Undo). |
| **Context Scoping** | `src/services/contextBuilder.ts` strictly omits unchecked domains, caps payload sizes (with live `~tok` estimate), and never includes media blobs, data URLs, auth metadata, or sealed future-self time capsules. |
| **XSS & CSP Hardening** | Markdown renders strictly as React elements (zero `dangerouslySetInnerHTML`), blocks `![alt](url)` image embedding, and validates links via `sanitizeMarkdownUrl()` (`http`/`https` only, no credentials, `rel="noopener noreferrer nofollow"`). Production builds inject a strict `<meta http-equiv="Content-Security-Policy">` tag via `vite.config.js`, paired with HTTP CSP, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(self), geolocation=()`, `X-Content-Type-Options: nosniff`, `COOP`, and `CORP` in `nginx.conf` (and `deployment/security-headers.conf`). |
| **Authentication & Backups** | Client-side **PBKDF2-SHA256** (310,000 iterations, random 16-byte salt, constant-time compare), rate-limited login, 30-day session expiry, and optional **AES-GCM-256** passphrase-encrypted backups (`schemaVersion: 2`, fresh random 16-byte salt & 12-byte IV per export, ≥ 100,000 PBKDF2 iterations enforced, non-leaking decryption errors) plus gzip (50 MB decompressed safety cap). |
| **Upload & `.ics` Hardening** | Image uploads restricted to `PNG`, `JPEG`, `WebP`, and `GIF` (max 15 MB; SVG rejected). `.ics` imports strip ASCII control chars, enforce 5 MB / 5,000-event limits, and validate `URL:` properties (`http`/`https` only). |
| **ICS Proxy SSRF Guard** | `server/icsProxy.mjs` allows only `GET`, validates IPv4/IPv6 addresses via `node:net` (blocking loopback, RFC1918, CGNAT, IMDS `169.254.169.254`, IPv4-mapped hex IPv6, `fe80::/10`, `fc00::/7`, NAT64) before and after DNS lookup, re-validates manual redirects (max 3), validates upstream `Content-Type` (`text/calendar` / `text/plain`), enforces streaming 5 MB limit + 10 s timeout, and applies in-memory rate limiting (20 req/min/IP) plus Nginx `limit_req`. |
| **Container & Supply Chain** | Multi-stage `node:26-alpine` → `nginx:1.31-alpine` running non-root (`USER nginx` on `:8080`, `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, `/tmp` tmpfs), non-root `node` ICS sidecar (`read_only: true`, `cap_drop: [ALL]`), hardened `.dockerignore` and `.gitignore`, Dependabot weekly grouped updates, Gitleaks secret scanning + blocking Trivy `CRITICAL`/`HIGH` image scans in CI, and `0` known `npm audit` vulnerabilities. |

> **Scope note:** Because authentication and storage are client-side, Loom is designed for personal single-device use, demos, and self-hosted personal deployments rather than a public multi-tenant service. Always terminate HTTPS (e.g., via `deployment/Caddyfile` or Certbot) when hosting publicly.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd + K` / `Ctrl + K` | Open Command Palette (navigation, rituals, Pomodoro, Weekly Review, Quick Capture, Loom Assistant) |
| `Cmd + J` / `Ctrl + J` | Open Global Quick Capture (local date/time/`#area`/mood parser) |
| `Cmd + Z` / `Ctrl + Z` | Undo latest toast action (moving/deleting events, completing habits, archiving/deleting notes, AI actions) |
| `G` then `T` | Go to **Today** |
| `G` then `C` | Go to **Calendar** |
| `G` then `J` | Go to **Journal** |
| `G` then `I` | Go to **Insights** |
| `G` then `G` | Go to **Goals** |
| `G` then `A` | Open **Loom Assistant** drawer |
| `M` | Quick Mood Check-in |
| `Esc` | Close active modal, drawer, or assistant panel |

---

## Quick Start (Reviewers & Developers)

### Prerequisites
- **Node.js** `>= 26` (see `.node-version`) and **npm**

### Local Development

```bash
# 1. Clone the repository
git clone https://github.com/Chrisztopher-dot/CalendarApp.git
cd CalendarApp

# 2. Install dependencies
npm install

# 3. Start the dev server (bound strictly to 127.0.0.1:3000)
npm run dev
```

Open `http://127.0.0.1:3000` and click **Open Demo Mode Directly** (`demo@organizer.app`) — no API key required. Demo Mode comes pre-seeded with 15 days of correlated mood check-ins, energy-tagged events (including an overloaded day), morning Pomodoro sessions, daily habits with streaks, goals, Markdown notes, and PNG photos so every module works immediately.

### Docker & AWS EC2 Deployment

```bash
docker compose up -d --build
```

Multi-stage `node:26-alpine` → non-root `nginx:1.31-alpine` (`:8080`, `read_only: true`, `cap_drop: [ALL]`, `no-new-privileges:true`, `/health` check) + SSRF-hardened `ics-proxy` sidecar (non-root `node` user, `read_only: true`, `cap_drop: [ALL]`, `/healthz` check, `.dockerignore`). See [deployment/](deployment/) (including [deployment/AWS_DEPLOYMENT_GUIDE.md](deployment/AWS_DEPLOYMENT_GUIDE.md) and [deployment/Caddyfile](deployment/Caddyfile)) for TLS/HSTS termination and EC2 deployment.

---

## Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server with `/api/ics-proxy` middleware |
| `npm run build` | Build production bundle into `dist/` (injects strict CSP meta tag) |
| `npm run build:analyze` | Build bundle and generate interactive treemap at `dist/stats.html` |
| `npm run lint` | Run static security + 8-language i18n parity linter (742 keys) + ESLint 10 |
| `npm run typecheck` | Run **strict** TypeScript checking (`tsc --noEmit`, `strict: true`) across types, utils & core services |
| `npm test` | Run `node --test` suite (**18** tests) **and** Vitest suite (**30** tests) |
| `npm run test:vitest` | Run Vitest tests (`tests/loom.vitest.mjs`) |
| `npm run test:e2e` | Run 3 Playwright Chromium E2E specs (Journal preview, `@axe-core/playwright` A11y audit, full Demo Mode flow) against `vite preview` |
| `npm run test:e2e:demo` | Record the critical Demo Mode Playwright flow (video + screenshots in `docs/assets/`) |

---

## Project Structure

```text
.
├── .agents/
│   ├── rules/loom-guidelines.md     # Project rules: local-first, CSP, HITL, design & verification
│   └── workflows/verify-and-pr.md   # Reusable PR/quality verification checklist
├── .dockerignore                    # Excludes .git, .agents, .env*, keys, MCP secrets & tests
├── .github/
│   ├── dependabot.yml               # Weekly grouped updates (npm, docker, github-actions)
│   └── workflows/ci.yml             # CI: lint, strict typecheck, tests, build, E2E, Docker + Trivy + Gitleaks
├── .gitignore                       # Ignores env variants, agent caches, MCP tokens, *.pem/*.key/*.p12 & reports
├── .node-version                    # Node.js 26 version pin
├── Dockerfile                       # Multi-stage node:26-alpine → non-root nginx:1.31-alpine (:8080)
├── docker-compose.yml               # Hardened Loom SPA (:8080) + SSRF-guarded ics-proxy sidecar
├── nginx.conf                       # Hardened Nginx config (CSP, gzip, /health, /api/ics-proxy, SPA fallback)
├── playwright.config.js             # Playwright E2E config (vite preview on :4173, LOOM_RECORD_DEMO=1 video)
├── vitest.config.js                 # Vitest configuration
├── public/
│   ├── favicon.svg                  # Monochrome + sage woven Loom emblem
│   ├── icons/                       # Anti-aliased PNG icons (180, 192, 512, maskable)
│   ├── manifest.webmanifest         # PWA manifest (Loom, #0e0e10)
│   └── sw.js                        # Offline service worker (loom-v2, /api/ bypass, opt-in updates & VAPID push hook)
├── server/
│   └── icsProxy.mjs                 # SSRF/DNS/Content-Type/rate-limit hardened proxy
├── tests/
│   ├── lifeatlas.test.mjs           # 18 tests: SSRF, ICS, storage, crypto & gzip
│   ├── loom.vitest.mjs              # 30 tests: Energy, Analytics, Rituals, AI, Quick Capture, Chords, Security, Edge Cases & Audit
│   └── e2e/smoke.spec.mjs           # 3 Playwright specs: Journal preview, axe-core A11y audit & full Demo Mode flow
├── src/
│   ├── components/
│   │   ├── assistant/               # LoomAssistantPanel (5 toggles, HITL Action Cards)
│   │   ├── auth/                    # Login, registration & password reset
│   │   ├── calendar/                # Month, Week, Day views & Energy Budget bar
│   │   ├── common/                  # LoomLogo, LanguageSwitcher, CommandPalette, QuickCaptureModal, FocusTimer (Zen), useFocusTrap, Markdown
│   │   ├── dashboard/               # EnergyBudgetBar, OnThisDayCard
│   │   ├── goals/                   # GoalsHubView, GoalsView & GoalModal
│   │   ├── habits/                  # Daily habits & streak tracking (with Undo)
│   │   ├── insights/                # InsightsHubView (Analytics + Mood History)
│   │   ├── journal/                 # JournalHubView (Notes, Time Capsules & Media Gallery)
│   │   ├── layout/                  # 3-pane WorkspaceShell, LeftRail, RightInspector, MobileBottomNav & NotificationBell
│   │   ├── media/                   # Media gallery, compression & lightbox viewer
│   │   ├── mood/                    # Mood tracker & tactile 3×/day check-in modal
│   │   ├── notes/                   # Markdown journal, Write/Preview & Archive w/ Undo
│   │   ├── rituals/                 # RitualModeModal (Morning/Evening) & WeeklyReviewModal
│   │   ├── sections/                # Customizable Life Areas hub
│   │   ├── settings/                # Account, Solar City, Energy Cap, BYOK AI & Encrypted Backups
│   │   ├── stats/                   # Mood Curve (with ticks), OnDeviceInsightsCard & Heatmap
│   │   └── today/                   # Focused 3-tier TodayView (timeline + Now line)
│   ├── services/
│   │   ├── contextBuilder.ts        # Typed, strictly opt-in AI context builder
│   │   ├── aiAssistant.ts           # Provider/Adapter AI engine + strict action validator
│   │   ├── quickCaptureParser.ts    # Deterministic local date/time/#area/mood parser
│   │   ├── shortcuts.ts             # Testable G+<key> chord shortcut handler
│   │   ├── ambientAudio.ts          # Zero-asset Web Audio API generator (soft rain / brown noise)
│   │   ├── localSearch.ts           # Deterministic local full-text search across notes/moods/events/goals
│   │   ├── computeWorkerClient.ts   # Promise-based Web Worker client w/ graceful fallback
│   │   ├── analyticsEngine.ts       # Deterministic On-Device Correlation Engine
│   │   ├── energyBudget.ts          # Daily & weekly Energy Budget calculator
│   │   ├── ritualUtils.ts           # Morning Brief, Evening Shutdown & Weekly Review helpers
│   │   ├── idbStorage.js            # loom_db IndexedDB + legacy lifeatlas_db migration
│   │   ├── storage.js               # Immutable CRUD, BroadcastChannel & backup schema validation
│   │   ├── auth.js                  # Salted PBKDF2-SHA256 local auth
│   │   ├── cryptoBackup.js          # AES-GCM-256 (schemaVersion 2) + native gzip backups
│   │   ├── syncAdapter.js           # E2E-encrypted cloud sync adapter
│   │   ├── icsUtils.js              # RFC 5545 .ics export/import (control-char & URL sanitized)
│   │   ├── mediaUtils.js            # Client-side WebP/JPEG compression
│   │   └── reminderUtils.js         # Smart daily reminders & Web Notifications
│   ├── theme/ThemeContext.jsx       # Dark/Light theme + Nordic solar phase & ambient tint
│   ├── workers/
│   │   └── computeWorker.ts         # Dedicated Web Worker (analytics, PBKDF2/AES-GCM, heavy .ics)
│   ├── i18n/                        # 8 languages (sv/en eager, 6 lazy-loaded on demand — 742 keys each)
│   └── types/loom.d.ts              # Shared strict TypeScript definitions (events, rituals, AI actions, backups)
├── deployment/                      # Non-root Dockerfile, Compose, Nginx, security headers, Caddy & EC2
└── docs/
    ├── adr/                         # Architecture Decision Records (0001–0004)
    └── assets/                      # Demo Mode screenshots generated by npm run test:e2e:demo
```

---

<div align="center">

<sub>**Loom** — Time, habits & reflection — woven locally.</sub>

</div>
