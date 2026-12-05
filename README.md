# QueueLess — Less Waiting. Better Service.

Virtual queue management for clinics, banks, telecom centres, government offices and universities. Launching in Ilorin, Kwara State, Nigeria.

Customers find a branch, join a queue remotely (or by scanning a branch QR code), and track their position live. Staff get one screen to call the next person, register walk-ins, and mark customers served, skipped or no-show.

## Status

**Walking-skeleton MVP.** The core loop works end to end and is tested:

| Area | State |
|---|---|
| Discovery: name, LGA, industry, postcode, optional GPS | Built |
| Join remotely / by QR (`/join/<serviceId>`) / assisted walk-in | Built |
| Live ticket with position, people ahead, estimated wait, QR, cancel | Built (polls every 4 s) |
| Staff console: call next, serve, complete, skip, no-show, recall, walk-in | Built |
| Business registration (pending review, hidden until approved) | Built |
| Postgres schema, atomic queue functions, row level security | Built and tested (`supabase/migrations`) |
| Supabase Auth, Realtime, real staff accounts | **Not wired yet** |
| SMS / WhatsApp / email notifications, subscriptions, payments | Not started |
| Analytics beyond today's basic stats, super-admin dashboard | Not started |

The app currently runs on an **in-memory demo store** (`src/lib/demo-store.ts`) that mirrors the SQL functions, so it works with no backend. Data resets when the server restarts. Staff sign in with a shared demo code (`STAFF_DEMO_CODE`, default `queueless-demo`). Both are placeholders for Supabase.

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

Staff console: `/staff` (code `queueless-demo`).

## Test it

```bash
npm run build && npx next start -p 3100     # fresh server: the demo store keeps state in memory
BASE=http://localhost:3100 npm run test:e2e # needs Playwright + Chromium available
```

`e2e/smoke.mjs` covers join, duplicate prevention, ticket privacy, staff login, walk-in, call-next ordering, cancel, QR join, business review, and no horizontal scroll at 360, 768 and 1280 px.

The database was tested on Postgres 16: 50 concurrent joins produced tickets 1–50 with no gaps or duplicates; two counters calling at once never took the same ticket; non-staff cannot call, serve or register walk-ins; customers cannot read each other's tickets.

## Design decisions

- **Queue logic lives in Postgres functions** (`join_queue`, `call_next`, `ticket_action`), not in the client. Ticket numbers come from a per-service-per-day counter row; `call_next` uses `FOR UPDATE SKIP LOCKED`.
- **Postcode is optional.** Search leans on LGA, name and GPS; a postcode never implies an exact location.
- **Distance uses a haversine function**, so it runs on any Postgres. Swap in PostGIS (`geography`) when needed.
- **Estimates are indicative:** `people ahead × average service minutes ÷ active counters`.
- **Public pages show no personal data.** Tickets are private to the device (demo) or user (Supabase) that joined.

## Next steps

1. Create a Supabase project, apply `supabase/migrations/0001_core.sql`, and replace the demo store and demo cookies with Supabase Auth + RPC calls.
2. Pilot with one clinic or bank in Ilorin; collect real service times.
3. SMS/WhatsApp "your turn is near" notifications (cost per message needs pricing).
4. Organisation admin dashboard (branches, services, counters, staff) and super-admin review of new organisations.
