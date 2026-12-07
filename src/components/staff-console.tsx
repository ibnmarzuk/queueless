"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { callNextAction, setTicketPriorityAction, staffTicketAction, walkInAction, type FormState } from "@/app/actions";
import { PRIORITY_REASONS, priorityLabel, type StaffBoard, type TicketAction } from "@/lib/types";
import { btnGhost, btnPrimary, inputCls, StatusBadge } from "./ui";

export function StaffConsole({ board, branchId }: { board: StaffBoard; branchId: string }) {
  const router = useRouter();
  const [msg, setMsg] = useState<FormState>({});
  const [pending, start] = useTransition();
  const [service, setService] = useState(board.services[0]?.id ?? "");

  useEffect(() => {
    const id = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(id);
  }, [router]);

  const run = (fn: () => Promise<FormState>) => start(async () => setMsg(await fn()));
  const act = (id: string, a: TicketAction) => run(() => staffTicketAction(id, a));
  const [walkState, walkForm, walkPending] = useActionState<FormState, FormData>(walkInAction.bind(null, service), {});

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-3 gap-3 text-center">
        <Stat label="Waiting" value={board.stats.waiting} />
        <Stat label="Served today" value={board.stats.served_today} />
        <Stat label="Avg wait" value={board.stats.avg_wait_minutes == null ? "–" : `${board.stats.avg_wait_minutes}m`} />
      </dl>

      <div role="status" aria-live="polite" className="min-h-6 text-sm font-medium">
        {msg.error && <span className="text-red-700">{msg.error}</span>}
        {msg.ok && <span className="text-emerald-800">{msg.ok}</span>}
      </div>

      <section aria-labelledby="ctr" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="ctr" className="font-display text-2xl font-bold text-ink">Counters</h2>
          <div>
            <label htmlFor="svc" className="mb-1 block text-sm font-medium text-slate-800">Call next for</label>
            <select id="svc" value={service} onChange={(e) => setService(e.target.value)} className={inputCls}>
              {board.services.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.waiting} waiting)</option>)}
            </select>
          </div>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {board.counters.map((c) => (
            <li key={c.id} className="rounded-3xl border border-black/5 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(14,31,23,0.15)]">
              <h3 className="font-semibold text-slate-900">{c.name}</h3>
              {c.active ? (
                <div className="mt-2 space-y-3">
                  <p className="font-display tnum text-4xl font-extrabold text-ink">{c.active.ticket_number} <StatusBadge status={c.active.status} /></p>
                  <div className="flex flex-wrap gap-2">
                    {c.active.status === "called" ? (
                      <>
                        <button className={btnPrimary} disabled={pending} onClick={() => act(c.active!.ticket_id, "serving")}>Start serving</button>
                        <button className={btnGhost} disabled={pending} onClick={() => act(c.active!.ticket_id, "no_show")}>No show</button>
                        <button className={btnGhost} disabled={pending} onClick={() => act(c.active!.ticket_id, "skip")}>Skip</button>
                      </>
                    ) : (
                      <button className={btnPrimary} disabled={pending} onClick={() => act(c.active!.ticket_id, "served")}>Complete</button>
                    )}
                  </div>
                </div>
              ) : (
                <button className={`${btnPrimary} mt-3 w-full`} disabled={pending || !service} onClick={() => run(() => callNextAction(branchId, c.id, service))}>
                  Call next
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="walk" className="rounded-3xl border border-black/5 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(14,31,23,0.15)]">
        <h2 id="walk" className="font-display text-2xl font-bold text-ink">Register a walk-in</h2>
        <p className="text-sm text-slate-700">For customers without a smartphone. Uses the service selected above.</p>
        <form action={walkForm} className="mt-3 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="name" className="sr-only">Customer name</label>
            <input id="name" name="name" required placeholder="Customer name" className={inputCls} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="wprio" className="sr-only">Priority</label>
            <select id="wprio" name="priority" defaultValue="" className={inputCls}>
              <option value="">Regular line</option>
              {PRIORITY_REASONS.map((r) => <option key={r.value} value={r.value}>Priority: {r.label}</option>)}
            </select>
          </div>
          <button className={btnPrimary} disabled={walkPending} type="submit">Add to queue</button>
        </form>
        <p role="status" className="mt-2 min-h-5 text-sm font-medium">
          {walkState.error && <span className="text-red-700">{walkState.error}</span>}
          {walkState.ok && <span className="text-emerald-800">{walkState.ok}</span>}
        </p>
      </section>

      <section aria-labelledby="line">
        <h2 id="line" className="font-display text-2xl font-bold text-ink">The line</h2>
        {board.tickets.length === 0 ? <p className="mt-2 text-slate-700">Nobody in the queue.</p> : (
          <ul className="mt-3 space-y-2">
            {board.tickets.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-black/5 bg-white p-3">
                <span className="font-semibold text-slate-900">{t.ticket_number} <span className="font-normal text-slate-700">· {t.name}{t.source === "walk_in" ? " (walk-in)" : ""}</span>{t.priority && <span className="ml-2 rounded-full bg-lime-accent px-2 py-0.5 text-xs font-bold text-ink">Priority · {priorityLabel(t.priority)}</span>}{t.checked_in && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">Arrived</span>}</span>
                <span className="flex items-center gap-2">
                  <StatusBadge status={t.status} />
                  {(t.status === "skipped" || t.status === "no_show") && <button className={btnGhost} disabled={pending} onClick={() => act(t.id, "recall")}>Recall</button>}
                  {(t.status === "waiting" || t.status === "notified") && t.priority && <button className={btnGhost} disabled={pending} onClick={() => run(() => setTicketPriorityAction(t.id, null))}>Remove priority</button>}
                  {t.status === "waiting" && <button className={btnGhost} disabled={pending} onClick={() => act(t.id, "skip")}>Skip</button>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-3xl border border-black/5 bg-white p-4">
      <dt className="text-sm text-slate-700">{label}</dt>
      <dd className="font-display tnum text-4xl font-bold text-ink">{value}</dd>
    </div>
  );
}
