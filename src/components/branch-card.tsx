import Link from "next/link";
import { INDUSTRIES, type BranchResult } from "@/lib/types";
import { IconPin, IndustryIcon } from "./icons";
import { MATCH_LABEL } from "@/lib/postcode";

export function BranchCard({ b }: { b: BranchResult }) {
  const industry = INDUSTRIES.find((i) => i.value === b.industry)?.label ?? b.industry;
  const busy = b.est_wait_minutes > 30 ? "bg-red-500" : b.est_wait_minutes > 15 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <li className="flex flex-col gap-3 rounded-3xl border border-black/5 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(14,31,23,0.15)] transition hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-12px_rgba(14,31,23,0.25)]">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-lime-accent"><IndustryIcon industry={b.industry} /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">{industry}</p>
          <h3 className="font-display text-xl font-bold leading-tight text-ink">{b.organisation_name}</h3>
          <p className="text-slate-700">{b.branch_name}</p>
        </div>
        <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${b.is_open ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-slate-800"}`}>{b.is_open ? "Open" : "Closed"}</span>
      </div>
      {b.postcode_match && <p className="w-fit rounded-full bg-lime-accent px-3 py-1 text-xs font-bold text-ink">{MATCH_LABEL[b.postcode_match]} · {b.postcode}</p>}
      <p className="flex items-start gap-1.5 text-sm text-slate-700"><IconPin className="mt-0.5 size-4 shrink-0" />{b.street_address}{b.lga ? `, ${b.lga}` : ""}{b.distance_km != null ? ` · ${b.distance_km} km away` : ""}</p>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-3">
        <p className="flex items-center gap-2 text-sm text-slate-800"><span className={`size-2.5 rounded-full ${busy}`} aria-hidden="true" /><strong>{b.waiting}</strong> waiting · about <strong>{b.est_wait_minutes} min</strong></p>
        <Link href={`/branch/${b.branch_id}`} className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-ink py-1 pl-4 pr-1 text-sm font-semibold text-white hover:bg-teal-900">
          View queues<span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-lime-accent text-ink">↗</span><span className="sr-only"> at {b.organisation_name}, {b.branch_name}</span>
        </Link>
      </div>
    </li>
  );
}
