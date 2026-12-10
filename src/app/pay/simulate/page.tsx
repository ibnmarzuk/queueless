import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, Page, btnPrimary } from "@/components/ui";
import { billingMode, money, platformFee, PLATFORM_FEE_PERCENT } from "@/lib/billing";
import { serviceFeeInfo } from "@/lib/store";
import { simulateServicePaymentAction } from "@/app/actions";

export const metadata: Metadata = { title: "Simulated payment" };
export const dynamic = "force-dynamic";

// Stands in for Stripe's hosted checkout page for a customer's service fee when billing runs in simulated mode.
export default async function SimulatePay({ searchParams }: { searchParams: Promise<{ service?: string; priority?: string }> }) {
  const sp = await searchParams;
  if (billingMode() !== "simulated" || !sp.service) notFound();
  const info = await serviceFeeInfo(sp.service);
  if (!info?.fee) notFound();
  return (
    <Page narrow>
      <Card className="space-y-4 text-center">
        <p className="rounded-2xl bg-amber-100 p-3 text-sm font-semibold text-amber-900">SIMULATED PAYMENT. No card is used and no money moves.</p>
        <h1 className="text-3xl font-bold text-ink">{info.serviceName}</h1>
        <p className="text-slate-700">{info.orgName}</p>
        <p className="font-display text-4xl font-extrabold text-ink">{money(info.fee)}</p>
        <p className="text-sm text-slate-700">In the real flow, {money(info.fee - platformFee(info.fee))} goes to {info.orgName} and {money(platformFee(info.fee))} ({PLATFORM_FEE_PERCENT}%) stays with QueueLess as the platform fee.</p>
        <form action={simulateServicePaymentAction.bind(null, sp.service, sp.priority ?? "")}><button className={`${btnPrimary} w-full`}>Simulate successful payment</button></form>
      </Card>
    </Page>
  );
}
