# LIFEFORM

**Log what you did. See where your time went. Watch your year take shape.**

LIFEFORM is a calm, private daily activity log where activities can count toward goals, every month / half-year / year becomes a data-driven **Wrapped**, and an optional **3D Valley World** grows piece by piece from what you actually log.

Live app: https://lifeform-kappa.vercel.app

## Demo (Day 0 → Day 365)

Watch the app and 3D valley grow from an empty shore on Day 0 through Day 1, Day 7, Day 31, Day 180, and Day 365, into Goals and Yearly Wrapped:

![LIFEFORM Demo — Day 0 to Day 365](docs/demo.gif)

▶ **[Download / watch the full HD demo video (48s, 1280×720 WebM)](https://github.com/Shefa21/lifeform/raw/main/docs/lifeform-demo.webm)** ([docs/lifeform-demo.webm](docs/lifeform-demo.webm))

---

## Features

### 1. Daily Log (`Today`)
- **Fast logging:** One line (`What did you do?`) expands into the full form with quick minute picks (`15`, `30`, `45`, `60`, `90`), optional goal, and optional note.
- **Honest time:** Every activity stores the user's local date (`YYYY-MM-DD`). Minutes are optional and never guessed; activities without minutes are counted as times.
- **Late-night awareness:** Between midnight and 4 AM, saving asks *"Today or yesterday?"* before recording.
- **Simple suggestions:** Suggests category and goal from similar past entries, and minutes only on an exact text match.
- **Custom categories:** Starts with 12 categories (`Studying`, `Work`, `Projects`, `Walking`, `Exercise`, `Friends`, `Family`, `Reading`, `Social media`, `Entertainment`, `Chores`, `Rest`); add, rename, hide, or delete when empty.
- **Latin & Bangla scripts:** Bundled **Anek Latin** and **Anek Bangla** fonts with tuned line heights and full-height lining numerals.
- **Offline resilience:** Unsaved drafts stay in `localStorage` until the database confirms the write.

### 2. Goals
- Create goals with a starting point (*"where I am now"*), optional target, and optional target date.
- Track status (`active`, `paused`, `finished`, `let_go`) with an automatic `goal_changes` audit trail for half-year and yearly comparisons.
- View total time, activity counts, and every entry linked to a goal—and optionally highlight its pieces in the 3D World.

### 3. Wrapped
- **Monthly** (opens on the last day of the month), **Half-year** (June 30), and **Yearly** (December 31).
- Every number comes directly from Postgres RPC queries (`wrapped()`), verified by automated tests.
- Factual, non-judgmental story screens with optional 3D valley travel and a single chosen change for the following month.

### 4. The World (Optional 3D Valley)
- An optional, realistic 3D mountain valley by a lake that starts as bare earth and still water and grows strictly from logged entries:
  - Each logged day plants a grove with a main tree; each logged month raises a mountain.
  - Categories build distinct places (Studying → library books, Reading → fireplace reading room, Work → stone bridge, Projects → workshop, Friends → lakeside table & lamps, Family → lit house windows, Walking → path, Exercise → mountain steps, Chores → garden, Entertainment → outdoor cinema, Rest → floating lanterns).
  - `"Less"` categories (like Social media) create fog for the current month without ever destroying anything.
  - Missed days never decay or shrink the valley.
  - Lighting follows your local clock (`morning`, `day`, `evening`, `night`).
- Lazy-loaded only when the World opens (never loaded on Today), with an accessible **List** view (`/world?view=list`) and an On/Off toggle in Settings.

### Intentionally Not Included
No XP, points, levels, streaks, badges, quests, rankings, AI features, phone tracking, or guilt-driven reminders.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript (`strict`)
- **Styling:** Tailwind CSS 4, custom CSS modules, self-hosted `Anek` Latin + Bangla fonts
- **Backend & Auth:** Supabase (Postgres, Auth, `@supabase/ssr`), Zod 4
- **3D World:** Three.js (`0.187`), React Three Fiber, `postprocessing` (all textures CC0 — see `docs/ASSETS.md`)
- **Testing:** Vitest (unit + Postgres RLS/query suites), in-memory local Supabase (`scripts/local-db`)
- **Hosting:** Vercel

---

## Security & Data Ownership

- **Row Level Security (RLS):** Every user-owned table enforces RLS with composite `(id, user_id)` foreign keys; automated DB tests (`tests/db/isolation.test.ts`) verify user A cannot read or mutate user B's data.
- **Server-only DB access:** Supabase credentials never reach the browser.
- **Full data export:** Download a complete JSON snapshot of your profile, categories, goals, history, activities, and World placements anytime via **Settings → Export everything** (`/api/export`).

---

## Getting Started

### Prerequisites
- Node.js `24.x`
- A Supabase project (or use the built-in in-memory `scripts/local-db` for development & testing without Docker)

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in your Supabase values:

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=your-publishable-key
SITE_URL=http://localhost:3000
# Set to 1 once the World migrations are applied to your database
WORLD_READY=1
```

### 3. Run locally

```bash
npm run dev
```

Or run completely offline against the throwaway in-memory Postgres + Auth server (never touches a hosted Supabase project):

```bash
npm install --prefix scripts/local-db
node scripts/local-db/server.mjs
# In another terminal:
node scripts/local-db/with.mjs npm run dev
```

### 4. Preview the 3D valley prototype (no database needed)

```bash
npx vite prototype/valley --port 5179
```

---

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start local Next.js dev server |
| `npm run build` | Build production bundle |
| `npm run typecheck` | Run `next typegen` and `tsc --noEmit` |
| `npm run lint` | Run ESLint |
| `npm test` | Run unit test suite (`tests/unit/`) |
| `node scripts/local-db/with.mjs npm run test:db` | Run Postgres, RLS isolation, Wrapped, and World tests safely against `local-db` |

---

## Deployment (Vercel + Supabase)

1. Apply migrations in `supabase/migrations/` to your Supabase project (`npx supabase db push --remote`).
2. Push to `main` to deploy on Vercel.
3. Configure Vercel environment variables:
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
   - `WORLD_READY=1` (once `20261231000000_world.sql` and `20261231100000_month_changes.sql` are applied)
4. Enable **World** in **Settings** inside the app.

---

## Project Structure

```text
src/
  actions/      # Next.js Server Actions (auth, activities, goals, categories, settings)
  app/          # App Router routes: (today), (app), (auth), (focus), (story), api/export
  components/   # Forms, Today view, Wrapped story, Settings, navigation
  fonts/        # Self-hosted Anek Latin & Bangla WOFF2 files
  lib/          # Dates, schemas, suggestions, Wrapped & World queries
  world/        # Three.js / R3F 3D valley scene, terrain, buildings, lighting, travel
supabase/
  migrations/   # Additive SQL migrations + RLS policies + RPC functions
  config.jsonc  # Hosted Auth configuration
prototype/
  valley/       # Standalone 3D valley preview across Day 0 to Year 2 + Wrapped
scripts/
  local-db/     # Throwaway in-memory Supabase (PGlite) for safe local testing
tests/
  unit/         # Pure logic, geometry, camera, lighting, and Wrapped unit tests
  db/           # RLS isolation, log, Wrapped, World, and month-change DB tests
docs/
  VISION.md     # Product scope and philosophy
  DESIGN.md     # Visual system and screen specifications
  ROADMAP.md    # Development phases and milestones
  ASSETS.md     # CC0 asset & font licenses
```
