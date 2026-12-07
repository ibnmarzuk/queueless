"use client";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { QRCodeSVG } from "qrcode.react";
import { cancelAction, checkInAction, feedbackAction, type FormState } from "@/app/actions";
import { priorityLabel, type TicketView } from "@/lib/types";
import { AlertsToggle } from "./alerts";
import { btnGhost, btnPrimary, inputCls, StatusBadge } from "./ui";

const HEADLINE: Record<string, string> = {
  waiting: "You are in the queue",
  notified: "You are next. Head over now",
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
  const [msg, setMsg] = useState<FormState>({});
  const prev = useRef(initial.status);
  const done = ["served", "cancelled", "skipped", "no_show"].includes(t.status);
  const [fb, fbAction, fbPending] = useActionState<FormState, FormData>(feedbackAction.bind(null, initial.ticket_id), {});

  useEffect(() => {
    if (done && t.status !== "served") return;
    if (t.status === "served" && t.rated) return;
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
  }, [done, initial.ticket_id, t.status, t.rated]);

  useEffect(() => {
    if (prev.current !== t.status && t.status === "called" && "vibrate" in navigator) navigator.vibrate?.([200, 100, 200]);
    prev.current = t.status;
  }, [t.status]);

  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const live = ["waiting", "notified", "called", "serving"].includes(t.status);
  return (
    <article className="mx-auto max-w-md overflow-hidden rounded-[2rem] border border-black/5 bg-white shadow-[0_30px_60px_-24px_rgba(14,31,23,0.35)]" aria-labelledby="tk">
      <div className={`relative overflow-hidden px-6 py-5 ${t.status === "called" ? "bg-lime-accent text-ink" : "bg-ink text-white"}`}>
        <div aria-hidden="true" className="dots pointer-events-none absolute -right-10 -top-10 size-40 rounded-full opacity-30" />
        <p className="relative text-sm opacity-80">{t.organisation_name} · {t.branch_name}</p>
        <p className="font-display relative text-2xl font-bold">{t.service_name}</p>
      </div>
      <div className="notch relative border-t-2 border-dashed border-black/10" aria-hidden="true" />
      <div className="space-y-4 p-6 text-center">
        <p className="text-sm text-slate-700">Your number</p>
        <p id="tk" className="font-display tnum text-7xl font-extrabold tracking-tight text-ink">{t.ticket_number}</p>
        <StatusBadge status={t.status} />
        {t.priority && <p className="mx-auto w-fit rounded-full bg-lime-accent px-3 py-1 text-xs font-bold text-ink">Priority · {priorityLabel(t.priority)}</p>}
        <h1 className="text-2xl font-bold text-ink" aria-live="polite">{HEADLINE[t.status]}</h1>
        {t.status === "called" && <p className="rounded-2xl bg-lime-accent p-3 font-semibold text-ink">Please go to {t.counter_name ?? "the counter"} now.</p>}
        {(t.status === "waiting" || t.status === "notified") && (
          <dl className="grid grid-cols-3 gap-2 rounded-3xl bg-paper p-4 text-sm">
            <div><dt className="text-slate-700">Position</dt><dd className="font-display tnum text-3xl font-bold text-ink">{t.queue_position}</dd></div>
            <div><dt className="text-slate-700">Ahead</dt><dd className="font-display tnum text-3xl font-bold text-ink">{t.ahead}</dd></div>
            <div><dt className="text-slate-700">Est. wait</dt><dd className="font-display tnum text-3xl font-bold text-ink">{t.est_wait_minutes}<span className="text-sm font-medium"> min</span></dd></div>
          </dl>
        )}
        {live && <AlertsToggle />}
        {offline && <p role="status" className="text-sm text-amber-800">You look offline. Your place is safe. We will update when you reconnect.</p>}
        {live && origin && (
          <div className="flex flex-col items-center gap-1">
            <QRCodeSVG value={`${origin}/ticket/${t.ticket_id}`} size={132} role="img" aria-label={`QR code for ticket ${t.ticket_number}`} />
            <p className="text-xs text-slate-700">Show this at the counter</p>
          </div>
        )}
        {live && (
          <div className="space-y-2">
            {t.checked_in ? (
              <p className="rounded-2xl bg-emerald-50 p-2 text-sm font-medium text-emerald-900">You are checked in at the branch.</p>
            ) : (
              <button className={btnPrimary} disabled={pending} onClick={() => start(async () => { const r = await checkInAction(t.ticket_id); setMsg(r); if (r.ok) setT({ ...t, checked_in: true }); })}>I have arrived</button>
            )}
            {msg.error && <p role="alert" className="text-sm font-medium text-red-700">{msg.error}</p>}
          </div>
        )}
        {(t.status === "waiting" || t.status === "notified") && (
          <button className={btnGhost} disabled={pending} onClick={() => { if (confirm("Leave this queue?")) start(async () => { await cancelAction(t.ticket_id); setT({ ...t, status: "cancelled" }); }); }}>
            Cancel ticket
          </button>
        )}
        {t.status === "served" && (
          t.rated || fb.ok ? <p role="status" className="rounded-xl bg-emerald-50 p-3 font-medium text-emerald-900">Thank you for your feedback.</p> : (
            <form action={fbAction} className="space-y-3 rounded-3xl bg-paper p-4 text-left">
              <fieldset>
                <legend className="mb-2 text-sm font-semibold text-slate-900">How was your visit?</legend>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <label key={n} className="flex-1">
                      <input type="radio" name="rating" value={n} required className="peer sr-only" />
                      <span className="flex min-h-11 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-white font-bold text-slate-800 peer-checked:border-ink peer-checked:bg-ink peer-checked:text-lime-accent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal-700">{n}<span className="sr-only"> out of 5</span></span>
                    </label>
                  ))}
                </div>
                <p className="mt-1 flex justify-between text-xs text-slate-700"><span>Poor</span><span>Excellent</span></p>
              </fieldset>
              <div>
                <label htmlFor="comment" className="mb-1 block text-sm font-medium text-slate-800">Anything to add? (optional)</label>
                <textarea id="comment" name="comment" maxLength={500} rows={2} className={inputCls} />
              </div>
              <button className={btnPrimary} disabled={fbPending}>Send feedback</button>
              {fb.error && <p role="alert" className="text-sm font-medium text-red-700">{fb.error}</p>}
            </form>
          )
        )}
        <p className="text-xs text-slate-700">Estimates are indicative, not guarantees.</p>
      </div>
    </article>
  );
}
