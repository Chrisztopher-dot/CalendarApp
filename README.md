<div align="center">

# 🧭 LifeAtlas

### Personal Calendar, Mood Tracker, Habits & Journal

A privacy-first, local-only life organizer built with **React 18**, **Vite 6**, and **Tailwind CSS 3** — combining scheduling, emotional well-being, daily habits, long-term goals, and reflection in one fast web app.

<p>
  <img alt="React 18" src="https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=0f172a" />
  <img alt="Vite 6" src="https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white" />
  <img alt="Tailwind CSS 3" src="https://img.shields.io/badge/Tailwind-3-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" />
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
| **Experience** | At-a-glance dashboard (*Översikt*), **Light / Dark theme**, Command Palette (`Cmd/Ctrl + K`), print-friendly calendar styles, and **1-click Demo Mode** |
| **Localization** | Complete **Swedish & English** UI (`sv-SE` / `en-US`), including Nordic calendar extras for Sweden and US holidays in English mode |
| **Well-Being & Focus** | **3×/day mood check-ins**, voice-to-text journaling, interactive **Mood Curve**, **Heatmap & Wrapped** insights, and a **Pomodoro Focus Timer** |
| **Storage & Sync** | **Zero backend required** — partitioned `localStorage` per account, cross-tab sync, `.ics` import/export & feeds, and passphrase-encrypted **AES-GCM-256** backups |
| **Offline & Install** | **PWA-ready** with `manifest.webmanifest` and offline service worker (`lifeatlas-v1`), installable on desktop and mobile |

---

## 🧩 Capabilities

| Module | What It Does |
| :--- | :--- |
| **🏠 Dashboard (*Översikt*)** | Today's calendar summary, upcoming events, active goals, interactive **Mood Curve**, **Daily Habits & Streaks**, and **On This Day & Time Capsules** (including locked **Future-Self Letters**). |
| **📅 Bilingual & Nordic Calendar** | **Month, Week, and Day** views with drag-and-drop rescheduling (plus undo), recurring events, life-area filters, energy tags, and print styles. Includes **365-day Swedish Name Days**, *Röda dagar*, *Aftnar*, *Flaggdagar*, *Klämdagar*, ISO week numbers, **solar times** (Stockholm, Göteborg, Malmö, Umeå), and **US Holidays** in English locale. |
| **🔗 ICS Sync & Feeds** | Import/export `.ics` files and subscribe to external calendar feeds (powered in development by the built-in `/api/ics-proxy` middleware). |
| **😊 3× Daily Mood & Voice Journal** | **Morning ☀️, Afternoon 🌤️, and Evening 🌙** check-ins with 5 mood levels, multi-tag activity tracking (*Workout, Friends, Food, Rest, Socialize, Work, Family, Outdoors, Reading, Gaming, Creative*), and **Web Speech API** voice-to-text (`sv-SE` / `en-US`). |
| **📊 Analytics & Insights** | Smooth Bezier SVG **Mood Curve** — click any day to open the slide-over **Day Detail Drawer** with that day's moods, events, goals, notes, and photos. Plus **Mood Heatmap & Wrapped Insights** for long-term trends and energizing activities. |
| **🎯 Goals, Life Areas & Focus** | **Yearly, Monthly, and Weekly** goals with milestones and calendar time-blocking, a customizable **Life Areas Hub** (*Work, Health, Activities, Hobbies, Production*), and a **Pomodoro Focus Timer** (25m / 5m) that logs completed sessions to your calendar. |
| **📝 Notes & Media Gallery** | **Markdown Notes & Journal** with life-area tags, date linking, and live search. **Media Gallery** with automatic client-side canvas compression (preventing `localStorage` overflow), lightbox viewer, download, and delete. |
| **⚡ Productivity & UX** | **Command Palette** (`Cmd/Ctrl + K`), **Notification Bell** for pending check-ins and overdue goals, quick mood shortcut (`M`), light/dark toggle, and cross-tab sync. |

---

## 🏗️ Architecture

```mermaid
flowchart LR
  subgraph Client["Browser / PWA (React 18 + Vite 6)"]
    UI["Adaptive UI\n(SV / EN • Light / Dark)"]
    Auth["Web Crypto API\n(PBKDF2 + AES-GCM-256)"]
    Store["Per-Account\nlocalStorage"]
    SW["Service Worker\n(lifeatlas-v1)"]
    WebAPI["Web Speech & Canvas\nAPIs"]
  end

  subgraph DevProxy["Dev Middleware (Vite)"]
    ICS["/api/ics-proxy\n(SSRF-Protected)"]
  end

  subgraph Deploy["Production (Docker / EC2)"]
    Nginx["nginx:alpine\nGzip + CSP Headers"]
  end

  UI --> Auth
  UI --> Store
  UI --> SW
  UI --> WebAPI
  UI -- "External Feeds (Dev)" --> ICS
  ICS --> Feeds["External .ics\nCalendar Feeds"]
  Nginx --> Client
```

