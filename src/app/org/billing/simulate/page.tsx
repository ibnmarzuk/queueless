import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, Page, btnPrimary } from "@/components/ui";
import { PLAN_INFO, billingMode, isPaidPlan, money } from "@/lib/billing";
import { requireRole } from "@/lib/session";
import { simulatePaymentAction } from "@/app/actions";

export const metadata: Metadata = { title: "Simulated checkout" };
export const dynamic = "force-dynamic";

// Stands in for Stripe's hosted checkout page when billing runs in simulated mode.
export default async function Simulate({ searchParams }: { searchParams: Promise<{ org?: string; plan?: string }> }) {
  await requireRole("org", "/org/billing");
  const sp = await searchParams;
  if (billingMode() !== "simulated" || !sp.org || !sp.plan || !isPaidPlan(sp.plan)) notFound();
  const info = PLAN_INFO[sp.plan];
  return (
    <Page narrow>
      <Card className="space-y-4 text-center">
        <p className="rounded-2xl bg-amber-100 p-3 text-sm font-semibold text-amber-900">SIMULATED CHECKOUT. No card is used and no money moves.</p>
        <h1 className="text-3xl font-bold text-ink">QueueLess {info.label}</h1>
        <p className="font-display text-4xl font-extrabold text-ink">{money(info.amount)}<span className="text-base font-medium text-slate-700"> / month</span></p>
        <p className="text-sm text-slate-700">Pressing the button below sends the same events Stripe sends after a successful payment, so you can see the plan change end to end.</p>
        <form action={simulatePaymentAction.bind(null, sp.org, sp.plan)}><button className={`${btnPrimary} w-full`}>Simulate successful payment</button></form>
      </Card>
    </Page>
  );
}
