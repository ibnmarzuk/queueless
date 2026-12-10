// Stripe billing for organisation plans. Uses Stripe's REST API directly (no SDK) and works in three modes:
//   stripe    STRIPE_SECRET_KEY is set: real Stripe Checkout. Use a test-mode key (sk_test_...) for sandbox payments.
//   simulated BILLING_SIMULATE=1 and no key: a clearly labelled fake checkout that runs the same code as the webhook.
//   off       neither: billing is switched off and plans can only be changed by the platform admin.
import { createHmac, timingSafeEqual } from "node:crypto";
import * as store from "./store";
import type { BillingStatus, Plan } from "./types";

export type BillingMode = "stripe" | "simulated" | "off";
export const billingMode = (): BillingMode =>
  process.env.STRIPE_SECRET_KEY ? "stripe" : process.env.BILLING_SIMULATE === "1" ? "simulated" : "off";

export const PAID_PLANS = ["starter", "growth"] as const;
export type PaidPlan = (typeof PAID_PLANS)[number];
export const isPaidPlan = (p: string): p is PaidPlan => (PAID_PLANS as readonly string[]).includes(p);

// Placeholder prices in the smallest currency unit per month. Set the real ones before taking real money.
export const CURRENCY = (process.env.BILLING_CURRENCY ?? "usd").toLowerCase();
export const PLAN_INFO: Record<PaidPlan, { label: string; amount: number; blurb: string }> = {
  starter: { label: "Starter", amount: Number(process.env.PRICE_STARTER ?? 2000), blurb: "One organisation, several branches, analytics and QR posters." },
  growth: { label: "Growth", amount: Number(process.env.PRICE_GROWTH ?? 5000), blurb: "Everything in Starter, for larger organisations with many branches and teams." },
};
export const money = (amount: number) =>
  new Intl.NumberFormat("en", { style: "currency", currency: CURRENCY.toUpperCase() }).format(amount / 100);

async function stripe(path: string, body?: Record<string, string>) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, ...(body ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: body ? new URLSearchParams(body) : undefined,
  });
  const j = (await r.json().catch(() => ({}))) as { error?: { message?: string } } & Record<string, unknown>;
  if (!r.ok) throw new Error(j.error?.message ?? `Stripe error ${r.status}`);
  return j;
}

export async function createCheckout(orgId: string, plan: PaidPlan, origin: string): Promise<string> {
  const info = PLAN_INFO[plan];
  const j = await stripe("checkout/sessions", {
    mode: "subscription",
    success_url: `${origin}/org/billing?org=${encodeURIComponent(orgId)}&paid=1`,
    cancel_url: `${origin}/org/billing?org=${encodeURIComponent(orgId)}`,
    client_reference_id: orgId,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": CURRENCY,
    "line_items[0][price_data][unit_amount]": String(info.amount),
    "line_items[0][price_data][recurring][interval]": "month",
    "line_items[0][price_data][product_data][name]": `QueueLess ${info.label}`,
    "metadata[org_id]": orgId, "metadata[plan]": plan,
    "subscription_data[metadata][org_id]": orgId, "subscription_data[metadata][plan]": plan,
  });
  if (typeof j.url !== "string") throw new Error("Stripe returned no checkout URL");
  return j.url;
}

export async function createPortal(customerId: string, origin: string): Promise<string> {
  const j = await stripe("billing_portal/sessions", { customer: customerId, return_url: `${origin}/org/billing` });
  if (typeof j.url !== "string") throw new Error("Stripe returned no portal URL");
  return j.url;
}

// ───────── Stripe Connect: organisations get paid by their customers, QueueLess keeps a platform fee ─────────
export const PLATFORM_FEE_PERCENT = Math.min(Math.max(Number(process.env.PLATFORM_FEE_PERCENT ?? 5), 0), 50);
export const platformFee = (amount: number) => Math.round((amount * PLATFORM_FEE_PERCENT) / 100);
// Express accounts are created in this country. Stripe decides which countries are allowed; the default is the US.
const CONNECT_COUNTRY = (process.env.CONNECT_COUNTRY ?? "US").toUpperCase();

export async function createConnectAccount(orgId: string): Promise<string> {
  const j = await stripe("accounts", {
    type: "express", country: CONNECT_COUNTRY,
    "capabilities[card_payments][requested]": "true", "capabilities[transfers][requested]": "true",
    "metadata[org_id]": orgId,
  });
  if (typeof j.id !== "string") throw new Error("Stripe returned no account id");
  return j.id;
}

export async function createOnboardingLink(accountId: string, orgId: string, origin: string): Promise<string> {
  const back = `${origin}/org/billing?org=${encodeURIComponent(orgId)}`;
  const j = await stripe("account_links", { account: accountId, type: "account_onboarding", refresh_url: `${back}&connect=refresh`, return_url: `${back}&connect=return` });
  if (typeof j.url !== "string") throw new Error("Stripe returned no onboarding link");
  return j.url;
}

/** Asks Stripe directly, so the page is right even if the webhook has not arrived yet. */
export async function fetchAccountReady(accountId: string): Promise<boolean> {
  const j = await stripe(`accounts/${encodeURIComponent(accountId)}`);
  return j.charges_enabled === true && j.details_submitted === true;
}

