import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IconClock, IconPin, IndustryIcon } from "@/components/icons";
import { BranchMap } from "@/components/branch-map";
import { onlineFeeLabel } from "@/lib/billing";
import { JoinButton } from "@/components/join-button";
import { Card, Hero, Page } from "@/components/ui";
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
  const fees = Object.fromEntries(await Promise.all(b.services.map(async (s) => [s.id, await onlineFeeLabel(s.id)] as const)));
  const industry = INDUSTRIES.find((i) => i.value === b.industry)?.label;
  return (
    <Page>
      <Link href="/search" className="inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-white/70">← Back to results</Link>
      <Hero className="mt-4">
        <div className="flex flex-wrap items-start gap-5">
          <span className="flex size-16 items-center justify-center rounded-3xl bg-lime-accent text-ink"><IndustryIcon industry={b.industry} className="size-8" /></span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wider text-lime-accent">{industry}</p>
            <h1 className="mt-1 text-4xl font-bold tracking-tight sm:text-5xl">{b.organisation_name}</h1>
            <p className="mt-1 text-lg text-white/75">{b.branch_name}</p>
          </div>
          <span className={`rounded-full px-4 py-1.5 text-sm font-semibold ${b.is_open ? "bg-lime-accent text-ink" : "bg-white/15 text-white"}`}>{b.is_open ? "Open now" : "Closed now"}</span>
        </div>
        <dl className="mt-8 grid grid-cols-2 gap-3 sm:max-w-md">
          <div className="rounded-2xl bg-white/10 p-4"><dt className="text-sm text-white/70">Waiting now</dt><dd className="font-display tnum text-4xl font-bold">{b.waiting}</dd></div>
          <div className="rounded-2xl bg-white/10 p-4"><dt className="text-sm text-white/70">Est. wait</dt><dd className="font-display tnum text-4xl font-bold">{b.est_wait_minutes}<span className="text-lg font-medium"> min</span></dd></div>
        </dl>
      </Hero>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <Card className="flex items-start gap-3 p-4"><IconPin className="mt-0.5 shrink-0 text-teal-700" /><p className="text-slate-800">{b.street_address}{b.lga ? `, ${b.lga}` : ""}, {b.city}, {b.state}{b.postcode ? ` ${b.postcode}` : ""}</p></Card>
        <Card className="flex items-start gap-3 p-4"><IconClock className="mt-0.5 shrink-0 text-teal-700" /><p className="text-slate-800">Hours: {b.hours}<br /><span className="text-sm text-slate-700">{b.waiting} waiting across all services · about {b.est_wait_minutes} min</span></p></Card>
      </div>
      <BranchMap name={`${b.organisation_name} ${b.branch_name}`} lat={b.lat} lng={b.lng} address={`${b.street_address}, ${b.city}, ${b.state}, Nigeria`} />
      <section aria-labelledby="svc" className="mt-8">
        <h2 id="svc" className="font-display text-3xl font-bold text-ink">Choose a service</h2>
        <ul className="mt-4 space-y-3">
          {b.services.map((s) => (
            <li key={s.id} className="flex flex-col gap-3 rounded-3xl border border-black/5 bg-white p-6 shadow-[0_8px_24px_-12px_rgba(14,31,23,0.15)] sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-2xl font-bold text-ink">{s.name}</h3>
                <p className="text-sm text-slate-700"><strong>{s.waiting}</strong> waiting · about <strong>{s.est_wait_minutes} min</strong></p>
              </div>
              <JoinButton serviceId={s.id} label={`Join ${s.name} queue`} disabled={!b.is_open} priorityLane={s.priority_lane} fee={fees[s.id]} />
            </li>
          ))}
        </ul>
        {!b.is_open && <p className="mt-3 text-sm text-slate-700">This branch is closed. Come back during opening hours to join a queue.</p>}
        <p className="mt-4 text-sm text-slate-700">Waiting times are estimates based on people ahead of you and average service time. They are not guarantees.</p>
      </section>
    </Page>
  );
}
