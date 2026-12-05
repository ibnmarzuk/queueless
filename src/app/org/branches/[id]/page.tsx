import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddCounterForm, AddServiceForm, BranchForm } from "@/components/org-forms";
import { Card, Page, PageHeader, btnGhost } from "@/components/ui";
import { getBranchAdmin } from "@/lib/store";
import { requireRole } from "@/lib/session";
import { toggleServiceAction } from "@/app/actions";

export const metadata: Metadata = { title: "Manage branch" };
export const dynamic = "force-dynamic";

export default async function BranchAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("org", `/org/branches/${id}`);
  const b = await getBranchAdmin(id);
  if (!b) notFound();
  return (
    <Page>
      <Link href="/org" className="text-sm font-medium text-teal-800 underline">← Dashboard</Link>
      <div className="mt-3"><PageHeader title={b.name} sub="Branch settings, services and counters" actions={<Link href={`/org/branches/${b.id}/qr`} className={btnGhost}>QR posters</Link>} /></div>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card><h2 className="mb-4 text-lg font-semibold text-slate-900">Details &amp; hours</h2><BranchForm orgId={b.orgId} branch={b} /></Card>
        <div className="space-y-6">
          <Card>
            <h2 className="mb-3 text-lg font-semibold text-slate-900">Services</h2>
            <ul className="mb-4 space-y-2">
              {b.services.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
                  <span><span className="font-semibold text-slate-900">{s.prefix} · {s.name}</span><span className="block text-xs text-slate-700">avg {s.avg} min · {s.active ? "visible to customers" : "hidden"}</span></span>
                  <form action={toggleServiceAction.bind(null, b.id, s.id, !s.active)}><button className={btnGhost}>{s.active ? "Hide" : "Show"}<span className="sr-only"> {s.name}</span></button></form>
                </li>
              ))}
            </ul>
            <AddServiceForm branchId={b.id} />
          </Card>
          <Card>
            <h2 className="mb-3 text-lg font-semibold text-slate-900">Counters</h2>
            <ul className="mb-4 flex flex-wrap gap-2">{b.counters.map((c) => <li key={c.id} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-800">{c.name}</li>)}</ul>
            <AddCounterForm branchId={b.id} />
            <p className="mt-3 text-xs text-slate-700">Staff-to-counter assignment arrives with real staff accounts.</p>
          </Card>
        </div>
      </div>
    </Page>
  );
}
