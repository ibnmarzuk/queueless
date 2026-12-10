import type { Metadata } from "next";
import Link from "next/link";
import { IconBell } from "@/components/icons";
import { Card, Page, PageHeader, btnGhost } from "@/components/ui";
import { listNotifications } from "@/lib/store";
import { getCustomerId } from "@/lib/session";
import { markReadAction } from "../actions";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

const fmt = (iso: string) => new Date(iso).toLocaleString("en-NG", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit", day: "numeric", month: "short" });

export default async function Notifications() {
  const cid = await getCustomerId();
  const items = cid ? await listNotifications(cid) : [];
  const unread = items.filter((n) => !n.read).length;
  return (
    <Page narrow>
      <PageHeader eyebrow="Updates" title="Notifications" sub="Updates about your queues." actions={unread > 0 ? <form action={markReadAction}><button className={btnGhost}>Mark all as read</button></form> : undefined} />
      {items.length === 0 ? (
        <Card className="text-center"><IconBell className="mx-auto text-slate-500" /><p className="mt-2 text-slate-700">Nothing yet. When you join a queue, updates appear here.</p></Card>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => (
            <li key={n.id}>
              <Link href={`/ticket/${n.ticket_id}`} className={`block rounded-3xl border p-5 transition hover:-translate-y-0.5 ${n.read ? "border-black/5 bg-white" : "border-lime-accent bg-lime-accent/30"}`}>
                <p className="font-medium text-slate-900">{n.text}</p>
                <p className="mt-1 text-xs text-slate-700">{fmt(n.at)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-8 text-sm text-slate-700">Alerts appear here and, if you turned on phone alerts for a ticket, on your device.</p>
    </Page>
  );
}
