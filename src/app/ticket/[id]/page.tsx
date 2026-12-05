import type { Metadata } from "next";
import Link from "next/link";
import { LiveTicket } from "@/components/live-ticket";
import { Page } from "@/components/ui";
import { ticketView } from "@/lib/store";
import { getCustomerId } from "@/lib/session";

export const metadata: Metadata = { title: "Your ticket" };

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const t = await ticketView((await params).id, { customerId: await getCustomerId() });
  if (!t) {
    return (
      <Page narrow>
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-900">Ticket not found</h1>
          <p className="mt-2 text-slate-700">This ticket does not exist, or it belongs to another device. Tickets are private to the person who joined.</p>
          <Link href="/" className="mt-4 inline-block font-semibold text-teal-800 underline">Find a queue</Link>
        </div>
      </Page>
    );
  }
  return <Page><LiveTicket initial={t} /></Page>;
}
