"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/actions";
import { btnPrimary, inputCls } from "./ui";

export function StaffLogin({ action }: { action: (p: FormState, f: FormData) => Promise<FormState> }) {
  const [s, a, p] = useActionState(action, {} as FormState);
  return (
    <form action={a} className="mx-auto max-w-sm space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <label htmlFor="code" className="block text-sm font-medium text-slate-800">Staff access code</label>
      <input id="code" name="code" type="password" required autoComplete="current-password" className={inputCls} />
      <button className={`${btnPrimary} w-full`} disabled={p}>Open staff console</button>
      {s.error && <p role="alert" className="text-sm font-medium text-red-700">{s.error}</p>}
      <p className="text-xs text-slate-700">Demo build: the access code is set by the STAFF_DEMO_CODE environment variable. Real staff accounts come with Supabase Auth.</p>
    </form>
  );
}

export function BusinessForm({ action, industries }: { action: (p: FormState, f: FormData) => Promise<FormState>; industries: { value: string; label: string }[] }) {
  const [s, a, p] = useActionState(action, {} as FormState);
  if (s.ok) return <p role="status" className="rounded-2xl bg-emerald-50 p-4 font-medium text-emerald-900">{s.ok}</p>;
  const f = (id: string, label: string, ph = "") => (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-800">{label}</label>
      <input id={id} name={id} required placeholder={ph} className={inputCls} />
    </div>
  );
  return (
    <form action={a} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {f("name", "Organisation name", "e.g. Adeyemi Family Clinic")}
      <div>
        <label htmlFor="industry" className="mb-1 block text-sm font-medium text-slate-800">Industry</label>
        <select id="industry" name="industry" required className={inputCls} defaultValue="">
          <option value="" disabled>Choose…</option>
          {industries.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
        </select>
      </div>
      {f("street", "Street address", "e.g. 12 Tanke Road")}
      <div className="grid gap-3 sm:grid-cols-2">{f("city", "City", "Ilorin")}{f("state", "State", "Kwara")}</div>
      <button className={btnPrimary} disabled={p}>Submit for review</button>
      {s.error && <p role="alert" className="text-sm font-medium text-red-700">{s.error}</p>}
    </form>
  );
}
