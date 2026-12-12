# Project RedAnt93

<p align="center">
  <img src="public/redant-icon.svg" width="84" height="84" alt="Project RedAnt93 Logo" />
</p>

**Project RedAnt93** is a production-ready, installable **Progressive Web App (PWA)** and **24/7 desktop desk display** engineered for intensive **IELTS Academic (Target 7.5–8.0+)** and **Goethe-Zertifikat A2 (Target 75–85/100)** daily planning, active recall revision, timed mock practice, and daily reflection.

Designed with an **Apple Liquid Glass** aesthetic (`backdrop-filter: blur(28px) saturate(190%)`, luminous `1px` specular edge refraction), dual **Pure Black (`#000000`)** & **Ultra-Light (`#F6F7F9`)** themes, and a **Supabase** backend with offline-first `localStorage` caching and sync queuing.

---

## Key Features

### 1. Visual Design System & Navigation
- **Apple Liquid Glass**: Frosted crystal surfaces with `1px` top-edge specular gradient refraction over a `36px × 36px` radial-masked architectural square grid and ambient breathing orbs.
- **Dual Themes**:
  - **Pure Black (`#000000`)**: True OLED black canvas with `rgba(18, 18, 22, 0.60)` frosted glass cards.
  - **Ultra-Light (`#F6F7F9`)**: Luminous crystal glass `rgba(255, 255, 255, 0.66)` cards.
- **3 Language Focus Modes** (with animated color-wash canvas ripple on switch):
  - `En-De` (Default Combined — RedAnt Crimson `#E11D48`)
  - `English` (Cobalt/Indigo `#6366F1`)
  - `Deutsch` (Warm Amber `#F59E0B`)
- **Single Unified Floating Top Bar**: No bottom dock; includes mode switcher, strict Duolingo-style Streak Flame (`>= 70%` Daily Target, `02:00 AM` cutoff + manual Night Wrap-Up), theme toggle, widget edit mode (`1×1`, `2×1`, `2×2` resize & reorder), settings, access lock, and 24/7 Lock Screen.
- **Phone-First Bento Layout (`<= 1024px`)**: Exam Countdowns, Precision Clock, and module preview cards render first at the top on mobile devices (e.g., Samsung S23 FE PWA).

### 2. Precision Clock, Fullscreen Clock & 24/7 Lock Screen
- **3 Switchable Clock Faces**:
  1. **Precision Digital**: Oversized `JetBrains Mono` (`tabular-nums`) `HH:MM` + crimson `SS` + `WEEKDAY, MON DD · XX% DAILY TARGET`.
  2. **Nothing Precision Analog Dial**: Minimalist 12-tick hardware dial with sweeping crimson second hand.
  3. **Focus Pomodoro**: `25m`, `50m`, `IELTS 60m`, `Goethe 30m`, and custom timer presets.
- **Pure Fullscreen Clock (`Full` button)**: Oversized Precision Digital clock inside a clean Linear-refracted glass frame (click anywhere or press `Esc` to exit).
- **24/7 Lock Screen (`Lock Screen` button)**:
  - Theme-adaptive pure `#000000` / `#F6F7F9` borderless & gridless display.
  - Top: Red Stick-Ant SVG logo + italic bold **Project RedAnt93** + sloped `-14deg` **DISCIPLINE, OBSESSION, EGO**.
  - Center: Massive dashboard-style Precision Digital clock (`HH:MM` + `#EF4444` `SS`) + daily target % + active Pomodoro status pill.
  - Bottom: **Made with ❤️ by Shounak Shelke**.
  - Exits **only** by clicking the top **Project RedAnt93** logo or pressing `Esc` (OS manages display sleep naturally).

### 3. Security Gate (`verify_access` RPC)
- Fullscreen frosted Liquid Glass access gate with zero plaintext credentials in the frontend bundle.
- Server-side `SECURITY DEFINER` PostgreSQL RPC (`verify_access(input_key, ua)`) using `pgcrypto` bcrypt hashing.
- **5-attempt exponential lockout** (`1m → 2m → 4m → 8m → 30m` cooldown).
- **Intrusion Alert Banner**: Any unacknowledged failed attempts trigger a glowing red Liquid Glass alert banner with counts and timestamps on the next valid unlock.
- Includes a zero-plaintext Web Crypto SHA-256 fallback when Supabase environment variables are not configured yet.

### 4. Full CRUD Exam & Study Modules
1. **Twin Exam Countdowns**: `IELTS Academic` & `Goethe A2` pills with live `Days` remaining, hover `HH:MM:SS` countdown, and crimson urgency pulse at `<= 7 days`.
2. **Today's Plan (Todos)**: Full CRUD, optional external redirect URL (`↗`), language tags (`en-de`, `en`, `de`), `Clear Done`, and automatic 4-day pruning (`prune_old_todos()` SQL RPC + client filter).
3. **Reminders**: Timed reminders (`HH:MM`), `+15m` snooze, and glowing in-app Liquid Glass notification banners.
4. **4-Skill Daily Targets**: Reading, Writing, Listening, Speaking animated liquid-shimmer bars, customizable minute goals, quick `+15m` logging, and master Daily Target % ring.
5. **Daily Journal**: `AM` / `PM` toggle, Mood selector (`⚡ Focused`, `🔥 Locked In`, `😴 Tired`), and debounced auto-save.
6. **Daily Vocab & Own Sentences**: Clean user-driven word log (`Word` + `Meaning` + `My Own Sentence` + `Language`) with 1-click `+ Card` push to Flashcards.
7. **Flashcards & Random 10–20 Revision**:
   - Full CRUD + bulk CSV/JSON import & export.
   - Weighted deck selection (**60% Weak Bank + 40% Mastered**) across `Mixed (En-De)`, `English Only`, or `Deutsch Only`.
   - Strict German *Artikel* (`der`/`die`/`das`) + noun capitalization warning, English Levenshtein fuzzy match, instant feedback, auto-flagging missed cards to Weak Bank, one-click German umlaut bar (`ä ö ü ß Ä Ö Ü`), Web Speech API TTS (`de-DE` & `en-GB`), and Listen & Type dictation mode.
