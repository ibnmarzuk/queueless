"use client";
import { useActionState } from "react";
import { addCounterAction, addServiceAction, saveBranchAction, type FormState } from "@/app/actions";
import type { BranchAdmin } from "@/lib/types";
import { btnPrimary, inputCls, labelCls } from "./ui";

const DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [7, "Sun"]] as const;

function Msg({ s }: { s: FormState }) {
  return (
    <p role="status" className="min-h-5 text-sm font-medium">
      {s.error && <span className="text-red-700">{s.error}</span>}
      {s.ok && <span className="text-emerald-800">{s.ok}</span>}
    </p>
  );
}

export function BranchForm({ orgId, branch }: { orgId: string; branch?: BranchAdmin }) {
  const [s, a, p] = useActionState<FormState, FormData>(saveBranchAction.bind(null, orgId, branch?.id ?? null), {});
  const typed = (k: string) => s.values?.[k] as string | undefined;
  const f = (id: string, label: string, def: string | number | null | undefined, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <div>
      <label htmlFor={id} className={labelCls}>{label}{hint && <span className="font-normal text-slate-600"> {hint}</span>}</label>
      <input id={id} name={id} defaultValue={typed(id) ?? def ?? ""} className={inputCls} {...extra} />
    </div>
  );
  const typedDays = s.values?.days as string[] | undefined;
  return (
    <form action={a} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {f("name", "Branch name", branch?.name, { required: true, placeholder: "e.g. Tanke Branch" })}
        {f("phone", "Contact number", branch?.phone, { inputMode: "tel", placeholder: "optional" }, "(optional)")}
        {f("street", "Street address", branch?.street, { required: true })}
        {f("neighbourhood", "Neighbourhood", branch?.neighbourhood, {}, "(optional)")}
        {f("city", "City", branch?.city ?? "Ilorin", { required: true })}
        {f("lga", "Local Government Area", branch?.lga, {}, "(optional)")}
        {f("state", "State", branch?.state ?? "Kwara", { required: true })}
        {f("postcode", "Postcode", branch?.postcode, { inputMode: "numeric", pattern: "[0-9]{6}", maxLength: 6 }, "(optional, 6 digits)")}
        {f("lat", "Latitude", branch?.lat, { inputMode: "decimal", placeholder: "e.g. 8.4966" }, "(recommended)")}
        {f("lng", "Longitude", branch?.lng, { inputMode: "decimal", placeholder: "e.g. 4.5421" }, "(recommended)")}
        {f("open", "Opens", branch?.open ?? "08:00", { type: "time", required: true })}
        {f("close", "Closes", branch?.close ?? "17:00", { type: "time", required: true })}
      </div>
      <fieldset>
        <legend className={labelCls}>Open on</legend>
        <div className="flex flex-wrap gap-2">
          {DAYS.map(([n, l]) => (
            <label key={n} className="cursor-pointer">
              <input type="checkbox" name="days" value={n} defaultChecked={typedDays ? typedDays.includes(String(n)) : branch ? branch.days.includes(n) : n <= 5} className="peer sr-only" />
              <span className="inline-flex min-h-11 min-w-14 items-center justify-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 peer-checked:border-teal-700 peer-checked:bg-teal-700 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal-700">{l}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="text-sm text-slate-700">Coordinates make distance search accurate. A postcode alone is never treated as an exact location.</p>
      <button className={btnPrimary} disabled={p}>{branch ? "Save branch" : "Create branch"}</button>
      <Msg s={s} />
    </form>
  );
}

export function AddServiceForm({ branchId }: { branchId: string }) {
  const [s, a, p] = useActionState<FormState, FormData>(addServiceAction.bind(null, branchId), {});
  const v = (k: string) => (s.values?.[k] as string | undefined) ?? undefined;
  return (
    <form action={a} className="grid gap-3 sm:grid-cols-[1fr_6rem_8rem_auto] sm:items-end">
      <div><label htmlFor="sn" className={labelCls}>Service name</label><input id="sn" name="name" required defaultValue={v("name")} placeholder="e.g. Pharmacy collection" className={inputCls} /></div>
      <div><label htmlFor="sp" className={labelCls}>Letter</label><input id="sp" name="prefix" required maxLength={1} pattern="[A-Za-z]" defaultValue={v("prefix")} placeholder="P" className={inputCls} /></div>
      <div><label htmlFor="sa" className={labelCls}>Avg minutes</label><input id="sa" name="avg" type="number" min={1} max={240} defaultValue={v("avg") ?? 10} required className={inputCls} /></div>
      <button className={btnPrimary} disabled={p}>Add service</button>
      <div className="sm:col-span-4"><Msg s={s} /></div>
    </form>
  );
}

export function AddCounterForm({ branchId }: { branchId: string }) {
  const [s, a, p] = useActionState<FormState, FormData>(addCounterAction.bind(null, branchId), {});
  return (
    <form action={a} className="flex flex-wrap items-end gap-3">
      <div className="min-w-48 flex-1"><label htmlFor="cn" className={labelCls}>Counter name</label><input id="cn" name="name" required placeholder="e.g. Counter 3" className={inputCls} /></div>
      <button className={btnPrimary} disabled={p}>Add counter</button>
      <div className="basis-full"><Msg s={s} /></div>
    </form>
  );
}