export async function createServiceCheckout(i: {
  orgId: string; accountId: string; serviceId: string; serviceName: string; orgName: string; fee: number; cid: string; priority?: string;
}, origin: string): Promise<string> {
  const j = await stripe("checkout/sessions", {
    mode: "payment",
    success_url: `${origin}/pay/complete?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}/join/${encodeURIComponent(i.serviceId)}`,
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": CURRENCY,
    "line_items[0][price_data][unit_amount]": String(i.fee),
    "line_items[0][price_data][product_data][name]": `${i.serviceName} at ${i.orgName}`,
    "payment_intent_data[application_fee_amount]": String(platformFee(i.fee)),
    "payment_intent_data[transfer_data][destination]": i.accountId,
    "metadata[kind]": "service_fee", "metadata[org_id]": i.orgId, "metadata[service_id]": i.serviceId, "metadata[cid]": i.cid,
    ...(i.priority ? { "metadata[priority]": i.priority } : {}),
  });
  if (typeof j.url !== "string") throw new Error("Stripe returned no checkout URL");
  return j.url;
}

async function refund(paymentIntent: string) {
  await stripe("refunds", { payment_intent: paymentIntent, reverse_transfer: "true", refund_application_fee: "true" });
}

/** Verifies the Stripe-Signature header (HMAC-SHA256 of `${t}.${payload}`), with a 5 minute tolerance. */
export function verifySignature(payload: string, header: string | null, secret: string, now = Date.now()): boolean {
  if (!header) return false;
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !sigs.length || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest();
  return sigs.some((s) => {
    const b = Buffer.from(s, "hex");
    return b.length === expected.length && timingSafeEqual(b, expected);
  });
}

interface StripeEvent { id: string; type: string; data: { object: Record<string, any> } } // eslint-disable-line @typescript-eslint/no-explicit-any

const STATUS_MAP: Record<string, BillingStatus> = { active: "active", trialing: "active", past_due: "past_due", unpaid: "past_due", canceled: "canceled" };
const periodEnd = (inv: Record<string, any>) => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const t = inv.lines?.data?.[0]?.period?.end;
  return typeof t === "number" ? new Date(t * 1000).toISOString() : undefined;
};

/** Applies one Stripe event to our records. Shared by the real webhook and the simulated checkout. Returns what happened. */
export async function handleStripeEvent(ev: StripeEvent): Promise<string> {
  if (!(await store.recordBillingEvent(ev.id))) return "duplicate";
  try {
    return await apply(ev);
  } catch (e) {
    await store.forgetBillingEvent(ev.id); // let Stripe's retry try again
    throw e;
  }
}

async function apply(ev: StripeEvent): Promise<string> {
  const o = ev.data.object;
  const orgFor = async () =>
    (o.metadata?.org_id as string | undefined) ?? (o.subscription_details?.metadata?.org_id as string | undefined) ??
    (o.lines?.data?.[0]?.metadata?.org_id as string | undefined) ?? (await store.findOrgByStripe(o.customer, o.subscription ?? o.id));
  switch (ev.type) {
    case "checkout.session.completed": {
      if (o.mode === "payment") return servicePayment(o);
      const orgId = (o.metadata?.org_id as string | undefined) ?? (o.client_reference_id as string | undefined);
      const plan = o.metadata?.plan as string | undefined;
      if (!orgId || !plan || !isPaidPlan(plan) || o.mode !== "subscription") return "ignored";
      await store.setBilling(orgId, { plan: plan as Plan, status: "active", customerId: o.customer ?? null, subscriptionId: o.subscription ?? null });
      return "activated";
    }
    case "invoice.paid": {
      const orgId = await orgFor();
      if (!orgId) return "ignored";
      await store.setBilling(orgId, { status: "active", renewsAt: periodEnd(o) ?? null });
      return "renewed";
    }
    case "invoice.payment_failed": {
      const orgId = await orgFor();
      if (!orgId) return "ignored";
      await store.setBilling(orgId, { status: "past_due" });
      return "past_due";
    }
    case "customer.subscription.updated": {
      const orgId = await orgFor();
      const st = STATUS_MAP[o.status as string];
      if (!orgId || !st || st === "canceled") return "ignored";
      await store.setBilling(orgId, { status: st });
      return "updated";
    }
    case "account.updated": {
      const orgId = (o.metadata?.org_id as string | undefined) ?? (await store.findOrgByAccount(o.id));
      if (!orgId) return "ignored";
      await store.setConnect(orgId, { ready: o.charges_enabled === true && o.details_submitted === true });
      return "connect_updated";
    }
    case "customer.subscription.deleted": {
      const orgId = await orgFor();
      if (!orgId) return "ignored";
      await store.setBilling(orgId, { plan: "pilot", status: "canceled", subscriptionId: null, renewsAt: null });
      return "cancelled";
    }
    default:
      return "ignored";
  }
}

/** A customer paid a service fee: put them in the queue. If that is no longer possible, give the money back. */
async function servicePayment(o: Record<string, any>): Promise<string> { // eslint-disable-line @typescript-eslint/no-explicit-any
  const m = o.metadata ?? {};
  if (m.kind !== "service_fee" || o.payment_status !== "paid" || !m.service_id || !m.cid) return "ignored";
  const pay = { amount: Number(o.amount_total), ref: String(o.id) };
  try {
    try {
      await store.joinQueue(m.service_id, "remote", m.cid, undefined, m.priority || undefined, pay);
    } catch (e) {
      // The priority line may have been switched off since checkout: a paying customer still gets a place in the regular line.
      if (!m.priority) throw e;
      await store.joinQueue(m.service_id, "remote", m.cid, undefined, undefined, pay);
    }
    return "joined";
  } catch {
    if (typeof o.payment_intent === "string" && billingMode() === "stripe") {
      await refund(o.payment_intent);
      return "refunded";
    }
    return "join_failed";
  }
}

/** The online fee to show customers for a service: only when billing is on, a fee is set and the organisation can be paid. */
export async function onlineFeeLabel(serviceId: string): Promise<string | undefined> {
  if (billingMode() === "off") return undefined;
  const info = await store.serviceFeeInfo(serviceId);
  if (!info?.fee || !(await store.getConnect(info.orgId)).ready) return undefined;
  return money(info.fee);
}
