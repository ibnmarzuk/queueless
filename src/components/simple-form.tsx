"use client";
import { useActionState } from "react";
import type { FormState } from "@/app/actions";
import { btnPrimary, inputCls, labelCls } from "./ui";

export function SignInForm({ action, next }: { action: (p: FormState, f: FormData) => Promise<FormState>; next?: string }) {
  const [s, a, p] = useActionState(action, {} as FormState);
  return (
    <form action={a} className="space-y-3">
      <input type="hidden" name="next" value={next ?? ""} />
      <label htmlFor="code" className={labelCls}>Access code</label>
      <input id="code" name="code" type="password" required autoComplete="current-password" className={inputCls} />
      <button className={`${btnPrimary} w-full`} disabled={p}>Sign in</button>
      {s.error && <p role="alert" className="text-sm font-medium text-red-700">{s.error}</p>}
    </form>
  );
}

export function BusinessForm({ action, industries }: { action: (p: FormState, f: FormData) => Promise<FormState>; industries: { value: string; label: string }[] }) {
  const [s, a, p] = useActionState(action, {} as FormState);
  if (s.ok) return <p role="status" className="rounded-2xl bg-emerald-50 p-5 font-medium text-emerald-900">{s.ok}</p>;
  const v = (k: string) => (s.values?.[k] as string | undefined) ?? undefined;
  const f = (id: string, label: string, ph = "") => (
    <div>
      <label htmlFor={id} className={labelCls}>{label}</label>
      <input id={id} name={id} required defaultValue={v(id)} placeholder={ph} className={inputCls} />
    </div>
  );
  return (
    <form action={a} className="space-y-3 rounded-3xl border border-black/5 bg-white p-6 shadow-[0_20px_50px_-20px_rgba(14,31,23,0.3)]">
      {f("name", "Organisation name", "e.g. Adeyemi Family Clinic")}
      <div>
        <label htmlFor="industry" className={labelCls}>Industry</label>
        <select id="industry" name="industry" required className={inputCls} defaultValue={v("industry") ?? ""}>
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
