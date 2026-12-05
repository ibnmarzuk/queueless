import type { Metadata } from "next";
import { BranchCard } from "@/components/branch-card";
import { SearchForm } from "@/components/search-form";
import { Page, PageHeader } from "@/components/ui";
import { searchBranches } from "@/lib/store";
import { validPostcodeQuery } from "@/lib/postcode";

export const metadata: Metadata = { title: "Find a queue" };

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

export default async function SearchPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const v = { q: one(sp.q), industry: one(sp.industry), lga: one(sp.lga), postcode: one(sp.postcode), lat: one(sp.lat), lng: one(sp.lng) };
  const lat = v.lat ? Number(v.lat) : undefined;
  const lng = v.lng ? Number(v.lng) : undefined;
  const gps = lat != null && lng != null && Number.isFinite(lat) && Number.isFinite(lng);
  const badPostcode = !!v.postcode && !validPostcodeQuery(v.postcode);
  const results = badPostcode ? [] : await searchBranches({ q: v.q, industry: v.industry, lga: v.lga, postcode: v.postcode, lat: gps ? lat : undefined, lng: gps ? lng : undefined });
  return (
    <Page>
      <PageHeader eyebrow="Ilorin" title="Find a queue" sub="Compare nearby branches and join from wherever you are." />
      <div className="max-w-3xl"><SearchForm values={v} id="page" /></div>
      <section aria-live="polite" className="mt-8">
        {badPostcode && <p role="alert" className="mb-3 rounded-2xl bg-amber-100 p-3 text-sm font-medium text-amber-900">Enter 3 to 6 digits for the postcode, for example 240001, or just 2400 for the wider area.</p>}
        {v.postcode && !badPostcode && <p className="mb-3 text-sm text-slate-700">Showing branches near postcode <strong>{v.postcode}</strong>: same postcode first, then the same area, then the same town. This ranks by postcode; use &quot;Use my location&quot; for real distance.</p>}
        <h2 className="font-display text-2xl font-bold text-ink">{badPostcode ? "No branches" : `${results.length} ${results.length === 1 ? "branch" : "branches"} found`}{!badPostcode && gps ? ", nearest first" : ""}</h2>
        {results.length === 0 ? (
          <p className="mt-2 text-slate-700">Nothing matches yet. Try a wider area or remove a filter.</p>
        ) : (
          <ul className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{results.map((b) => <BranchCard key={b.branch_id} b={b} />)}</ul>
        )}
      </section>
    </Page>
  );
}
