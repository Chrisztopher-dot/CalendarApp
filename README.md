<div align="center">

# 🧭 LifeAtlas

### Personal Calendar, Mood Tracker, Habits & Journal

A privacy-first, local-only life organizer built with **React 19**, **Vite 8**, and **Tailwind CSS 4** — combining scheduling, emotional well-being, daily habits, long-term goals, and reflection in one fast web app.

<p>
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0f172a" />
  <img alt="Vite 8" src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img alt="PWA Ready" src="https://img.shields.io/badge/PWA-Ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white" />
  <img alt="Local-First" src="https://img.shields.io/badge/Storage-Local--First-10b981?style=flat-square" />
  <img alt="Bilingual SV/EN" src="https://img.shields.io/badge/i18n-SV_%7C_EN-f59e0b?style=flat-square" />
  <img alt="Docker" src="https://img.shields.io/badge/Deploy-Docker_%2F_EC2-2496ED?style=flat-square&logo=docker&logoColor=white" />
</p>

<p>
  <a href="#-overview">Overview</a> •
  <a href="#-capabilities">Capabilities</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-security--privacy">Security</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-commands">Commands</a> •
  <a href="#-project-structure">Structure</a>
</p>

</div>

---

## ✨ Overview

| Area | Details |
| :--- | :--- |
| **Experience** | At-a-glance dashboard (*Översikt*), **Light / Dark theme** with semantic CSS tokens, mobile bottom navigation bar, reduced-motion-safe transitions, Command Palette (`Cmd/Ctrl + K`), print-friendly calendar styles, and **1-click Demo Mode** |
| **Localization** | Complete **Swedish & English** UI (`sv-SE` / `en-US`), including Nordic calendar extras for Sweden and US holidays in English mode |
| **Well-Being & Focus** | **3×/day mood check-ins** (customizable reminder hours + optional browser notifications), voice-to-text journaling, interactive **Mood Curve**, **Heatmap & Wrapped** insights, and a **Pomodoro Focus Timer** |
| **Storage & Sync** | **Zero backend required** — **IndexedDB**-backed storage (with automatic `localStorage` migration, in-memory cache & quota meter), cross-tab sync (`BroadcastChannel` + `storage`), `.ics` import/export & feeds, and passphrase-encrypted **AES-GCM-256** backups |
| **Offline & Install** | **PWA-ready** with `manifest.webmanifest`, crisp PNG icons (`192×192`, `512×512`, maskable & `apple-touch-icon`), and offline service worker (`lifeatlas-v3`, Web Push-ready) |

---

## 🧩 Capabilities

| Module | What It Does |
| :--- | :--- |
| **🏠 Dashboard (*Översikt*)** | Today's calendar summary, upcoming events, active goals, interactive **Mood Curve**, **Daily Habits & Streaks**, and **On This Day & Time Capsules** (including locked **Future-Self Letters**). |
| **📅 Bilingual & Nordic Calendar** | **Month, Week, and Day** views with drag-and-drop rescheduling (plus undo), recurring events, life-area filters, energy tags, and print styles. Includes **365-day Swedish Name Days**, *Röda dagar*, *Aftnar*, *Flaggdagar*, *Klämdagar*, ISO week numbers, **solar times** (Stockholm, Göteborg, Malmö, Umeå), and **US Holidays** in English locale. |
| **🔗 ICS Sync & Feeds** | Import/export `.ics` files and subscribe to external calendar feeds (powered in both dev and Docker Compose production by the shared SSRF-hardened `server/icsProxy.mjs` proxy). |
| **😊 3× Daily Mood & Voice Journal** | **Morning ☀️, Afternoon 🌤️, and Evening 🌙** check-ins with 5 mood levels, multi-tag activity tracking (*Workout, Friends, Food, Rest, Socialize, Work, Family, Outdoors, Reading, Gaming, Creative*), and **Web Speech API** voice-to-text (`sv-SE` / `en-US`). |
| **📊 Analytics & Insights** | Smooth Bezier SVG **Mood Curve** — click any day to open the slide-over **Day Detail Drawer** with that day's moods, events, goals, notes, and photos. Plus **Mood Heatmap & Wrapped Insights** for long-term trends and energizing activities. |
| **🎯 Goals, Life Areas & Focus** | **Yearly, Monthly, and Weekly** goals with milestones and calendar time-blocking, a customizable **Life Areas Hub** (*Work, Health, Activities, Hobbies, Production*), and a **Pomodoro Focus Timer** (25m / 5m) that logs completed sessions to your calendar. |
| **📝 Notes & Media Gallery** | **Markdown Notes & Journal** with **Write / Preview tabs**, formatting toolbar, and `Cmd/Ctrl + Enter` save (headings, bold, italic, strikethrough, inline code, safe links, blockquotes, horizontal rules, bullet/numbered lists, and `- [ ]` task checklists). **Media Gallery** with automatic client-side canvas compression, IndexedDB capacity, lightbox viewer, download, and delete. |
| **⚡ Productivity & UX** | **Command Palette** (`Cmd/Ctrl + K`), **Notification Bell** with customizable check-in hours and optional **Web Notifications API** alerts, **Mobile Bottom Navigation Bar** with quick check-in button, quick mood shortcut (`M`), light/dark toggle, lazy-loaded views, and cross-tab sync. |

