<div align="center">

# Loom

### Local-first personal OS — Calendar, habits & reflection

A quiet-luxury, privacy-first personal operating system built with **React 19**, **Vite 8**, **Tailwind CSS 4**, and **IndexedDB** — weaving scheduling, energy budgeting, mood analytics, daily rituals, and optional BYOK AI into one fast, offline-ready web app.

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-38bdf8?style=flat-square&logo=react&logoColor=0b1120" />
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind-4-0ea5e9?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img alt="PWA Ready" src="https://img.shields.io/badge/PWA-loom--v1-6366f1?style=flat-square&logo=pwa&logoColor=white" />
  <img alt="Local-First" src="https://img.shields.io/badge/Storage-IndexedDB-10b981?style=flat-square" />
  <img alt="8 Languages" src="https://img.shields.io/badge/i18n-SV_%7C_EN_%7C_DE_%7C_ES_%7C_FR_%7C_NO_%7C_DA_%7C_FI-f59e0b?style=flat-square" />
  <img alt="Docker" src="https://img.shields.io/badge/Deploy-Docker_%2F_EC2-2496ED?style=flat-square&logo=docker&logoColor=white" />
</p>

<p>
  <a href="#-highlights">Highlights</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-security">Security</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-commands">Commands</a> •
  <a href="#-project-structure">Structure</a>
</p>

</div>

---

## ✨ Highlights

| Area | What Makes Loom Stand Out |
| :--- | :--- |
| **Quiet Luxury Design System** | Refined obsidian dark & warm parchment light modes using semantic Tailwind CSS 4 tokens, hairline `1px` borders, restrained glassmorphism (strictly on modals, Command Palette, floating mobile bar & Assistant), native **View Transitions API**, and **Dynamic Solar Ambient Tint** driven by real Nordic sunrise/sunset times (*Stockholm, Göteborg, Malmö, Umeå*). |
| **Asymmetric Bento Dashboard** | Responsive 12-column bento layout showcasing Today's Summary & Solar Times, **Energy Budget**, 3× Daily Mood Check-ins, Daily Focus Intention, Active Goals, Habits & Streaks, interactive **Mood Curve** (with event & habit-streak tick marks), and **On This Day / Time Capsules**. |
| **Energy-Based Scheduling** | Aggregates event `energy` tags (`draining` / `neutral` / `energizing`) weighted by duration into daily and weekly capacity meters across Dashboard and Calendar, subtly flagging overloaded days. |
| **On-Device Correlation Engine** | Zero-network deterministic analytics (`src/services/analyticsEngine.js`) surfacing real patterns from IndexedDB — tag → evening mood lift, best 2.5h **Pomodoro completion window**, energy overload impact, and habit consistency boost. |
| **Ritual Mode & Weekly Review** | Distraction-free **Morning Brief** (solar times, top 3 events, focus intention, quick mood) & **Evening Shutdown** (remaining habits, voice/text note, 1-click rollover to tomorrow), plus a 3-step **Weekly Review Wizard** exporting formatted Markdown straight into Journal/Notes. |
| **Loom Assistant (BYOK + Local)** | Strict Provider/Adapter pattern (`src/services/aiAssistant.js`) running zero-cost **Local Demo Mode** by default for reviewers/employers, with optional **BYOK** support (**Gemini** or **OpenAI-compatible / Ollama**). Opt-in context toggles and allowlisted action cards (*Create Event*, *Start 25m Pomodoro*, *Save to Journal*). |
| **Multilingual & Nordic Calendar** | Complete **8-language** localization (`SV`, `EN`, `DE`, `ES`, `FR`, `NO`, `DA`, `FI`) with **713 symmetric keys** per language, native `date-fns` & BCP-47 speech recognition locales, Month/Week/Day views, drag-and-drop rescheduling with Undo, recurring events, Swedish holidays/name days (`sv`), US Holidays (`en`), and solar times. |
| **Offline PWA & Encrypted Backups** | Service worker (`loom-v1`, Web Push-ready), custom anti-aliased woven Loom icons, **IndexedDB** (`loom_db`) with seamless migration from legacy `lifeatlas_db` keys, gzip `.json.gz`, and **AES-GCM-256** encrypted backups. |

---

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph Client["Browser / PWA (React 19 + Vite 8 + Tailwind 4)"]
    UI["Quiet Luxury UI\n(Bento • View Transitions • Solar Tint)"]
    Engines["On-Device Engines\n(Energy Budget • Analytics • Rituals)"]
    AI["Loom Assistant Adapter\n(Local Fallback • Opt-in Context)"]
    Auth["Web Crypto API\n(PBKDF2-SHA256 + AES-GCM-256)"]
    Store["IndexedDB (loom_db)\n+ localStorage Mirror & BroadcastChannel"]
    SW["Service Worker\n(loom-v1)"]
  end

  subgraph Proxy["SSRF-Hardened Sidecar (server/icsProxy.mjs)"]
    ICS["/api/ics-proxy\n(IPv4/IPv6 + DNS + 5MB Stream Cap)"]
  end

  subgraph Optional["Optional External Providers"]
    BYOK["BYOK AI Endpoint\n(Gemini / OpenAI / Local Ollama)"]
    Feeds["External .ics Feeds"]
  end

  subgraph Deploy["Production (Docker / EC2)"]
    Nginx["nginx:alpine\nGzip + Rate Limit + CSP"]
  end

  UI --> Engines
  UI --> AI
  UI --> Auth
  UI --> Store
  UI --> SW
  AI -. "Only if user adds API key" .-> BYOK
  UI -- "External Calendars" --> ICS
  ICS --> Feeds
  Nginx --> Client
  Nginx --> ICS
