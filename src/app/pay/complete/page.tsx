import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, Page, btnGhost } from "@/components/ui";
import { ticketByPayRef } from "@/lib/store";

export const metadata: Metadata = { title: "Confirming payment" };
export const dynamic = "force-dynamic";

// Stripe sends people here after paying. The ticket is created by the webhook, so wait for it to appear.
export default async function PayComplete({ searchParams }: { searchParams: Promise<{ session_id?: string; n?: string }> }) {
  const sp = await searchParams;
  const ref = sp.session_id?.slice(0, 200);
  if (!ref) redirect("/search");
  const id = await ticketByPayRef(ref);
  if (id) redirect(`/ticket/${id}`);
  const n = Math.min(Number(sp.n) || 0, 12);
  return (
    <Page narrow>
      {n < 12 && <meta httpEquiv="refresh" content={`2;url=/pay/complete?session_id=${encodeURIComponent(ref)}&n=${n + 1}`} />}
      <Card className="space-y-3 text-center">
        {n < 12 ? (
          <>
            <h1 className="text-3xl font-bold text-ink">Confirming your payment…</h1>
            <p role="status" className="text-slate-700">This usually takes a few seconds. Your ticket will appear here automatically.</p>
          </>
        ) : (
          <>
            <h1 className="text-3xl font-bold text-ink">Still confirming</h1>
            <p className="text-slate-700">We have not seen your ticket yet. If the payment could not be turned into a place in the queue, it is refunded automatically. If you were charged and have no ticket, tell us and quote this reference: <strong className="break-all">{ref}</strong></p>
            <div className="flex justify-center gap-2"><Link href="/my-tickets" className={btnGhost}>My tickets</Link><Link href="/help" className={btnGhost}>Get help</Link></div>
          </>
        )}
      </Card>
    </Page>
  );
}
