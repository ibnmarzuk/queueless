# QueueLess: Stripe buildathon notes

QueueLess is a virtual-queue service for Nigerian clinics, banks and offices (Ilorin first). Customers join a queue from their phone and arrive when it is their turn.

## What Stripe does here

1. **Organisation plans (Checkout subscriptions).** An organisation picks a plan on its billing page. A Stripe webhook activates, renews or cancels the plan.
2. **Stripe Connect (Express accounts).** An organisation sets up payouts, then charges an optional online fee for a service. The customer pays by card (Checkout, destination charge). QueueLess keeps a platform fee (`PLATFORM_FEE_PERCENT`, default 5%) and the rest goes to the organisation. The ticket is created only when the payment-confirmed webhook arrives. If joining fails, the payment is refunded.

## What is simulated, and what is real

| Part | Status |
|---|---|
| Queue, tickets, priority lanes, staff console, accounts, database | Real, running in production |
| Webhook signature check (HMAC-SHA256, 5 minute tolerance), event idempotency | Real code, tested with signed and unsigned requests |
| Payment screens | **Simulated.** Test-mode pages with a pre-filled test card. No card is used and no money moves. |
| Calls to Stripe's API (create account, onboarding link, Checkout session, refund) | **Written but not run against Stripe.** No sandbox key was available. They only run when `STRIPE_SECRET_KEY` is set. |
| Money flow | In the real flow: customer pays, QueueLess takes the platform fee, the organisation is paid out by Stripe. In simulated mode the same webhook handler runs, fed by the simulated pages. |

Simulated mode is switched on with `BILLING_SIMULATE=1` and no `STRIPE_SECRET_KEY`. Setting a Stripe test key switches to real Stripe test mode with no code change.

## Moving to real Stripe test mode

1. Create a Stripe sandbox and copy its test secret key.
2. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in the host's environment variables. Never commit keys.
3. Add a webhook endpoint `https://<domain>/api/stripe/webhook` for `checkout.session.completed`, `invoice.paid`, `invoice.payment_failed`, `customer.subscription.deleted` and `account.updated`.

## Demo path (about two minutes)

1. Sign in as an organisation, open **Plan and billing**, choose **Starter**, pay on the test screen. The plan becomes Active.
2. Click **Set up payouts**. It shows "Payouts ready".
3. On a branch page, set an online fee on a service.
4. As a customer, open the branch, click **Pay ... and join**, pay on the test screen. You land on your ticket.

## Known limits

- Prices are placeholders, charged in the billing currency (USD by default), not naira. Stripe does not offer direct business accounts in Nigeria, so a real launch needs a Nigerian gateway or a Stripe-supported entity.
- Plans do not gate features yet.
- The rate limiter is per server instance.

## Tests

`e2e/billing.mjs` (26 checks: webhook security, plan checkout, Connect, fees), `e2e/smoke.mjs` and `e2e/auth.mjs`.