```

---

## Security

| Layer | Protection |
| :--- | :--- |
| **Local-First Storage** | User data lives strictly on-device in **IndexedDB** (`loom_db`, partitioned per email) with seamless read/migration from legacy `lifeatlas_db` and `lifeatlas_*` keys. Zero mandatory backend or tracking. |
| **BYOK AI Privacy** | Optional Gemini / OpenAI-compatible (or free local Ollama) API keys are stored solely inside a dedicated IndexedDB record (`loom_ai_config`) — never in `localStorage`, never included in backups/exports, never sent to `/api/ics-proxy`, never logged, and resettable via a 1-click **Clear Key** button in Settings. Default **Local Demo Mode** makes zero network requests. |
| **Prompt Injection & HITL** | LLM outputs and imported data are treated as untrusted. `validateProposedActions()` enforces strict schema validation (dates, times, enums, integer mood scores, known `eventId` checks, prototype-pollution guard), and every mutating Action Card requires explicit **Confirm / Apply** (with `Cmd/Ctrl + Z` Undo). |
| **XSS & CSP Hardening** | Markdown renders strictly as React elements (zero `dangerouslySetInnerHTML`), blocks `![alt](url)` image embedding, and validates links via `sanitizeMarkdownUrl()` (`http`/`https` only, no credentials, `rel="noopener noreferrer nofollow"`). Production builds inject a strict `<meta http-equiv="Content-Security-Policy">` tag (`vite.config.js`), paired with HTTP CSP, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(self), geolocation=()`, `X-Content-Type-Options: nosniff`, `COOP`, and `CORP` in `deployment/security-headers.conf`. |
| **Authentication & Backups** | Client-side **PBKDF2-SHA256** (310,000 iterations, random 16-byte salt, constant-time compare), rate-limited login, 30-day session expiry, and optional **AES-GCM-256** passphrase-encrypted backups (`schemaVersion: 2`, fresh random 16-byte salt & 12-byte IV, ≥ 100,000 PBKDF2 iterations enforced, non-leaking decryption errors) plus gzip (50 MB decompressed safety cap). |
| **Upload & `.ics` Hardening** | Image uploads restricted to `PNG`, `JPEG`, `WebP`, and `GIF` (max 15 MB; SVG rejected). `.ics` imports strip ASCII control chars, enforce 5 MB / 5,000-event limits, and validate `URL:` properties (`http`/`https` only). |
| **ICS Proxy SSRF Guard** | `server/icsProxy.mjs` validates IPv4/IPv6 addresses via `node:net` (blocking loopback, RFC1918, CGNAT, IMDS `169.254.169.254`, IPv4-mapped hex IPv6, `fe80::/10`, `fc00::/7`, NAT64) before and after DNS lookup, re-validates manual redirects (max 3), validates upstream `Content-Type` (`text/calendar` / `text/plain`), enforces streaming 5 MB limit + 10 s timeout, and applies in-memory rate limiting (20 req/min/IP) plus Nginx `limit_req`. |
| **Container & Supply Chain** | Multi-stage `node:26-alpine` → `nginxinc/nginx-unprivileged:alpine` running non-root (`USER nginx` on `:8080`, `no-new-privileges:true`), non-root `node` ICS sidecar, hardened `.dockerignore` and `.gitignore`, and `0` known `npm audit` vulnerabilities. |

> **Scope note:** Because authentication and storage are client-side, Loom is designed for personal single-device use, demos, and self-hosted personal deployments rather than a public multi-tenant service. Always terminate HTTPS (e.g., via `deployment/Caddyfile` or Certbot) when hosting publicly.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd + K` / `Ctrl + K` | Open Command Palette (navigation, rituals, Pomodoro, Weekly Review, Loom Assistant) |
| `Cmd + J` / `Ctrl + J` | Open Global Quick Capture (local date/time/`#area`/mood parser) |
| `Cmd + Z` / `Ctrl + Z` | Undo latest toast action (events, habits, notes, AI actions) |
| `G` then `T` / `C` / `J` / `I` / `G` | Navigate to **Today**, **Calendar**, **Journal**, **Insights**, **Goals** |
| `G` then `A` | Open **Loom Assistant** drawer |
| `M` | Quick Mood Check-in |
| `Esc` | Close active modal, drawer, or assistant panel |

---

## 🚀 Quick Start (Reviewers & Developers)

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

Open `http://127.0.0.1:3000` and click **Open Demo Mode Directly** (`demo@organizer.app`) — no API key required. Demo Mode comes pre-seeded with 15 days of correlated mood check-ins, energy-tagged events (including an overloaded day), morning Pomodoro sessions, daily habits with streaks, goals, Markdown notes, and PNG photos so every feature works immediately.

