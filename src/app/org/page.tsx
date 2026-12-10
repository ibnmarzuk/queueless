import type { Metadata } from "next";
import Link from "next/link";
import { IconBuilding, IconPin } from "@/components/icons";
import { Bars, Card, Page, PageHeader, Stat, btnGhost, btnPrimary } from "@/components/ui";
import { analytics, getOrganisation, listOrgBranches, listOrganisations } from "@/lib/store";
import { currentUser, requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Organisation dashboard" };
export const dynamic = "force-dynamic";

const dash = (v: number | null, unit = "") => (v == null ? "–" : `${v}${unit}`);
const STATUS: Record<string, string> = { approved: "bg-emerald-100 text-emerald-900", pending: "bg-amber-100 text-amber-900", suspended: "bg-red-100 text-red-900" };

export default async function OrgDashboard({ searchParams }: { searchParams: Promise<{ org?: string; days?: string }> }) {
  await requireRole("org", "/org");
  const sp = await searchParams;
  const me = await currentUser();
  const orgs = await listOrganisations();
  // Real accounts: an organisation admin sees only their own organisation (the switcher is for the super admin).
  const org = me && me.role === "org" ? (await getOrganisation(me.orgId ?? ""))! : await getOrganisation(sp.org ?? "") ?? await getOrganisation("org-adeyemi") ?? orgs[0];
  const days = [7, 14, 30].includes(Number(sp.days)) ? Number(sp.days) : 7;
  const a = await analytics({ orgId: org.id }, days);
  const branches = await listOrgBranches(org.id);
  const fmtDay = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-NG", { weekday: "short" });
  return (
    <Page>
      <PageHeader
        title={org.name}
        eyebrow="Organisation" sub="Dashboard, analytics and branches."
        actions={
          <form method="get" className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor="org" className="mb-1 block text-sm font-medium text-slate-800">Organisation (demo switcher)</label>
              <select id="org" name="org" defaultValue={org.id} className="min-h-11 rounded-2xl border border-black/10 bg-white px-4 text-base">{orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
            </div>
            <div>
              <label htmlFor="days" className="mb-1 block text-sm font-medium text-slate-800">Period</label>
              <select id="days" name="days" defaultValue={days} className="min-h-11 rounded-2xl border border-black/10 bg-white px-4 text-base">{[7, 14, 30].map((d) => <option key={d} value={d}>Last {d} days</option>)}</select>
            </div>
            <button className={btnGhost}>Apply</button>
          </form>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-2 text-sm">
        <span className={`rounded-full px-3 py-1 font-semibold capitalize ${STATUS[org.status]}`}>{org.status}</span>
        <span className="rounded-full bg-slate-100 px-3 py-1 font-semibold capitalize text-slate-800">{org.plan} plan</span>
        {org.status !== "approved" && <span className="text-slate-700">Not visible to customers until approved.</span>}
      </div>

      <section aria-labelledby="perf">
        <h2 id="perf" className="sr-only">Performance</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <Stat label="Tickets" value={a.totals.tickets} />
          <Stat label="Avg wait" value={dash(a.totals.avg_wait_min, " min")} />
          <Stat label="Avg service" value={dash(a.totals.avg_service_min, " min")} />
          <Stat label="Completion" value={dash(a.totals.completion_rate, "%")} />
          <Stat label="No-show rate" value={dash(a.totals.no_show_rate, "%")} />
          <Stat label="Satisfaction" value={a.totals.avg_rating == null ? "–" : `${a.totals.avg_rating}/5`} hint={`${a.totals.ratings} ratings`} />
        </div>
        <p className="mt-2 text-xs text-slate-700">Includes sample history so the dashboard is not empty in the demo. Real activity adds to it live.</p>
      </section>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card><h2 className="font-display mb-3 text-xl font-bold text-ink">Tickets per day</h2><Bars label="Tickets per day" data={a.by_day.map((d) => ({ label: fmtDay(d.date), value: d.tickets }))} /></Card>
        <Card><h2 className="font-display mb-3 text-xl font-bold text-ink">Busiest hours</h2><Bars label="Tickets by hour of day" data={a.by_hour.map((h) => ({ label: String(h.hour), value: h.tickets }))} /></Card>
      </div>

      <Card className="mt-4 overflow-x-auto">
        <h2 className="font-display mb-3 text-xl font-bold text-ink">By service</h2>
        {a.by_service.length === 0 ? <p className="text-slate-700">No activity in this period.</p> : (
          <table className="w-full min-w-96 text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-slate-700"><th className="py-2 font-medium">Service</th><th className="py-2 font-medium">Tickets</th><th className="py-2 font-medium">Avg wait</th></tr></thead>
            <tbody>{a.by_service.map((s) => <tr key={s.name} className="border-b border-slate-100"><td className="py-2 font-medium text-slate-900">{s.name}</td><td className="py-2">{s.tickets}</td><td className="py-2">{dash(s.avg_wait_min, " min")}</td></tr>)}</tbody>
          </table>
        )}
      </Card>

      <section aria-labelledby="br" className="mt-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="br" className="font-display text-2xl font-bold text-ink">Branches</h2>
          <div className="flex gap-2">
            {me && <Link href="/team" className={btnGhost}>Team &amp; logins</Link>}
            <Link href={`/org/billing?org=${org.id}`} className={btnGhost}>Plan &amp; billing</Link>
            <Link href={`/org/branches/new?org=${org.id}`} className={btnPrimary}>Add branch</Link>
          </div>
        </div>
        <ul className="grid gap-3 md:grid-cols-2">
          {branches.map((b) => (
            <li key={b.id}>
              <Link href={`/org/branches/${b.id}`} className="flex h-full items-start gap-3 rounded-3xl border border-black/5 bg-white p-4 shadow-sm hover:border-teal-600">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-lime-accent"><IconBuilding /></span>
                <span className="min-w-0">
                  <span className="block font-semibold text-slate-900">{b.name}</span>
                  <span className="flex items-center gap-1 text-sm text-slate-700"><IconPin className="size-4" />{b.street}, {b.city}</span>
                  <span className="text-sm text-slate-700">{b.services.length} {b.services.length === 1 ? "service" : "services"} · {b.counters.length} {b.counters.length === 1 ? "counter" : "counters"} · {b.open}–{b.close}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <Card className="mt-8">
        <h2 className="font-display text-xl font-bold text-ink">Subscription</h2>
        <p className="mt-1 text-slate-700">You are on the <strong className="capitalize">{org.plan}</strong> plan. Pilot organisations use QueueLess free while we learn together. Billing and paid plans are not enabled yet.</p>
      </Card>
    </Page>
  );
}
