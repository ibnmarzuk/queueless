import { INDUSTRIES } from "@/lib/types";
import { GeoButton } from "./geo-button";
import { btnPrimary, inputCls } from "./ui";

const LGAS = ["Asa", "Ilorin East", "Ilorin South", "Ilorin West"];

export function SearchForm({ values = {} }: { values?: Record<string, string | undefined> }) {
  return (
    <form action="/search" method="get" className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label htmlFor="q" className="mb-1 block text-sm font-medium text-slate-800">Organisation, branch or neighbourhood</label>
        <input id="q" name="q" defaultValue={values.q} placeholder="e.g. clinic, Tanke, First Community Bank" className={inputCls} />
      </div>
      <div>
        <label htmlFor="industry" className="mb-1 block text-sm font-medium text-slate-800">Type of service</label>
        <select id="industry" name="industry" defaultValue={values.industry ?? ""} className={inputCls}>
          <option value="">All services</option>
          {INDUSTRIES.map((i) => <option key={i.value} value={i.value}>{i.label}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="lga" className="mb-1 block text-sm font-medium text-slate-800">Local Government Area</label>
        <select id="lga" name="lga" defaultValue={values.lga ?? ""} className={inputCls}>
          <option value="">Anywhere in Ilorin</option>
          {LGAS.map((l) => <option key={l}>{l}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor="postcode" className="mb-1 block text-sm font-medium text-slate-800">Postcode <span className="font-normal text-slate-600">(optional)</span></label>
        <input id="postcode" name="postcode" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} defaultValue={values.postcode} placeholder="e.g. 240101" className={inputCls} />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <button className={btnPrimary} type="submit">Find queues</button>
        <GeoButton />
      </div>
    </form>
  );
}
