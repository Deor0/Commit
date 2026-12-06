# Commit

A private journal and streak tracker for any part of life.

- **Home** is a journal. Write today's note (text, with an optional photo) and the home streak grows.
- **Tabs** are goals: a morning run, NeetCode, reading, guitar, anything. Each tab has its own streak.
  Any entry on a day counts as that day's commit: a photo, a description, a note, or any mix.
- **Streaks are strict.** A calendar day (in your time zone) with no entry resets that streak to 0.
  Your best streak is kept.
- **Notifications stay in the app.** Give a tab a nudge time and, if nothing is logged by then, Commit
  shows a banner and an inbox notice saying the streak is at risk. Broken streaks show up there too.
  No push, email, SMS, or GitHub.
- **Private only.** One owner per instance, no sharing.

The look is "Terminal + Rings": a dark terminal palette with git vocabulary (short hashes,
branch-like tab names, `fatal: streak broken`), streak rings, and a 26-week squares history.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Postgres (Neon in production, PGlite in tests) ·
Auth.js v5 (email + password) · Vitest. Plain CSS in `app/globals.css`.

## Setup

Requires Node.js 22.12+ (Vitest 5 needs it) and a Postgres database (a free [Neon](https://neon.tech) project works).

```sh
npm install
cp .env.example .env    # then fill in DATABASE_URL and AUTH_SECRET (npm run gen:key)
npm run db:migrate      # applies db/migrations/*.sql
npm run dev             # http://127.0.0.1:3000
```

The first visit sends you to **Create the owner account** (`/signup`). Sign-up closes as soon as
the owner exists; after that there is only `/signin`. Your browser's time zone is saved at
sign-up and can be changed in Settings; it decides when each day starts and ends.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on 127.0.0.1:3000 |
| `npm run build` / `npm start` | Production build and server |
| `npm run db:migrate` | Apply new SQL migrations (tracked in `schema_migrations`) |
| `npm test` | Vitest, against an in-process Postgres (PGlite); no database needed |
| `npm run lint` / `npm run typecheck` | ESLint and `tsc --noEmit` |
| `npm run gen:key` | Print a random `AUTH_SECRET` |

## How it works

- **Streaks are computed, never stored.** `lib/streak.ts` derives the current streak, best streak,
  and today's state (`done`, `open`, `at_risk`, `lost`, `new`) from the days that have entries, so a
  counter can never drift. An entry always counts for *today* in the owner's time zone; there is no
  backdating.
- **Notifications are derived too.** `lib/notices.ts` turns at-risk and lost tabs into notices with
  stable keys; only "read" marks are stored (`notice_reads`). No background job is needed: the state
  is computed on each request.
- **Auth.** `proxy.ts` sends signed-out page requests to `/signin` and answers signed-out API calls
  with 401. Every page, Server Action, and route handler checks the session again and scopes each
  query to the owner.
- **Photos are stored in Postgres** (`photos.data`, bytea), one per entry, at most 3 MB, and served
  only to the owner by `GET /api/photos/<entryId>`. The browser downsizes large photos (longest side
  2048 px, JPEG) before upload, and the server checks the file's bytes are a JPEG, PNG, WebP, or GIF.
  This keeps local development and a later Vercel deployment to a single dependency, and deleting
  an entry deletes its photo. If photos outgrow Postgres, `lib/server/photos.ts` is the one place to
  swap in object storage such as Vercel Blob.

## Layout

```
app/                 pages (home, /t/<tab>, /tabs/new, /inbox, /settings), Server Actions, components
app/api/             Auth.js and the private photo route
lib/                 streak, date, history, and notice logic (pure, unit tested)
lib/server/          database access: users, tabs, entries, photos, overview
db/migrations/       SQL migrations
tests/support/       PGlite test database and fixtures
```
