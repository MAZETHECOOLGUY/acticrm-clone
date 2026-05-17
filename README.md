# ActiCRM Clone

Minimal CRM web app — Node/Express + SQLite backend, vanilla JS + Tailwind frontend. Mirrors the lead-management logic of a React demo CRM (roles, lead lifecycle, stages, reminders, mock Sheets import).

## Stack
- **Backend**: Node + Express + better-sqlite3, cookie-based mock auth
- **Frontend**: Vanilla JS SPA, Tailwind via CDN, no build step

## Setup
```bash
npm install
npm run seed     # build + populate data.db
npm start        # http://localhost:3000
npm run reset    # wipe + reseed
```

## Demo accounts (password `demo123`)
- `sarvar@crmpro.uz` — super (full access)
- `barno@crmpro.uz` — manager (Slim Tea + Vitamin only)
- `dilnoza@crmpro.uz` — agent (own leads only)

## Features
- 3-role RBAC: super (all), manager (assigned projects), agent (own leads)
- Lead lifecycle: stages `new → contact → active → remind → done`
- Status derived from `daysLeft`: expiring (≤7d), expired (<0), active, new, done
- Auto expiry = `start + packages · cycleMonths · 30 days`
- Actions: call, postpone (+1/+3/+7d), notes, stage moves, create lead
- Reminders: leads where `daysLeft ≤ 3` and stage ≠ done
- Mock Google Sheets import with error rows + log
- Activity feed (call/note/stage/snooze/create/import)
- Analytics: pipeline funnel + per-agent breakdown

## Routes
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET/POST /api/leads`, `GET/PATCH /api/leads/:id`, `POST /api/leads/:id/{call,postpone,notes}`
- `GET /api/projects`, `GET /api/reminders`, `GET /api/activity`
- `GET/POST/PATCH /api/users` (super only for writes)
- `GET /api/sheets/log`, `POST /api/sheets/import`
- `GET /api/analytics`
