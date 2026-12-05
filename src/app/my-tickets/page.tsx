import type { Metadata } from "next";
import Link from "next/link";
import { Page, PageHeader, StatusBadge } from "@/components/ui";
import { myTickets } from "@/lib/store";
import { getCustomerId } from "@/lib/session";

export const metadata: Metadata = { title: "My tickets" };

export default async function MyTickets() {
  const cid = await getCustomerId();
  const tickets = cid ? await myTickets(cid) : [];
  const active = tickets.filter((t) => ["waiting", "notified", "called", "serving"].includes(t.status));
  const past = tickets.filter((t) => !active.includes(t));
  const row = (t: (typeof tickets)[number]) => (
    <li key={t.ticket_id}>
      <Link href={`/ticket/${t.ticket_id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:border-teal-600">
        <span><span className="block text-2xl font-extrabold text-slate-900">{t.ticket_number}</span><span className="text-sm text-slate-700">{t.organisation_name} · {t.service_name}</span></span>
        <StatusBadge status={t.status} />
      </Link>
    </li>
  );
  return (
    <Page narrow>
      <PageHeader title="My tickets" sub="Active queues and your recent activity." />
      {tickets.length === 0 ? (
        <p className="text-slate-700">You have no tickets yet. <Link href="/search" className="font-semibold text-teal-800 underline">Find a queue</Link>.</p>
      ) : (
        <div className="space-y-6">
          {active.length > 0 && <section aria-labelledby="a"><h2 id="a" className="mb-2 font-semibold text-slate-900">Active</h2><ul className="space-y-3">{active.map(row)}</ul></section>}
          {past.length > 0 && <section aria-labelledby="p"><h2 id="p" className="mb-2 font-semibold text-slate-900">Previous</h2><ul className="space-y-3">{past.map(row)}</ul></section>}
        </div>
      )}
    </Page>
  );
}
