import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddCounterForm, AddServiceForm, BranchForm } from "@/components/org-forms";
import { Card, Page, PageHeader, btnGhost } from "@/components/ui";
import { getBranchAdmin, getConnect } from "@/lib/store";
import { assertBranch, requireRole } from "@/lib/session";
import { setPriorityLaneAction, setQueueLimitAction, setServiceFeeAction, toggleServiceAction } from "@/app/actions";

export const metadata: Metadata = { title: "Manage branch" };
export const dynamic = "force-dynamic";

export default async function BranchAdminPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("org", `/org/branches/${id}`);
  await assertBranch(id).catch(() => notFound());
  const b = await getBranchAdmin(id);
  if (!b) notFound();
  const payoutsReady = (await getConnect(b.orgId)).ready;
  return (
    <Page>
      <Link href="/org" className="inline-flex items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-white/70">← Dashboard</Link>
      <div className="mt-3"><PageHeader title={b.name} sub="Branch settings, services and counters" actions={<Link href={`/org/branches/${b.id}/qr`} className={btnGhost}>QR posters</Link>} /></div>
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card><h2 className="font-display mb-4 text-2xl font-bold text-ink">Details &amp; hours</h2><BranchForm orgId={b.orgId} branch={b} /></Card>
        <div className="space-y-6">
          <Card>
            <h2 className="font-display mb-3 text-2xl font-bold text-ink">Services</h2>
            <ul className="mb-4 space-y-2">
              {b.services.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-paper px-3 py-2">
                  <span><span className="font-semibold text-slate-900">{s.prefix} · {s.name}</span><span className="block text-xs text-slate-700">avg {s.avg} min · {s.active ? "visible to customers" : "hidden"}</span></span>
                  <form action={toggleServiceAction.bind(null, b.id, s.id, !s.active)}><button className={btnGhost}>{s.active ? "Hide" : "Show"}<span className="sr-only"> {s.name}</span></button></form>
                  <form action={setPriorityLaneAction.bind(null, b.id, s.id, !s.priority_lane)} className="basis-full">
                    <button className={btnGhost} aria-pressed={s.priority_lane}>{s.priority_lane ? "Priority line: on" : "Priority line: off"}<span className="sr-only"> for {s.name}. Press to turn {s.priority_lane ? "off" : "on"}</span></button>
                    <span className="ml-2 text-xs text-slate-700">Elderly, pregnant, disabled or urgent customers go ahead of the regular line.</span>
                  </form>
                  {payoutsReady ? (
                    <form action={setServiceFeeAction.bind(null, b.id, s.id)} className="flex basis-full flex-wrap items-center gap-2">
                      <label htmlFor={`fee-${s.id}`} className="text-xs text-slate-700">Online fee (₦ or your plan currency)</label>
                      <input id={`fee-${s.id}`} name="fee" type="number" min={1} max={100000} step="0.01" defaultValue={s.fee ? s.fee / 100 : ""} placeholder="free" className="min-h-9 w-28 rounded-xl border border-black/10 bg-white px-2 text-sm" />
                      <button className={btnGhost}>Save<span className="sr-only"> fee for {s.name}</span></button>
                    </form>
                  ) : <p className="basis-full text-xs text-slate-700">To charge an online fee, <Link href={`/org/billing?org=${b.orgId}`} className="font-semibold underline">set up payouts</Link> first.</p>}
                  <form action={setQueueLimitAction.bind(null, b.id, s.id)} className="flex basis-full items-center gap-2">
                    <label htmlFor={`lim-${s.id}`} className="text-xs text-slate-700">Stop remote joining at</label>
                    <input id={`lim-${s.id}`} name="limit" type="number" min={1} max={5000} defaultValue={s.max_waiting ?? ""} placeholder="no limit" className="min-h-9 w-24 rounded-xl border border-black/10 bg-white px-2 text-sm" />
                    <span className="text-xs text-slate-700">waiting</span>
                    <button className={btnGhost}>Save<span className="sr-only"> limit for {s.name}</span></button>
                  </form>
                </li>
              ))}
            </ul>
            <AddServiceForm branchId={b.id} />
          </Card>
          <Card>
            <h2 className="font-display mb-3 text-2xl font-bold text-ink">Counters</h2>
            <ul className="mb-4 flex flex-wrap gap-2">{b.counters.map((c) => <li key={c.id} className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-800">{c.name}</li>)}</ul>
            <AddCounterForm branchId={b.id} />
            <p className="mt-3 text-xs text-slate-700">Staff-to-counter assignment arrives with real staff accounts.</p>
          </Card>
        </div>
      </div>
    </Page>
  );
}
