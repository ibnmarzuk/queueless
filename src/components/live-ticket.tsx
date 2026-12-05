"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { QRCodeSVG } from "qrcode.react";
import { cancelAction } from "@/app/actions";
import type { TicketView } from "@/lib/types";
import { btnGhost, StatusBadge } from "./ui";

const HEADLINE: Record<string, string> = {
  waiting: "You are in the queue",
  notified: "Almost your turn",
  called: "It is your turn",
  serving: "You are being served",
  served: "All done. Thank you!",
  skipped: "You missed your turn",
  no_show: "You were marked as not present",
  cancelled: "Ticket cancelled",
};

export function LiveTicket({ initial }: { initial: TicketView }) {
  const [t, setT] = useState(initial);
  const [offline, setOffline] = useState(false);
  const [pending, start] = useTransition();
  const prev = useRef(initial.status);
  const done = ["served", "cancelled", "skipped", "no_show"].includes(t.status);

  useEffect(() => {
    if (done) return;
    let stop = false;
    const tick = async () => {
      try {
        const r = await fetch(`/api/ticket/${initial.ticket_id}`, { cache: "no-store" });
        if (!r.ok) throw new Error();
        if (!stop) { setT(await r.json()); setOffline(false); }
      } catch { if (!stop) setOffline(true); }
    };
    const id = setInterval(tick, 4000);
    return () => { stop = true; clearInterval(id); };
  }, [done, initial.ticket_id]);

  useEffect(() => {
    if (prev.current !== t.status && t.status === "called" && "vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
    prev.current = t.status;
  }, [t.status]);

  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return (
    <article className="mx-auto max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm" aria-labelledby="tk">
      <div className={`px-5 py-4 text-white ${t.status === "called" ? "bg-teal-700" : "bg-slate-800"}`}>
        <p className="text-sm opacity-90">{t.organisation_name} · {t.branch_name}</p>
        <p className="font-semibold">{t.service_name}</p>
      </div>
      <div className="space-y-4 p-5 text-center">
        <p className="text-sm text-slate-700">Your number</p>
        <p id="tk" className="text-6xl font-extrabold tracking-tight text-slate-900">{t.ticket_number}</p>
        <StatusBadge status={t.status} />
        <h1 className="text-xl font-bold text-slate-900" aria-live="polite">{HEADLINE[t.status]}</h1>
        {t.status === "called" && <p className="rounded-lg bg-teal-50 p-3 font-semibold text-teal-900">Please go to {t.counter_name ?? "the counter"} now.</p>}
        {(t.status === "waiting" || t.status === "notified") && (
          <dl className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-sm">
            <div><dt className="text-slate-700">Position</dt><dd className="text-2xl font-bold text-slate-900">{t.queue_position}</dd></div>
            <div><dt className="text-slate-700">Ahead</dt><dd className="text-2xl font-bold text-slate-900">{t.ahead}</dd></div>
            <div><dt className="text-slate-700">Est. wait</dt><dd className="text-2xl font-bold text-slate-900">{t.est_wait_minutes}<span className="text-sm font-medium"> min</span></dd></div>
          </dl>
        )}
        {offline && <p role="status" className="text-sm text-amber-800">You look offline. Your place is safe. We will update when you reconnect.</p>}
        {!done && origin && (
          <div className="flex flex-col items-center gap-1">
            <QRCodeSVG value={`${origin}/ticket/${t.ticket_id}`} size={132} role="img" aria-label={`QR code for ticket ${t.ticket_number}`} />
            <p className="text-xs text-slate-700">Show this at the counter</p>
          </div>
        )}
        {(t.status === "waiting" || t.status === "notified") && (
          <button className={btnGhost} disabled={pending} onClick={() => { if (confirm("Leave this queue?")) start(async () => { await cancelAction(t.ticket_id); setT({ ...t, status: "cancelled" }); }); }}>
            Cancel ticket
          </button>
        )}
        <p className="text-xs text-slate-700">Estimates are indicative, not guarantees.</p>
      </div>
    </article>
  );
}
