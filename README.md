# QueueLess — Less Waiting. Better Service.

Virtual queue management for clinics, banks, telecom centres, government offices and universities. Launching in Ilorin, Kwara State, Nigeria.

Customers find a branch, join a queue remotely (or by scanning a branch QR code), and track their position live. Staff get one screen to call the next person, register walk-ins, and mark customers served, skipped or no-show.

## Status

Working MVP against the PRD, running on an **in-memory demo backend** (`src/lib/demo-store.ts`) that mirrors the SQL in `supabase/migrations`. Data resets when the server restarts, and on Vercel it can differ between serverless instances. Going live means swapping the demo store for Supabase.

| PRD module | State |
|---|---|
| Customer: discovery by name, LGA, industry, postcode, optional GPS | Built |
| Customer: join remotely, by QR (`/join/<serviceId>`), or assisted walk-in | Built |
| Customer: live ticket (position, ahead, estimated wait, QR), check-in on arrival, cancel, feedback | Built |
| Customer: in-app notifications, history | Built (SMS / WhatsApp / email shown as "coming soon") |
| Staff console: call next, serve, complete, skip, no-show, recall, walk-ins, arrival badge | Built |
| Organisation dashboard: analytics (wait, service time, completion, no-show, ratings, busiest hours), branches, services, counters, hours, printable QR posters | Built |
| Platform admin: review/approve/suspend organisations, plans, activity log | Built |
| Role-based access (staff < organisation < admin) | Built. Real accounts when a database is connected (demo codes otherwise) |
| Postgres schema, atomic queue functions, row level security, audit log | Built and tested (`0001_core.sql`, `0002_modules.sql`) |
| Supabase Auth and Realtime, individual staff accounts, staff-to-counter assignment | **Not wired yet** |
| SMS / WhatsApp / email delivery, subscriptions and payments | Not started |
| Priority line: organisations switch it on per service; customers can claim a reason (elderly, pregnant, disabled, urgent), staff can remove it; priority is served first | Built |
| Appointment-based queues | Not started |
| Remote-joining rule: organisations can stop remote joins once a service has N people waiting | Built |
| Map on each branch page (Google Maps embed + directions link, no API key) | Built |
| Help and support: public /help form, admin inbox with resolve | Built |
| Plan billing with Stripe Checkout (test mode or simulated), webhooks, billing page | Built, off until keys are set |
| University clearance workflow, PostGIS | Not started |

## Run it

```bash
npm install
npm run dev          # http://localhost:3000
```

### Accounts (when `DATABASE_URL` is set)

Real email + password accounts. The shared demo codes are **switched off** in this mode.

- The first super admin comes from two private environment variables, read once on first start: `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSWORD`. They must change that password at first sign-in.
- The super admin creates organisation admins and staff at `/team`. Organisation admins create staff for their own organisation. Each new account gets a one-time temporary password shown once, and the person must replace it at first sign-in.
- Staff see only their own branch. Organisation admins see only their own organisation. Disabling an account signs that person out immediately. Five wrong passwords lock an account for 15 minutes.
- Passwords are stored as salted scrypt hashes. Sessions are signed cookies (`AUTH_SECRET` optional; derived from the database URL if unset).
- Test: start the server with a Postgres `DATABASE_URL` and the two `SUPER_ADMIN_*` variables, then `node e2e/auth.mjs` with the same two variables.

### Demo mode (no database)

Demo access codes (set with env vars to change them), entered at `/signin`:

| Role | Env var | Default |
|---|---|---|
| Staff console `/staff` | `STAFF_DEMO_CODE` | `queueless-demo` |
| Organisation dashboard `/org` | `ORG_DEMO_CODE` | `queueless-org` |
| Platform admin `/admin` | `ADMIN_DEMO_CODE` | `queueless-admin` |

Demo branches are open 24 hours so the demo works at any time of day. Branches created by organisations keep their real hours. Analytics include seeded sample history for the last 7 days, labelled as such.

## Test it

```bash
npm run build && npx next start -p 3100     # fresh server: demo state lives in memory
BASE=http://localhost:3100 npm run test:e2e # needs Playwright + Chromium
```

`e2e/smoke.mjs` runs the full product in a real browser: discovery, joining, duplicate prevention, ticket privacy, notifications, check-in, staff login and call-next ordering, feedback, role protection, organisation dashboard (create branch, validation, services, counters, QR posters), admin approval, and no horizontal scroll on nine pages at 360, 768 and 1280 px.

Database tests were run on Postgres 16: 50 concurrent joins give tickets 1–50 with no gaps or duplicates; two counters calling at once never take the same ticket; with row level security enforced as a restricted role, customers see only their own tickets and notifications, cannot create tickets or promote themselves to admin, and only an admin can approve organisations (audited).

Lighthouse (mobile, production build): performance 98–100, accessibility 100, best practices 100, SEO 100 on the home, search, branch, business, sign-in and notifications pages.

## Design decisions

- **Queue logic lives in Postgres functions** (`join_queue`, `call_next`, `ticket_action`), not in the client. Ticket numbers come from a per-service-per-day counter row; `call_next` uses `FOR UPDATE SKIP LOCKED`.
- **Postcode is optional.** Search leans on LGA, name and GPS; a postcode never implies an exact location.
- **Distance uses a haversine function**, so it runs on any Postgres. Swap in PostGIS (`geography`) when needed.
- **Estimates are indicative:** `people ahead × average service minutes ÷ active counters`.
- **Public pages show no personal data.** Tickets are private to the device (demo) or user (Supabase) that joined.