---

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph Client["Browser / PWA (React 19 + Vite 8)"]
    UI["Adaptive UI\n(SV / EN • Light / Dark • Lazy Views)"]
    Auth["Web Crypto API\n(PBKDF2 + AES-GCM-256)"]
    Store["IndexedDB + localStorage\nMirror & BroadcastChannel"]
    SW["Service Worker\n(lifeatlas-v3)"]
    WebAPI["Web Speech, Canvas &\nNotifications APIs"]
  end

  subgraph Proxy["Shared Proxy (server/icsProxy.mjs)"]
    ICS["/api/ics-proxy\n(SSRF + DNS Guard)"]
  end

  subgraph Deploy["Production (Docker / EC2)"]
    Nginx["nginx:alpine\nGzip + CSP Headers"]
  end

  UI --> Auth
  UI --> Store
  UI --> SW
  UI --> WebAPI
  UI -- "External Feeds (Dev & Prod)" --> ICS
  ICS --> Feeds["External .ics\nCalendar Feeds"]
  Nginx --> Client
  Nginx --> ICS
```

---

## 🔐 Security & Privacy

| Layer | Protection |
| :--- | :--- |
| **Local Storage** | All user data stays on your device, partitioned per account under `organizerData_<email>` in **IndexedDB** (with automatic `localStorage` migration and mirror fallback). |
| **Authentication** | Passwords hashed client-side with **salted PBKDF2-SHA256** (310,000 iterations, random 16-byte salt, constant-time verification), transparent migration of legacy hashes, progressive login rate limiting, generic auth errors, and 30-day session expiry. |
| **Account Controls** | Password visibility toggles, confirm-password checks, password-manager `autoComplete` hints, and an in-app **Account & Security Modal** with customizable reminder hours, browser notification opt-in, live IndexedDB storage meter, password change, and full account/data deletion. |
| **Encrypted Backups** | Export/import full data (including habits and calendar feeds) as plain JSON, **gzip-compressed `.json.gz`** (native `CompressionStream`, 50 MB decompressed safety cap), or **AES-GCM-256 passphrase-encrypted** backups (310,000-iteration PBKDF2-SHA256, min 8-char passphrase). Imports are sanitized against prototype pollution and unsafe URL schemes. |
| **Upload Hardening** | Image uploads restricted to `PNG`, `JPEG`, `WebP`, and `GIF` (**max 15 MB**) with SVG/script URLs rejected; `.ics` parsing enforces size and event-count caps. |
| **ICS Proxy (Dev & Prod)** | `server/icsProxy.mjs` blocks private, link-local, CGNAT, and IPv6-mapped SSRF targets, verifies resolved DNS records against internal IPs, validates redirects (max 3), and enforces timeouts (10 s) and size caps (5 MB). |
| **Deployment Headers** | Nginx serves immutable cached assets, `no-cache` on `sw.js`/`index.html`, Gzip, rate limiting on `/api/ics-proxy`, healthchecks, and reusable hardened `CSP` (`font-src 'self'`, `connect-src 'self'`), `COOP`, `CORP`, and `Permissions-Policy` headers across all location blocks (`deployment/security-headers.conf`). |
| **Offline Fonts & Audit** | `Plus Jakarta Sans` is self-hosted locally via `@fontsource/plus-jakarta-sans` (zero third-party font/CDN requests), Vite dev binds strictly to `127.0.0.1`, and `npm audit` reports **0 vulnerabilities**. |

> **Note:** Because authentication and storage live in browser `localStorage`, LifeAtlas is designed for personal single-device use or self-hosted personal/demo instances rather than a public multi-tenant service.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd + K` / `Ctrl + K` | Open Command Palette |
| `M` | Open Quick Mood Check-in |
| `Esc` | Close active modal or palette |

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** `>= 26` (Node 26 LTS recommended) and **npm**

### Local Development

```bash
# 1. Clone the repository
git clone https://github.com/Chrisztopher-dot/CalendarApp.git
cd CalendarApp

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Open `http://localhost:3000` in your browser and click **Demo Mode** (`demo@organizer.app`) or create a local account to explore right away.

