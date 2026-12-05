import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IconQr } from "@/components/icons";
import { JoinButton } from "@/components/join-button";
import { Card, Page } from "@/components/ui";
import { getService } from "@/lib/store";

export const metadata: Metadata = { title: "Join queue" };

// Target of the branch QR code: /join/<serviceId>
export default async function JoinPage({ params }: { params: Promise<{ serviceId: string }> }) {
  const r = await getService((await params).serviceId);
  if (!r?.branch) notFound();
  const s = r.branch.services.find((x) => x.id === r.service.id);
  if (!s) notFound();
  return (
    <Page narrow>
      <Card className="space-y-4 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><IconQr /></span>
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">{r.branch.organisation_name} · {r.branch.branch_name}</p>
        <h1 className="text-3xl font-bold text-slate-900">{s.name}</h1>
        <p className="text-slate-700"><strong>{s.waiting}</strong> waiting · about <strong>{s.est_wait_minutes} min</strong></p>
        <JoinButton serviceId={s.id} source="qr" label="Get my ticket" disabled={!r.branch.is_open} />
        {!r.branch.is_open && <p className="text-sm text-slate-700">This branch is closed right now.</p>}
      </Card>
    </Page>
  );
}