8. **Writing & Speaking Lab**:
   - Timed distraction-free editor with live word count, saved drafts in Supabase, IELTS Task 1/2 templates, and collapsible **Goethe A2 Connector Cheat Sheet (`weil`, `deshalb`, `trotzdem`, `obwohl`)**.
   - Random IELTS Part 2 & Goethe A2 *Sprechen* cue cards, `1m` prep + `2m` speak timers, and browser `MediaRecorder` local mic recording with immediate playback & `.webm` download (never uploaded).
9. **Official 4-Section Mock Timers**: Countdown timers for **IELTS Academic** (`30m / 60m / 60m / 14m`) and **Goethe-Zertifikat A2** (`30m / 30m / 30m / 15m`) that auto-log completed sessions to the Activity Log & Skill Targets.
10. **Datewise Activity Log**: Compact daily timeline cards (Mood, Journal snippet, Completed Todos, Flashcard score, Mocks, Study minutes) and 7-day summary totals (`Week Hours`, `Flashcards`, `Mocks Done`).

---

## Tech Stack

- **Frontend**: React 18, TypeScript, Vite 6, Tailwind CSS, Framer Motion, Lucide React
- **PWA**: `vite-plugin-pwa` (Workbox precaching, `manifest.webmanifest`, installable on Android & macOS)
- **Backend**: Supabase (`@supabase/supabase-js`, PostgreSQL, `pgcrypto`, Row Level Security, RPC)
- **Hosting**: GitHub Pages (`.github/workflows/deploy.yml` with `base: './'`)

---

## Project Structure

```text
Project-RedAnt93/
├── .github/workflows/deploy.yml   # GitHub Actions auto-build & deploy to GitHub Pages
├── public/
│   ├── redant-icon.svg            # Red Stick-Ant vector emblem
│   ├── redant-192.png             # PWA icon (192x192)
│   └── redant-512.png             # PWA icon (512x512 maskable)
├── src/
│   ├── components/
│   │   ├── AccessGate.tsx         # "bankai" security gate + exponential lockout
│   │   ├── CenterClockWidget.tsx  # 3-face precision clock + Pomodoro
│   │   ├── ExamCountdowns.tsx     # IELTS & Goethe A2 countdown pills
│   │   ├── FlashcardsWorkspace.tsx# CRUD, CSV/JSON, weighted 10-20 quiz, TTS
│   │   ├── LockScreen.tsx         # 24/7 Lock Screen & Pure Fullscreen Clock
│   │   ├── MockTimersAndLog.tsx   # Official 4-section mocks, Activity Log, Settings
│   │   ├── RedAntLogo.tsx         # Inline Red Stick-Ant SVG component
│   │   ├── RemindersWidget.tsx    # Timed reminders + snooze
│   │   ├── SkillsJournalVocab.tsx # 4-Skill Targets, AM/PM Journal, Daily Vocab
│   │   ├── TodosWidget.tsx        # Today's Plan + 4-day auto-prune
│   │   ├── TopBar.tsx             # Unified floating Liquid Glass top bar
│   │   └── WritingSpeakingLab.tsx # Writing Pad + Speaking Cue & Mic Recorder
│   ├── hooks/useRedAntStore.ts    # Optimistic state, localStorage cache & Supabase sync
│   ├── lib/
│   │   ├── dateUtils.ts           # 02:00 AM study day cutoff & date helpers
│   │   └── supabase.ts            # Supabase client, verifyAccessKey & offline queue
│   ├── types/index.ts             # TypeScript interfaces
│   ├── App.tsx                    # Root layout, modals, banners & shortcuts
│   ├── index.css                  # Liquid Glass design tokens & animations
│   └── main.tsx                   # React entry point
├── .env.example                   # Environment variable template
├── deploy.sh                      # 1-click dev server / GitHub Pages push script
├── supabase-schema.sql            # Full PostgreSQL schema, RLS, and verify_access RPC
└── vite.config.ts                 # Vite + PWA + GitHub Pages relative base config
```

---

## Setup & Deployment

### 1. Local Development

```bash
git clone https://github.com/ShounakShelke/Project-RedAnt93.git
cd Project-RedAnt93
cp .env.example .env.local
npm install
npm run dev
```

Or run the interactive script:

```bash
./deploy.sh
```

### 2. Supabase Backend Setup

1. Create a project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** and run the entire contents of [`supabase-schema.sql`](./supabase-schema.sql).
3. Copy your **Project URL** and **Anon Key** into `.env.local`:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
   ```

### 3. GitHub Pages Deployment

1. In your GitHub repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
2. Go to **Settings → Secrets and variables → Actions** and add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Push to `main` (or run `./deploy.sh` and choose `[2]`). `.github/workflows/deploy.yml` builds `dist/` and deploys automatically.

---

## License

Licensed under the [MIT License](./LICENSE).
