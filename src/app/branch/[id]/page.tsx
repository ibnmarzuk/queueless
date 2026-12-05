import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconClock, IconPin, IndustryIcon } from "@/components/icons";
import { JoinButton } from "@/components/join-button";
import { Card, Page } from "@/components/ui";
import { getBranch } from "@/lib/store";
import { INDUSTRIES } from "@/lib/types";

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const b = await getBranch((await params).id);
  return { title: b ? `${b.organisation_name} — ${b.branch_name}` : "Branch" };
}

export default async function BranchPage({ params }: P) {
  const b = await getBranch((await params).id);
  if (!b) notFound();
  const industry = INDUSTRIES.find((i) => i.value === b.industry)?.label;
  return (
    <Page>
      <Link href="/search" className="text-sm font-medium text-teal-800 underline">← Back to results</Link>
      <header className="mt-4 flex flex-wrap items-start gap-4">
        <span className="flex size-14 items-center justify-center rounded-2xl bg-teal-700 text-white"><IndustryIcon industry={b.industry} className="size-7" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">{industry}</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{b.organisation_name}</h1>
          <p className="text-lg text-slate-700">{b.branch_name}</p>
        </div>
        <span className={`rounded-full px-4 py-1.5 text-sm font-semibold ${b.is_open ? "bg-emerald-100 text-emerald-900" : "bg-slate-200 text-slate-800"}`}>{b.is_open ? "Open now" : "Closed now"}</span>
      </header>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Card className="flex items-start gap-3 p-4"><IconPin className="mt-0.5 shrink-0 text-teal-700" /><p className="text-slate-800">{b.street_address}{b.lga ? `, ${b.lga}` : ""}, {b.city}, {b.state}{b.postcode ? ` ${b.postcode}` : ""}</p></Card>
        <Card className="flex items-start gap-3 p-4"><IconClock className="mt-0.5 shrink-0 text-teal-700" /><p className="text-slate-800">Hours: {b.hours}<br /><span className="text-sm text-slate-700">{b.waiting} waiting across all services · about {b.est_wait_minutes} min</span></p></Card>
      </div>
      <section aria-labelledby="svc" className="mt-8">
        <h2 id="svc" className="text-xl font-semibold text-slate-900">Choose a service</h2>
        <ul className="mt-4 space-y-3">
          {b.services.map((s) => (
            <li key={s.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-lg font-semibold text-slate-900">{s.name}</h3>
                <p className="text-sm text-slate-700"><strong>{s.waiting}</strong> waiting · about <strong>{s.est_wait_minutes} min</strong></p>
              </div>
              <JoinButton serviceId={s.id} label={`Join ${s.name} queue`} disabled={!b.is_open} />
            </li>
          ))}
        </ul>
        {!b.is_open && <p className="mt-3 text-sm text-slate-700">This branch is closed. Come back during opening hours to join a queue.</p>}
        <p className="mt-4 text-sm text-slate-700">Waiting times are estimates based on people ahead of you and average service time. They are not guarantees.</p>
      </section>
    </Page>
  );
}
