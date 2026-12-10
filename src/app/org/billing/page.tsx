import type { Metadata } from "next";
import Link from "next/link";
import { Card, Page, PageHeader, btnGhost, btnPrimary } from "@/components/ui";
import { PAID_PLANS, PLAN_INFO, PLATFORM_FEE_PERCENT, billingMode, money } from "@/lib/billing";
import { getBilling, getConnect, getOrganisation, listOrganisations } from "@/lib/store";
import { currentUser, requireRole } from "@/lib/session";
import { openPortalAction, refreshPayoutStatus, startCheckoutAction, startPayoutSetupAction } from "@/app/actions";

export const metadata: Metadata = { title: "Plan and billing" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, { label: string; cls: string }> = {
  free: { label: "Free pilot", cls: "bg-slate-100 text-slate-900" },
  active: { label: "Active", cls: "bg-emerald-100 text-emerald-900" },
  past_due: { label: "Payment failed", cls: "bg-red-100 text-red-900" },
  canceled: { label: "Cancelled", cls: "bg-amber-100 text-amber-900" },
};
const ERRORS: Record<string, string> = {
  unavailable: "Billing is not switched on yet.",
  checkout: "We could not start the payment page. Nothing was charged. Please try again.",
  connect: "We could not set up payouts. Nothing was changed. Please try again.",
  connect_first: "Set up payouts before you charge an online fee.",
  portal: "We could not open the billing portal. Please try again.",
};

export default async function Billing({ searchParams }: { searchParams: Promise<{ org?: string; paid?: string; error?: string; connect?: string }> }) {
  await requireRole("org", "/org/billing");
  const sp = await searchParams;
  const me = await currentUser();
  const orgs = await listOrganisations();
  const org = me && me.role === "org" ? (await getOrganisation(me.orgId ?? ""))! : (await getOrganisation(sp.org ?? "")) ?? (await getOrganisation("org-adeyemi")) ?? orgs[0];
  if (sp.connect === "return") await refreshPayoutStatus(org.id);
  const b = await getBilling(org.id);
  const c = await getConnect(org.id);
  const mode = billingMode();
  const st = STATUS[b.status];
  const renews = b.renews_at ? new Date(b.renews_at).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" }) : null;
  return (
    <Page>
      <Link href={`/org?org=${org.id}`} className="inline-flex items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-white/70">← Dashboard</Link>
      <div className="mt-3"><PageHeader eyebrow={org.name} title="Plan and billing" sub="Choose a plan for your organisation." /></div>

      {mode === "simulated" && <p role="note" className="mb-4 rounded-2xl bg-amber-100 p-4 text-sm font-medium text-amber-900">Test mode: payments here are simulated. No card is used and no money moves.</p>}
      {mode === "stripe" && process.env.STRIPE_SECRET_KEY?.startsWith("sk_test_") && <p role="note" className="mb-4 rounded-2xl bg-amber-100 p-4 text-sm font-medium text-amber-900">Stripe test mode: use the test card 4242 4242 4242 4242. No real money moves.</p>}
      {sp.paid && <p role="status" className="mb-4 rounded-2xl bg-emerald-50 p-4 font-medium text-emerald-900">Thank you. Your payment is being confirmed and your plan will update in a moment.</p>}
      {sp.error && <p role="alert" className="mb-4 rounded-2xl bg-red-50 p-4 font-medium text-red-800">{ERRORS[sp.error] ?? "Something went wrong."}</p>}

      <Card className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-700">Current plan</p>
          <p className="font-display text-3xl font-bold capitalize text-ink">{b.plan}</p>
          {renews && b.status === "active" && <p className="text-sm text-slate-700">Renews on {renews}</p>}
          {b.status === "past_due" && <p className="text-sm font-medium text-red-800">Your last payment failed. Update your card to keep your plan.</p>}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${st.cls}`}>{st.label}</span>
          {mode === "stripe" && b.has_customer && <form action={openPortalAction.bind(null, org.id)}><button className={btnGhost}>Manage billing</button></form>}
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {PAID_PLANS.map((p) => {
          const info = PLAN_INFO[p];
          const current = b.plan === p && b.status === "active";
          return (
            <Card key={p} className="flex flex-col gap-3">
              <h2 className="font-display text-2xl font-bold text-ink">{info.label}</h2>
              <p className="font-display text-4xl font-extrabold text-ink">{money(info.amount)}<span className="text-base font-medium text-slate-700"> / month</span></p>
              <p className="flex-1 text-sm text-slate-700">{info.blurb}</p>
              {current ? <p className="rounded-full bg-emerald-100 px-4 py-2 text-center text-sm font-semibold text-emerald-900">Your current plan</p> : (
                <form action={startCheckoutAction.bind(null, org.id, p)}>
                  <button className={`${btnPrimary} w-full`} disabled={mode === "off"}>{mode === "off" ? "Billing not switched on" : `Choose ${info.label}`}</button>
                </form>
              )}
            </Card>
          );
        })}
      </div>
      <Card className="mt-8 space-y-3">
        <h2 className="font-display text-2xl font-bold text-ink">Get paid by customers</h2>
        <p className="text-sm text-slate-700">Connect a payout account to charge an online fee for a service. Customers pay by card and get their ticket straight away. QueueLess keeps a {PLATFORM_FEE_PERCENT}% platform fee and the rest goes to you.</p>
        <div className="flex flex-wrap items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-sm font-semibold ${c.ready ? "bg-emerald-100 text-emerald-900" : c.has_account ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-900"}`}>{c.ready ? "Payouts ready" : c.has_account ? "Setup not finished" : "Not set up"}</span>
          {!c.ready && <form action={startPayoutSetupAction.bind(null, org.id)}><button className={btnPrimary} disabled={mode === "off"}>{mode === "off" ? "Billing not switched on" : c.has_account ? "Continue setup" : "Set up payouts"}</button></form>}
          {c.ready && <Link href="/org" className={btnGhost}>Set fees on your branches</Link>}
        </div>
      </Card>
      <p className="mt-4 text-sm text-slate-700">The Pilot plan is free while we learn together. Prices shown are placeholders until pricing is confirmed.</p>
    </Page>
  );
}
