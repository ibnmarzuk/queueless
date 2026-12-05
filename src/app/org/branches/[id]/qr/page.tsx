import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton, QR } from "@/components/qr";
import { Page } from "@/components/ui";
import { getBranchAdmin } from "@/lib/store";
import { assertBranch, requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "QR posters" };
export const dynamic = "force-dynamic";

export default async function QrPosters({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("org", `/org/branches/${id}/qr`);
  await assertBranch(id).catch(() => notFound());
  const b = await getBranchAdmin(id);
  if (!b) notFound();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const services = b.services.filter((s) => s.active);
  return (
    <Page>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <Link href={`/org/branches/${b.id}`} className="inline-flex items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-white/70">← {b.name}</Link>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">QR posters</h1>
          <p className="text-slate-700">Print one per service and place it at the entrance or counter. Customers scan to join without installing anything.</p>
        </div>
        <PrintButton />
      </div>
      <ul className="grid gap-6 sm:grid-cols-2">
        {services.map((s) => (
          <li key={s.id} className="flex break-inside-avoid flex-col items-center gap-3 rounded-3xl border-2 border-slate-900 bg-white p-8 text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">{b.name}</p>
            <h2 className="text-2xl font-bold text-slate-900">{s.name}</h2>
            <QR value={`${origin}/join/${s.id}`} size={220} label={`QR code to join the ${s.name} queue`} />
            <p className="font-display text-2xl font-bold text-ink">Scan to join the queue</p>
            <p className="text-sm text-slate-700">No app needed · QueueLess</p>
          </li>
        ))}
      </ul>
    </Page>
  );
}
