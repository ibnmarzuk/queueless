"use client";
import { useActionState } from "react";
import { submitSupportAction, type FormState } from "@/app/actions";
import { btnPrimary, inputCls, labelCls } from "./ui";

export function HelpForm() {
  const [s, a, p] = useActionState<FormState, FormData>(submitSupportAction, {});
  if (s.ok) return <p role="status" className="rounded-2xl bg-emerald-50 p-5 font-medium text-emerald-900">{s.ok}</p>;
  const v = (k: string) => (s.values?.[k] as string | undefined) ?? undefined;
  return (
    <form action={a} className="space-y-3 rounded-3xl border border-black/5 bg-white p-6 shadow-[0_20px_50px_-20px_rgba(14,31,23,0.3)]">
      <div>
        <label htmlFor="message" className={labelCls}>How can we help?</label>
        <textarea id="message" name="message" required minLength={10} maxLength={1000} rows={5} defaultValue={v("message")} className={inputCls} placeholder="Tell us what happened or what you need." />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="ticket" className={labelCls}>Ticket number <span className="font-normal text-slate-600">(optional)</span></label><input id="ticket" name="ticket" maxLength={20} defaultValue={v("ticket")} placeholder="e.g. A-014" className={inputCls} autoComplete="off" /></div>
        <div><label htmlFor="contact" className={labelCls}>Phone or email <span className="font-normal text-slate-600">(optional)</span></label><input id="contact" name="contact" maxLength={120} defaultValue={v("contact")} placeholder="So we can reply" className={inputCls} autoComplete="off" /></div>
      </div>
      <button className={btnPrimary} disabled={p}>Send message</button>
      {s.error && <p role="alert" className="text-sm font-medium text-red-700">{s.error}</p>}
    </form>
  );
}