### Docker & AWS EC2 Deployment

```bash
cd deployment
docker compose up -d --build
```

Multi-stage `node:26-alpine` → `nginx:alpine` + SSRF-hardened `ics-proxy` sidecar (non-root `node` user, `no-new-privileges:true`, healthchecks). See [deployment/AWS_DEPLOYMENT_GUIDE.md](deployment/AWS_DEPLOYMENT_GUIDE.md) and [deployment/Caddyfile](deployment/Caddyfile) for HTTPS setup.

---

## 🛠️ Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server with `/api/ics-proxy` middleware |
| `npm run build` | Build production bundle into `dist/` |
| `npm run lint` | Run static security/i18n parity linter + ESLint 10 |
| `npm run typecheck` | Run TypeScript checking (`tsc --noEmit`) across types, utils & core engines |
| `npm test` | Run existing `node --test` security/storage suite **and** Vitest suite |
| `npm run test:vitest` | Run Vitest tests (`tests/loom.vitest.mjs`) for analytics, energy, rituals & AI adapter |

---

## 📂 Project Structure

```text
.
├── .github/workflows/ci.yml         # CI: lint, typecheck, node:test + Vitest & build
├── .node-version                    # Node.js 26 version pin
├── vitest.config.js                 # Vitest configuration
├── public/
│   ├── favicon.svg                  # Woven Loom emblem
│   ├── icons/                       # Anti-aliased PNG icons (180, 192, 512, maskable)
│   ├── manifest.webmanifest         # PWA manifest (Loom)
│   └── sw.js                        # Offline service worker (loom-v1, Web Push hooks)
├── server/
│   └── icsProxy.mjs                 # SSRF/DNS-hardened /api/ics-proxy sidecar
├── tests/
│   ├── lifeatlas.test.mjs           # Security, SSRF, ICS, storage, crypto & gzip tests
│   ├── loom.vitest.mjs              # Vitest: Energy Budget, Correlation Engine, Rituals & AI
│   └── e2e/smoke.spec.mjs           # Playwright smoke test spec
├── src/
│   ├── components/
│   │   ├── assistant/               # LoomAssistantPanel (BYOK + Local Demo Mode)
│   │   ├── auth/                    # Login, registration & password reset
│   │   ├── calendar/                # Month, Week, Day views & Energy Budget bar
│   │   ├── common/                  # LoomLogo, ViewTransition, CommandPalette, FocusTimer, Markdown
│   │   ├── dashboard/               # Asymmetric Bento Dashboard, SolarAmbientLayer, EnergyBudgetBar
│   │   ├── goals/                   # Goals view & modal
│   │   ├── habits/                  # Daily habits & streak tracking
│   │   ├── layout/                  # Navbar, MobileBottomNav & NotificationBell
│   │   ├── media/                   # Media gallery, compression & lightbox viewer
│   │   ├── mood/                    # Mood tracker & tactile 3×/day check-in modal
│   │   ├── notes/                   # Markdown journal & Write/Preview editor
│   │   ├── rituals/                 # RitualModeModal (Morning/Evening) & WeeklyReviewModal
│   │   ├── sections/                # Customizable Life Areas hub
│   │   ├── settings/                # Account, Solar City, Energy Cap, BYOK AI & Encrypted Backups
│   │   └── stats/                   # Mood Curve (with ticks), OnDeviceInsightsCard & Heatmap
│   ├── services/
│   │   ├── aiAssistant.js           # Provider/Adapter AI engine (Local / Gemini / OpenAI)
│   │   ├── analyticsEngine.js       # Deterministic On-Device Correlation Engine
│   │   ├── energyBudget.js          # Daily & weekly Energy Budget calculator
│   │   ├── ritualUtils.js           # Morning Brief, Evening Shutdown & Weekly Review helpers
│   │   ├── idbStorage.js            # loom_db IndexedDB + legacy lifeatlas_db migration
│   │   ├── storage.js               # Immutable CRUD, BroadcastChannel & backup sanitization
│   │   ├── auth.js                  # Salted PBKDF2-SHA256 local auth
│   │   ├── cryptoBackup.js          # AES-GCM-256 + native gzip backups
│   │   ├── syncAdapter.js           # E2E-encrypted cloud sync adapter
│   │   ├── icsUtils.js              # RFC 5545 .ics export/import (UTC->local conversion)
│   │   ├── mediaUtils.js            # Client-side WebP/JPEG compression
│   │   └── reminderUtils.js         # Smart daily reminders & Web Notifications
│   ├── theme/ThemeContext.jsx       # Dark/Light theme + Nordic solar phase & ambient tint
│   ├── i18n/                        # 8-language localization (SV, EN, DE, ES, FR, NO, DA, FI)
│   └── types/loom.d.ts              # Shared TypeScript definitions
└── deployment/                      # Dockerfile, Compose, Nginx, security headers, Caddy & EC2
```

---

<div align="center">

<sub>**Loom** — Local-first personal OS. Quietly crafted for clarity, privacy, and resilience.</sub>

</div>
