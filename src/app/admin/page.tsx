import type { Metadata } from "next";
import { INDUSTRIES, type OrgStatus, type Plan } from "@/lib/types";
import { Card, Page, PageHeader, Stat, btnDanger, btnGhost, btnPrimary } from "@/components/ui";
import { listOrganisations, listSupport, platformStats, recentAudit } from "@/lib/store";
import Link from "next/link";
import { liveAuth, requireRole } from "@/lib/session";
import { setOrgPlanAction, setOrgStatusAction, setSupportResolvedAction } from "../actions";

export const metadata: Metadata = { title: "Platform admin" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { approved: "bg-emerald-100 text-emerald-900", pending: "bg-amber-100 text-amber-900", suspended: "bg-red-100 text-red-900" };
const PLANS: Plan[] = ["pilot", "starter", "growth"];
const time = (iso: string) => new Date(iso).toLocaleString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export default async function Admin() {
  await requireRole("admin", "/admin");
  const stats = await platformStats();
  const orgs = await listOrganisations();
  const pending = orgs.filter((o) => o.status === "pending");
  const audit = await recentAudit(20);
  const help = await listSupport();
  const openHelp = help.filter((h) => !h.resolved);
  return (
    <Page>
      <PageHeader eyebrow="QueueLess team" title="Platform admin" sub="Review organisations and keep an eye on activity." actions={liveAuth() ? <Link href="/team" className={btnPrimary}>Team &amp; logins</Link> : undefined} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="Live organisations" value={stats.organisations} />
        <Stat label="Awaiting review" value={stats.pending} />
        <Stat label="Branches" value={stats.branches} />
        <Stat label="Tickets today" value={stats.tickets_today} />
        <Stat label="Tickets, 7 days" value={stats.tickets_week} hint="includes sample history" />
        <Stat label="Queue events" value={stats.events} />
      </div>

      <section aria-labelledby="rev" className="mt-8">
        <h2 id="rev" className="font-display mb-3 text-2xl font-bold text-ink">Awaiting review ({pending.length})</h2>
        {pending.length === 0 ? <Card><p className="text-slate-700">Nothing to review right now.</p></Card> : (
          <ul className="space-y-3">
            {pending.map((o) => (
              <li key={o.id}>
                <Card className="flex flex-wrap items-center justify-between gap-3">
                  <div><p className="font-display text-2xl font-bold text-ink">{o.name}</p><p className="text-sm text-slate-700">{INDUSTRIES.find((i) => i.value === o.industry)?.label} · {o.branches} branch · registered {time(o.created_at)}</p></div>
                  <div className="flex gap-2">
                    <form action={setOrgStatusAction.bind(null, o.id, "approved")}><button className={btnPrimary}>Approve<span className="sr-only"> {o.name}</span></button></form>
                    <form action={setOrgStatusAction.bind(null, o.id, "suspended")}><button className={btnDanger}>Reject<span className="sr-only"> {o.name}</span></button></form>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="help" className="mt-8">
        <h2 id="help" className="font-display mb-3 text-2xl font-bold text-ink">Help requests ({openHelp.length} open)</h2>
        {help.length === 0 ? <Card><p className="text-slate-700">No messages yet.</p></Card> : (
          <ul className="space-y-3">
            {help.map((h) => (
              <li key={h.id}>
                <Card className={`flex flex-wrap items-start justify-between gap-3 ${h.resolved ? "opacity-70" : ""}`}>
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-wrap break-words text-slate-900">{h.message}</p>
                    <p className="mt-1 text-xs text-slate-700">{time(h.created_at)}{h.ticket_ref ? ` · ticket ${h.ticket_ref}` : ""}{h.contact ? ` · ${h.contact}` : " · no contact left"}</p>
                  </div>
                  <form action={setSupportResolvedAction.bind(null, h.id, !h.resolved)}><button className={btnGhost}>{h.resolved ? "Reopen" : "Mark resolved"}</button></form>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="all" className="mt-8">
        <h2 id="all" className="font-display mb-3 text-2xl font-bold text-ink">All organisations</h2>
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-slate-700"><th className="p-3 font-medium">Organisation</th><th className="p-3 font-medium">Status</th><th className="p-3 font-medium">Plan</th><th className="p-3 font-medium">Actions</th></tr></thead>
            <tbody>
              {orgs.map((o) => (
                <tr key={o.id} className="border-b border-slate-100 align-top">
                  <td className="p-3"><p className="font-semibold text-slate-900">{o.name}</p><p className="text-xs text-slate-700">{INDUSTRIES.find((i) => i.value === o.industry)?.label} · {o.branches} branches</p></td>
                  <td className="p-3"><span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${STATUS[o.status]}`}>{o.status}</span></td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      {PLANS.map((p) => (
                        <form key={p} action={setOrgPlanAction.bind(null, o.id, p)}>
                          <button aria-pressed={o.plan === p} className={`min-h-9 rounded-lg px-2.5 text-xs font-semibold capitalize ${o.plan === p ? "bg-slate-900 text-white" : "border border-slate-300 text-slate-800 hover:bg-slate-50"}`}>{p}<span className="sr-only"> plan for {o.name}</span></button>
                        </form>
                      ))}
                    </div>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      {(["approved", "suspended"] as OrgStatus[]).filter((s) => s !== o.status).map((s) => (
                        <form key={s} action={setOrgStatusAction.bind(null, o.id, s)}><button className={s === "approved" ? btnGhost : btnDanger}>{s === "approved" ? "Approve" : "Suspend"}<span className="sr-only"> {o.name}</span></button></form>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </section>

      <section aria-labelledby="aud" className="mt-8">
        <h2 id="aud" className="font-display mb-3 text-2xl font-bold text-ink">Recent activity</h2>
        <Card>
          <ul className="divide-y divide-slate-100 text-sm">
            {audit.map((a, i) => <li key={i} className="flex justify-between gap-3 py-2"><span className="text-slate-900">{a.text}</span><span className="shrink-0 text-slate-700">{time(a.at)}</span></li>)}
          </ul>
        </Card>
      </section>
    </Page>
  );
}