---

## 🔐 Security & Privacy

| Layer | Protection |
| :--- | :--- |
| **Local Storage** | All user data stays on your device, partitioned per account under `localStorage["organizerData_<email>"]`. |
| **Authentication** | Passwords hashed client-side with **salted PBKDF2-SHA256** (310,000 iterations, random 16-byte salt, constant-time verification), transparent migration of legacy hashes, progressive login rate limiting, generic auth errors, and 30-day session expiry. |
| **Account Controls** | Password visibility toggles, confirm-password checks, password-manager `autoComplete` hints, and an in-app **Account & Security Modal** to change your password or permanently delete your local account and data. |
| **Encrypted Backups** | Export/import full data (including habits and calendar feeds) as plain JSON or **AES-GCM-256 passphrase-encrypted** backups (310,000-iteration PBKDF2-SHA256, min 8-char passphrase). Imports are capped at **10 MB** and sanitized against prototype pollution and unsafe URL schemes. |
| **Upload Hardening** | Image uploads restricted to `PNG`, `JPEG`, `WebP`, and `GIF` (**max 15 MB**) with SVG/script URLs rejected; `.ics` parsing enforces size and event-count caps. |
| **ICS Proxy (Dev)** | `/api/ics-proxy` blocks private, link-local, and IPv6-mapped SSRF targets, validates redirects (max 3), and enforces timeouts (10 s) and size caps (5 MB). |
| **Deployment Headers** | Nginx serves immutable cached assets, `no-cache` on `sw.js`/`index.html`, Gzip, healthchecks, and hardened `CSP`, `COOP`, `CORP`, and `Permissions-Policy` headers. |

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
- **Node.js** `>= 18` (Node 20 recommended) and **npm**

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

LifeAtlas ships with a multi-stage Docker build (`node:20-alpine` → `nginx:alpine`) ready for an **AWS EC2 Free Tier** instance (`t3.micro` / `t4g.nano`) or any Docker host:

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
| `npm run build` | Build the optimized static production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |

---

## 📂 Project Structure

```text
.
├── public/
│   ├── data/swedish_namedays.json   # 365-day Swedish name day dataset
│   ├── favicon.svg
│   ├── manifest.webmanifest         # PWA manifest
│   └── sw.js                        # Offline service worker (lifeatlas-v1)
├── src/
│   ├── components/
│   │   ├── auth/                    # Login, registration & password reset
│   │   ├── calendar/                # Month, Week, Day views & Event modal
│   │   ├── common/                  # Command Palette, Focus Timer, Markdown, ErrorBoundary, Toasts
│   │   ├── dashboard/               # Dashboard overview & On This Day / Time Capsules
│   │   ├── goals/                   # Goals view & modal
│   │   ├── habits/                  # Daily habits & streak tracking
│   │   ├── layout/                  # Navbar & Notification Bell
│   │   ├── media/                   # Media gallery, upload & lightbox viewer
│   │   ├── mood/                    # Mood tracker & 3×/day check-in modal
│   │   ├── notes/                   # Markdown journal & notes
│   │   ├── sections/                # Customizable Life Areas hub
│   │   ├── settings/                # Account/security, encrypted/JSON Backup & ICS Sync modals
│   │   └── stats/                   # Mood Curve, Heatmap, Wrapped & Day Detail Drawer
│   ├── data/                        # Swedish/Nordic & US holidays, mood constants, demo data
│   ├── i18n/                        # Full Swedish & English localization
│   ├── services/                    # Auth, localStorage, AES-GCM backups, ICS, media, reminders
│   ├── theme/                       # Light / Dark theme context
│   └── utils/                       # Formatters & event recurrence helpers
└── deployment/
    ├── Dockerfile                   # Multi-stage Node → Nginx build
    ├── docker-compose.yml
    ├── nginx.conf                   # SPA routing, Gzip & security headers
    ├── ec2-user-data.sh
    └── AWS_DEPLOYMENT_GUIDE.md
```

---

<div align="center">

<sub>**LifeAtlas** — Your daily map to a better life. Local-first, privacy-respecting, and open to run anywhere.</sub>

</div>
