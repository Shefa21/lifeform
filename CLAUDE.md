# LIFEFORM

A simple daily activity log. Activities can count toward goals. Every month, half-year and year becomes a Wrapped. An optional world shows what is growing.

Real daily use starts January 1, 2027. From then on, the database holds personal data that cannot be recreated.

## Read first
- `docs/VISION.md`: what the product does, and what it does not
- `docs/DESIGN.md`: how it looks and how it stays simple
- `docs/ROADMAP.md`: phases and dates

Work only on the phase marked CURRENT. Do not add features that are not in these files. If something seems missing, ask.

## Stack
Next.js (App Router), TypeScript strict, Tailwind, Supabase (Postgres, Auth), Zod, Vercel.
World only: three.js, React Three Fiber, drei and a post-processing library. Load them only when the World opens, never on Today.
Development only: Vitest, Supabase CLI. No AI services.
Use current stable versions and check official docs. Ask before adding another dependency.

## How to work
1. Before coding a phase, show me a short plan, the data model, and any risks or contradictions. Wait for approval.
2. Choose the simplest solution that works.
3. Commit after each working piece.
4. Before saying a phase is done: run typecheck, lint and tests, then check the main flow and screenshots at 390px and 1280px wide.
5. End with what works, what is unfinished, and what you did not test.

## Rules that must never break
- Every user-owned table has Row Level Security. A test proves user A cannot read or change user B's data.
- Secrets never reach the browser or git.
- After January 1, 2027: no reset, seed or destructive migration on production. Export first and ask me.
- Each activity stores the user's local date. Totals use that date, not the UTC time.
- Durations are stored as whole minutes, or empty when not given. Never guess them.
- Every Wrapped number comes from a database query and has a test. Never estimate or invent one.
- If saving fails, keep what the user typed and let them retry.
- Text input and fonts work for Latin and Bangla scripts.

## Commands
- `npm run dev`: run locally against the Supabase project (keys in `.env.local`, see `.env.example`)
- `npm test`: unit tests
- `npm run test:db`: security and query tests. Makes and deletes its own throwaway accounts. There is one Supabase project, so NEVER run this against it after January 1, 2027. Use Docker or a second project
- Local test database, no Docker: `npm install --prefix scripts/local-db` once, then `node scripts/local-db/server.mjs`. Run anything against it with `node scripts/local-db/with.mjs <command>`, for example `npm run test:db`. It is safe after January 1, 2027, because nothing in it is real or kept
- `npm run typecheck`, `npm run lint`, `npm run build`
- Migrations live in `supabase/migrations`. Never edit one that has been applied. After January 1, 2027: try it on a separate database first, export, and ask
- Live: https://lifeform-kappa.vercel.app. Every push to `main` deploys. Vercel needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, never the secret key. The World stays off there until its two migrations are applied: only then set `WORLD_READY=1`
- Sign-in settings: `supabase/config.jsonc`. Preview with `npx supabase config diff --remote`, apply with `npx supabase config push`
- `node scripts/sample-data.mjs`: refills the sample account (`sample@example.com`, password in `.env.local`). It can open every Wrapped early. Refuses to run from January 1, 2027
- `npx vite prototype/valley --port 5179`: preview the 3D valley. It uses no database. `three` stays at 0.187 until `postprocessing` supports newer versions
- Export: Settings, "Export everything" (`/api/export`)
