# LifeAtlas

> **Your daily map to a better life** — a privacy-first personal calendar, 3×/day mood tracker, habit & goal organizer, focus timer, and journal built for everyday clarity.

![React 18](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Vite 6](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS 3](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![PWA Ready](https://img.shields.io/badge/PWA-Ready-5A0FC8?logo=pwa&logoColor=white)
![Zero Backend](https://img.shields.io/badge/Storage-Local--First-10B981)
![Docker](https://img.shields.io/badge/Deploy-Docker_%2F_EC2-2496ED?logo=docker&logoColor=white)

LifeAtlas brings together scheduling, emotional well-being, daily habits, long-term goals, and personal reflection in one fast, lightweight web application. Everything runs locally in your browser with **zero backend required**, complete **Swedish & English localization**, **encrypted backups**, and **1-click Demo Mode**.

---

## Features

### Dashboard (*Översikt*)
- **At-a-glance daily overview** with today's calendar info, upcoming events, active goals, and an interactive **Mood Curve**.
- **Daily Habits & Streaks** card to check off recurring habits and track consecutive-day streaks.
- **On This Day & Time Capsules** — revisit moods, notes, and photos from previous years on today's date, or seal **Future-Self Letters** locked until a chosen date.

### Bilingual & Nordic Calendar (SV / EN)
- **Month, Week, and Day views** with drag-and-drop rescheduling (including undo), recurring events, life-area filters, energy tags, and print-friendly styles.
- **Swedish & Nordic Calendar Extras**:
  - Full 365-day Swedish Name Days (*Svenska Akademiens namnlängd*).
  - Accurate calculation of Swedish Public Holidays (*Röda dagar*) and traditional Eves (*Aftnar*).
  - Official Swedish Flag Days (*Flaggdagar*), cultural days, bridge days (*Klämdagar*), and ISO week numbers.
  - Solar sunrise, sunset, and daylight duration for Stockholm, Göteborg, Malmö, and Umeå.
- **US Holidays** automatically displayed when using English locale.
- **ICS Calendar Sync & Feeds**: Import/export `.ics` files and subscribe to external calendar feeds (supported in development via a built-in `/api/ics-proxy` middleware).

### 3× Daily Mood Tracking & Voice Journal
- **Morning ☀️, Afternoon 🌤️, and Evening 🌙** check-in slots with 5 mood levels and multi-tag activity tracking (*Workout, Friends, Food, Rest, Socialize, Work, Family, Outdoors, Reading, Gaming, Creative*).
- **Voice-to-Text Notes** powered by the browser's Web Speech API (`sv-SE` / `en-US`) for effortless reflections.

### Interactive Analytics & Insights
- **Interactive Mood Curve** — smooth Bezier SVG curve with gradient zones. **Click any day** to open a slide-over **Day Detail Drawer** showing that day's moods, events, goals, notes, and photos.
- **Mood Heatmap & Wrapped Insights** — visualize long-term trends, life-area balance, and top energizing activities.

### Goals, Life Areas & Focus Timer
- **Goals & Milestones** across **Yearly**, **Monthly**, and **Weekly** horizons with progress tracking and **calendar time-blocking**.
- **Customizable Life Areas Hub** (*Work, Health, Activities, Hobbies, Production* — editable to fit your life) aggregating all linked events, goals, notes, and media.
- **Pomodoro Focus Timer** (25m focus / 5m break) that automatically logs completed focus sessions directly to your calendar.

### Notes, Journal & Media Gallery
- **Markdown Notes & Journal** with life-area tags, date linking, and live search.
- **Media Gallery** with automatic client-side canvas image compression (to prevent `localStorage` overflow), lightbox viewer, download, and delete.

### Productivity & UX
- **Command Palette** (`Cmd/Ctrl + K`) for instant navigation and quick creation of events, goals, notes, and mood check-ins.
- **Interactive Notification Bell** highlighting pending mood check-ins and overdue goals.
- **Light & Dark Theme** toggle, **cross-tab sync**, and **PWA support** (installable on desktop and mobile via `manifest.webmanifest` and Service Worker).

---

## Privacy, Security & Backups

LifeAtlas is designed to be **local-first**:

- **Per-Account Local Storage**: User data is partitioned in the browser under `localStorage["organizerData_<email>"]` and stays on your device.
- **Local Auth & Account Management**: Passwords are hashed client-side using the Web Crypto API (**salted PBKDF2-SHA256**, 310,000 iterations per OWASP guidance, random 16-byte salt per user, constant-time verification) with automatic transparent migration of older hashes, progressive login rate limiting, generic auth errors, and 30-day session expiry. Includes password visibility toggles, confirm-password checks, password-manager `autoComplete` hints, and an in-app **Account & Security Modal** (accessible from the profile badge) to **change your password** or **permanently delete your local account and data**.
- **Encrypted & Plain Backups**: Export and import your complete data (including habits and calendar feeds) either as plain JSON or as a **passphrase-encrypted backup** (**AES-GCM-256** with 310,000-iteration PBKDF2-SHA256 key derivation, minimum 8-character passphrase). Imports are capped at 10 MB and sanitized against prototype pollution and unsafe URL schemes.
- **Upload & Calendar Proxy Hardening**: Image uploads restrict MIME types to `PNG`, `JPEG`, `WebP`, and `GIF` (max 15 MB) with SVG/script URLs rejected; `.ics` parsing enforces size and event-count caps; and the dev `/api/ics-proxy` blocks private/link-local/IPv6-mapped SSRF targets, validates redirects, and enforces timeouts and size limits.
- **1-Click Demo Mode**: Explore the full app immediately with `demo@organizer.app`, pre-populated with realistic sample data.

> **Note:** Because authentication and storage live in browser `localStorage`, LifeAtlas is intended for personal single-device use or self-hosted personal/demo instances rather than a public multi-tenant service.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd + K` / `Ctrl + K` | Open Command Palette |
| `M` | Open Quick Mood Check-in |
| `Esc` | Close active modal or palette |

---

## Tech Stack

- **Frontend:** React 18, Vite 6, Tailwind CSS 3
- **Icons & Dates:** `lucide-react`, `date-fns`
- **Browser APIs:** Web Crypto API (PBKDF2 & AES-GCM), Web Speech API, Service Worker / PWA, Canvas API
- **Deployment:** Multi-stage Docker (`node:20-alpine` → `nginx:alpine`) with Gzip, immutable asset caching, `no-cache` on `sw.js`/`index.html`, hardened CSP/COOP/CORP/`Permissions-Policy` headers, and healthchecks

---

## Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) 18+ (Node 20 recommended)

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

Open `http://localhost:3000` in your browser and click **Demo Mode** or create a local account to get started.

### Production Build & Preview

```bash
# Build optimized static bundle into dist/
npm run build

# Preview the production build locally
npm run preview
```

---

## Deployment (Docker & AWS EC2)

LifeAtlas ships with a production-ready Docker setup and Nginx configuration, ready for an **AWS EC2 Free Tier** instance (`t3.micro` / `t4g.nano`) or any Docker host.

```bash
cd deployment
docker compose up -d --build
```

The app will be served on **Port 80** (`http://<your-server-ip>`).

For full server setup instructions (EC2 provisioning, security groups, and HTTPS), see [deployment/AWS_DEPLOYMENT_GUIDE.md](deployment/AWS_DEPLOYMENT_GUIDE.md).

---

## Project Structure

```text
.
├── public/
│   ├── data/swedish_namedays.json   # 365-day Swedish name day dataset
│   ├── favicon.svg
│   ├── manifest.webmanifest         # PWA manifest
│   └── sw.js                        # Service worker
├── src/
│   ├── components/
│   │   ├── auth/                    # Login, registration & password reset
│   │   ├── calendar/                # Month, Week, Day views & Event modal
│   │   ├── common/                  # Command Palette, Focus Timer, Markdown, Toasts
│   │   ├── dashboard/               # Dashboard overview & On This Day / Time Capsules
│   │   ├── goals/                   # Goals view & modal
│   │   ├── habits/                  # Daily habits & streak tracking
│   │   ├── layout/                  # Navbar & Notification Bell
│   │   ├── media/                   # Media gallery, upload & lightbox viewer
│   │   ├── mood/                    # Mood tracker & 3x/day check-in modal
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
    ├── Dockerfile                   # Multi-stage Node -> Nginx build
    ├── docker-compose.yml
    ├── nginx.conf                   # SPA routing, Gzip & security headers
    ├── ec2-user-data.sh
    └── AWS_DEPLOYMENT_GUIDE.md
```
