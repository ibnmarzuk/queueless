import { INDUSTRIES } from "@/lib/types";
import { GeoButton } from "./geo-button";
import { btnPrimary, inputCls, labelCls } from "./ui";

const LGAS = ["Asa", "Ilorin East", "Ilorin South", "Ilorin West"];

export function SearchForm({ values = {}, id = "s" }: { values?: Record<string, string | undefined>; id?: string }) {
  return (
    <form action="/search" method="get" className="grid gap-3 rounded-3xl border border-black/5 bg-white p-5 text-left shadow-[0_20px_50px_-20px_rgba(14,31,23,0.3)] sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-q`} className={labelCls}>Organisation, branch or neighbourhood</label>
        <input id={`${id}-q`} name="q" defaultValue={values.q} placeholder="e.g. clinic, Tanke, First Community Bank" className={inputCls} />
      </div>
      <div>
        <label htmlFor={`${id}-ind`} className={labelCls}>Type of service</label>
        <select id={`${id}-ind`} name="industry" defaultValue={values.industry ?? ""} className={inputCls}>
          <option value="">All services</option>
          {INDUSTRIES.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-lga`} className={labelCls}>Local Government Area</label>
        <select id={`${id}-lga`} name="lga" defaultValue={values.lga ?? ""} className={inputCls}>
          <option value="">Anywhere in Ilorin</option>
          {LGAS.map((l) => <option key={l}>{l}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={`${id}-pc`} className={labelCls}>Postcode <span className="font-normal text-slate-600">(optional, 3–6 digits)</span></label>
        <input id={`${id}-pc`} name="postcode" inputMode="numeric" pattern="[0-9]{3,6}" title="3 to 6 digits, for example 240001 or 2400" maxLength={6} defaultValue={values.postcode} placeholder="e.g. 240001 or 2400" className={inputCls} />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <button className={btnPrimary} type="submit">Find queues</button>
        <GeoButton />
      </div>
    </form>
  );
}
