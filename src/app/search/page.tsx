import type { Metadata } from "next";
import { BranchCard } from "@/components/branch-card";
import { SearchForm } from "@/components/search-form";
import { searchBranches } from "@/lib/demo-store";

export const metadata: Metadata = { title: "Find a queue" };

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const v = { q: one(sp.q), industry: one(sp.industry), lga: one(sp.lga), postcode: one(sp.postcode), lat: one(sp.lat), lng: one(sp.lng) };
  const lat = v.lat ? Number(v.lat) : undefined;
  const lng = v.lng ? Number(v.lng) : undefined;
  const gps = lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng);
  const results = searchBranches({ q: v.q, industry: v.industry, lga: v.lga, postcode: v.postcode, lat: gps ? lat : undefined, lng: gps ? lng : undefined });
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-slate-900">Find a queue</h1>
      <SearchForm values={v} />
      <section aria-live="polite">
        <h2 className="text-lg font-semibold text-slate-900">
          {results.length} {results.length === 1 ? "branch" : "branches"} found{gps ? " near you" : ""}
        </h2>
        {results.length === 0 ? (
          <p className="mt-2 text-slate-700">Nothing matches yet. Try a wider area or remove a filter.</p>
        ) : (
          <ul className="mt-3 grid gap-3 md:grid-cols-2">{results.map((b) => <BranchCard key={b.branch_id} b={b} />)}</ul>
        )}
      </section>
    </div>
  );
}