### Deployment (Docker & AWS EC2)

LifeAtlas ships with a multi-stage Docker build (`node:26-alpine` → `nginx:alpine`) ready for an **AWS EC2 Free Tier** instance (`t3.micro` / `t4g.nano`) or any Docker host:

```bash
cd deployment
docker compose up -d --build
```

The app will be served on **Port 80** (`http://<your-server-ip>`). For full provisioning, security groups, and HTTPS instructions, see [deployment/AWS_DEPLOYMENT_GUIDE.md](deployment/AWS_DEPLOYMENT_GUIDE.md).

---

## 🛠️ Commands

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start the Vite development server (includes `/api/ics-proxy` middleware) |
| `npm run build` | Build the code-split static production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run static security/i18n checks + ESLint (`eslint .`) |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) across types, utils & core services |
| `npm test` | Run zero-dependency unit tests (`node --test tests/*.test.mjs`) |

---

## 📂 Project Structure

```text
.
├── .github/workflows/ci.yml         # CI: lint, typecheck, unit tests & production build
├── .node-version                    # Node.js 26 version pin
├── eslint.config.js                 # ESLint 10 flat config (browser, SW & Node)
├── tsconfig.json                    # Gradual TypeScript checking (tsc --noEmit)
├── public/
│   ├── data/swedish_namedays.json   # 365-day Swedish name day dataset
│   ├── icons/                       # PWA PNG icons (192, 512, maskable, apple-touch-icon)
│   ├── favicon.svg
│   ├── manifest.webmanifest         # PWA manifest
│   └── sw.js                        # Offline service worker (lifeatlas-v3, Web Push hooks)
├── scripts/
│   └── lint.mjs                     # Zero-dependency security & i18n parity linter
├── server/
│   └── icsProxy.mjs                 # Shared SSRF/DNS-hardened /api/ics-proxy handler & sidecar
├── tests/
│   ├── e2e/smoke.spec.mjs           # Ready-to-run Playwright smoke test spec
│   └── lifeatlas.test.mjs           # Unit tests (SSRF, ICS, storage, crypto, gzip, sync)
├── src/
│   ├── components/
│   │   ├── auth/                    # Login, registration & password reset
│   │   ├── calendar/                # Month, Week, Day views & Event modal
│   │   ├── common/                  # Command Palette, Focus Timer, Markdown, ErrorBoundary, Toasts
│   │   ├── dashboard/               # DashboardView, DashboardHero, DashboardMetricTiles & OnThisDay
│   │   ├── goals/                   # Goals view & modal
│   │   ├── habits/                  # Daily habits & streak tracking
│   │   ├── layout/                  # Navbar, MobileBottomNav & Notification Bell
│   │   ├── media/                   # Media gallery, upload & lightbox viewer
│   │   ├── mood/                    # Mood tracker & 3×/day check-in modal
│   │   ├── notes/                   # Markdown journal & Write/Preview toolbar editor
│   │   ├── sections/                # Customizable Life Areas hub
│   │   ├── settings/                # Account/security/reminders, gzip/encrypted Backup & ICS Sync
│   │   └── stats/                   # Mood Curve, Heatmap, Wrapped & Day Detail Drawer
│   ├── data/                        # Swedish/Nordic & US holidays, mood constants, demo data
│   ├── i18n/                        # Full Swedish & English localization (372 parity keys)
│   ├── services/                    # Auth, IndexedDB, AES-GCM/gzip, E2E sync adapter, ICS, reminders
│   ├── theme/                       # Light / Dark theme context
│   ├── types/                       # Shared TypeScript definitions (lifeatlas.d.ts)
│   └── utils/                       # Formatters & event recurrence helpers
└── deployment/
    ├── 00-ratelimit.conf            # Nginx rate-limit zone for /api/ics-proxy
    ├── Caddyfile                    # Optional Let's Encrypt HTTPS reverse-proxy template
    ├── CLOUD_SYNC.md                # Multi-device E2E sync & self-hosted fonts guide
    ├── Dockerfile                   # Multi-stage Node → Nginx build
    ├── docker-compose.yml           # Nginx + optional SSRF-hardened ics-proxy sidecar
    ├── nginx.conf                   # SPA routing, Gzip, rate-limited /api/ics-proxy & CSP
    ├── security-headers.conf        # Reusable security headers snippet included in all locations
    ├── ec2-user-data.sh
    └── AWS_DEPLOYMENT_GUIDE.md
```

---

<div align="center">

<sub>**LifeAtlas** — Your daily map to a better life. Local-first, privacy-respecting, and open to run anywhere.</sub>

</div>
