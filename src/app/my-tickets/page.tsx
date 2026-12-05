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
      <Link href={`/ticket/${t.ticket_id}`} className="flex items-center justify-between gap-3 rounded-3xl border border-black/5 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(14,31,23,0.15)] transition hover:-translate-y-0.5">
        <span><span className="font-display tnum block text-3xl font-extrabold text-ink">{t.ticket_number}</span><span className="text-sm text-slate-700">{t.organisation_name} · {t.service_name}</span></span>
        <StatusBadge status={t.status} />
      </Link>
    </li>
  );
  return (
    <Page narrow>
      <PageHeader eyebrow="Your queues" title="My tickets" sub="Active queues and your recent activity." />
      {tickets.length === 0 ? (
        <p className="text-slate-700">You have no tickets yet. <Link href="/search" className="font-semibold text-teal-800 underline">Find a queue</Link>.</p>
      ) : (
        <div className="space-y-6">
          {active.length > 0 && <section aria-labelledby="a"><h2 id="a" className="font-display mb-3 text-xl font-bold text-ink">Active</h2><ul className="space-y-3">{active.map(row)}</ul></section>}
          {past.length > 0 && <section aria-labelledby="p"><h2 id="p" className="font-display mb-3 text-xl font-bold text-ink">Previous</h2><ul className="space-y-3">{past.map(row)}</ul></section>}
        </div>
      )}
    </Page>
  );
}
