import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Page } from "@/components/ui";
import { SimCheckout } from "@/components/sim-checkout";
import { billingMode, money, platformFee, PLATFORM_FEE_PERCENT } from "@/lib/billing";
import { serviceFeeInfo } from "@/lib/store";
import { simulateServicePaymentAction } from "@/app/actions";

export const metadata: Metadata = { title: "Simulated payment" };
export const dynamic = "force-dynamic";

// Stands in for a hosted card checkout for a customer's service fee when billing runs in simulated mode.
export default async function SimulatePay({ searchParams }: { searchParams: Promise<{ service?: string; priority?: string }> }) {
  const sp = await searchParams;
  if (billingMode() !== "simulated" || !sp.service) notFound();
  const info = await serviceFeeInfo(sp.service);
  if (!info?.fee) notFound();
  const fee = platformFee(info.fee);
  return (
    <Page>
      <SimCheckout
        merchant={info.orgName} title={`${info.serviceName}: place in the queue`} amount={money(info.fee)}
        lines={[{ label: info.serviceName, value: money(info.fee) }, { label: `Goes to ${info.orgName}`, value: money(info.fee - fee) }, { label: `QueueLess platform fee (${PLATFORM_FEE_PERCENT}%)`, value: money(fee) }]}
        payLabel={`Pay ${money(info.fee)}`} action={simulateServicePaymentAction.bind(null, sp.service, sp.priority ?? "")}
        backHref={`/branch/${info.branchId}`} backLabel="Back to the branch"
      />
    </Page>
  );
}
