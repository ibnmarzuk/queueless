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

async function stripe(path: string, body: Record<string, string>) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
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