## Next steps

1. Create a Supabase project, apply both migrations, and replace the demo store and demo cookies with Supabase Auth + RPC calls. This also fixes persistence on Vercel.
2. Pilot with one clinic or bank in Ilorin; collect real service times.
3. SMS/WhatsApp "your turn is near" notifications (cost per message needs pricing).
4. Appointment queues, configurable priority rules and staff-to-counter assignment.

## Database: Neon Postgres

When `DATABASE_URL` is set (the Vercel Neon integration sets it), the app uses Neon through `src/lib/pg-store.ts`.
The schema (`src/lib/schema.ts`) is created and seeded automatically on first request; there is no separate migration step.
Without `DATABASE_URL` it falls back to the in-memory demo store (`src/lib/demo-store.ts`).
`src/lib/store.ts` is the single entry point that chooses between them.

Queue safety on Postgres: per-service-per-day counter upsert, `FOR UPDATE` row locks, `FOR UPDATE SKIP LOCKED` for call-next,
and a unique partial index for one active ticket per customer and service.
The older `supabase/migrations` files are kept for reference only and are not used by this backend.

Run the browser suite against Postgres: `DATABASE_URL=postgres://... npm run build && npx next start -p 3100`, then `BASE=http://localhost:3100 npm run test:e2e`.

## Push alerts (installable web app)

Customers can tap **Turn on alerts** on their ticket. When they become "next", are called, or are served, the server sends a Web Push notification, even if the page is closed. The site is also an installable web app (manifest, icons, service worker).

- Needs three environment variables: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and optionally `VAPID_SUBJECT` (a `https://` or `mailto:` contact URL). Generate a key pair with `node -e "console.log(require('web-push').generateVAPIDKeys())"`. Without them the button is hidden.
- Alerts belong to the anonymous customer cookie, so they only reach the device that joined. They need the database (Neon).
- Android and desktop Chrome, Edge and Firefox work in the browser. iPhone needs the site added to the Home Screen first (iOS 16.4+).
- Test: start the server with `QL_PUSH_DRY_RUN=1` (logs instead of sending) and run `node e2e/push.mjs`. Real delivery needs a device.

## Postcode search

Type a postcode (3 to 6 digits) on the search page. Nigerian postcodes are six digits and hierarchical, so branches are ranked by how many leading digits they share with the postcode you type: **same postcode**, then **same area** (first four digits), then **same town** (first three), each labelled on the result. Within a group the nearest (if location is on), then the shortest wait, comes first. This is a postal-hierarchy ranking, not a measured distance; "Use my location" gives real distance. The demo branch postcodes are illustrative.

## Billing (Stripe)

Organisations choose the Starter or Growth plan at `/org/billing`. The Pilot plan stays free. Billing has three modes, picked by environment variables:

| Mode | Turned on by | What happens |
|---|---|---|
| `off` (default) | nothing set | Billing page shows prices but the buttons are disabled. Plans are changed by the platform admin only. |
| `simulated` | `BILLING_SIMULATE=1`, no `STRIPE_SECRET_KEY` | A clearly labelled fake checkout. It feeds the same events through the same code as the real webhook. For demos only. |
| `stripe` | `STRIPE_SECRET_KEY` | Real Stripe Checkout (subscriptions). Use a **test-mode** key (`sk_test_...`) from a Stripe sandbox to pay with test card `4242 4242 4242 4242`. |

Variables: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (`whsec_...`), optional `BILLING_CURRENCY` (default `usd`), `PRICE_STARTER` and `PRICE_GROWTH` (smallest currency unit per month; the defaults are placeholders). Never commit keys; set them in Vercel.

Webhook: point Stripe at `https://<your-domain>/api/stripe/webhook` and subscribe to `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.updated`, `customer.subscription.deleted`. Every request is verified with the signing secret, stale requests are refused, and each event id is applied once.

Stripe does not open business accounts in Nigeria directly, so real naira payouts would need a supported-country entity, or a Nigerian gateway such as Paystack behind the same screens.

Test it: `BILLING_SIMULATE=1 STRIPE_WEBHOOK_SECRET=whsec_test npx next start -p 3100`, then `node e2e/billing.mjs`.

### Stripe Connect: organisations get paid by customers

Organisations can charge an optional **online fee** per service. A customer pays by card and the ticket is created when payment is confirmed.

- **Onboarding:** "Set up payouts" on the billing page creates a Stripe Express connected account and sends the organisation to Stripe's hosted onboarding. The `account.updated` webhook marks it ready (`charges_enabled` and `details_submitted`).
- **Payment:** a destination charge via Stripe Checkout (`payment_intent_data[transfer_data][destination]` plus `application_fee_amount`). The platform fee is `PLATFORM_FEE_PERCENT` (default 5, max 50).
- **Ticket:** only the `checkout.session.completed` webhook creates the ticket, so closing the tab after paying is safe. It is idempotent on the Checkout session id. If joining fails (for example the queue is full), the payment is refunded in Stripe mode.
- **Env vars:** `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `CONNECT_COUNTRY` (default `US`), `PLATFORM_FEE_PERCENT`. Add `account.updated` to the webhook's events.
- **Simulated mode** (`BILLING_SIMULATE=1`, no key): the same webhook code runs, driven by clearly labelled "SIMULATED" pages. No Stripe call is made and no money moves.
- **Not verified:** real Stripe API calls (no test key was available), and Stripe's country support for Nigerian organisations. Fees are in the billing currency, not naira.
