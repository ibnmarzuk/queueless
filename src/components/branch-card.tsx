import Link from "next/link";
import { INDUSTRIES, type BranchResult } from "@/lib/types";

export function BranchCard({ b }: { b: BranchResult }) {
  const industry = INDUSTRIES.find((i) => i.value === b.industry)?.label ?? b.industry;
  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">{industry}</p>
          <h3 className="text-lg font-semibold text-slate-900">{b.organisation_name}</h3>
          <p className="text-slate-700">{b.branch_name}</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${b.is_open ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-slate-800"}`}>
          {b.is_open ? "Open now" : "Closed"}
        </span>
      </div>
      <p className="mt-2 text-sm text-slate-700">
        {b.street_address}{b.lga ? `, ${b.lga}` : ""}{b.distance_km != null ? ` · ${b.distance_km} km away` : ""}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-800">
          <strong>{b.waiting}</strong> waiting · about <strong>{b.est_wait_minutes} min</strong>
        </p>
        <Link href={`/branch/${b.branch_id}`} className="inline-flex min-h-11 items-center rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800">
          View queues<span className="sr-only"> at {b.organisation_name}, {b.branch_name}</span>
        </Link>
      </div>
    </li>
  );
}
