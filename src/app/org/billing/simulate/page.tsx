import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/ui";
import { SimCheckout } from "@/components/sim-checkout";
import { PLAN_INFO, billingMode, isPaidPlan, money } from "@/lib/billing";
import { requireRole } from "@/lib/session";
import { simulatePaymentAction } from "@/app/actions";

export const metadata: Metadata = { title: "Simulated checkout" };
export const dynamic = "force-dynamic";

// Stands in for a hosted card checkout when billing runs in simulated mode.
export default async function Simulate({ searchParams }: { searchParams: Promise<{ org?: string; plan?: string }> }) {
  await requireRole("org", "/org/billing");
  const sp = await searchParams;
  if (billingMode() !== "simulated" || !sp.org || !sp.plan || !isPaidPlan(sp.plan)) notFound();
  const info = PLAN_INFO[sp.plan];
  return (
    <Page>
      <SimCheckout
        merchant="QueueLess" title={`QueueLess ${info.label} plan, billed monthly`} amount={money(info.amount)} per="per month"
        lines={[{ label: `${info.label} plan`, value: money(info.amount) }, { label: "Billed", value: "monthly" }, { label: "Total due today", value: money(info.amount) }]}
        payLabel={`Subscribe for ${money(info.amount)} / month`} action={simulatePaymentAction.bind(null, sp.org, sp.plan)}
        backHref={`/org/billing?org=${encodeURIComponent(sp.org)}`} backLabel="Back to plans"
      />
    </Page>
  );
}
