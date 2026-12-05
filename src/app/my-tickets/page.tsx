import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/ui";
import { myTickets } from "@/lib/demo-store";
import { getCustomerId } from "@/lib/session";

export const metadata: Metadata = { title: "My tickets" };

export default async function MyTickets() {
  const cid = await getCustomerId();
  const tickets = cid ? myTickets(cid) : [];
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-bold text-slate-900">My tickets</h1>
      {tickets.length === 0 ? (
        <p className="text-slate-700">You have no tickets yet. <Link href="/search" className="font-semibold text-teal-800 underline">Find a queue</Link>.</p>
      ) : (
        <ul className="space-y-3">
          {tickets.map((t) => (
            <li key={t.ticket_id}>
              <Link href={`/ticket/${t.ticket_id}`} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm hover:bg-slate-50">
                <span><span className="block text-xl font-bold text-slate-900">{t.ticket_number}</span><span className="text-sm text-slate-700">{t.organisation_name} · {t.service_name}</span></span>
                <StatusBadge status={t.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
