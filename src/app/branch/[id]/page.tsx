import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JoinButton } from "@/components/join-button";
import { getBranch } from "@/lib/demo-store";

type P = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const b = getBranch((await params).id);
  return { title: b ? `${b.organisation_name} — ${b.branch_name}` : "Branch" };
}

export default async function BranchPage({ params }: P) {
  const b = getBranch((await params).id);
  if (!b) notFound();
  return (
    <div className="space-y-6">
      <Link href="/search" className="text-sm font-medium text-teal-800 underline">← Back to results</Link>
      <header>
        <h1 className="text-3xl font-bold text-slate-900">{b.organisation_name}</h1>
        <p className="text-lg text-slate-700">{b.branch_name}</p>
        <p className="mt-2 text-slate-700">{b.street_address}{b.lga ? `, ${b.lga}` : ""}, {b.city}, {b.state}{b.postcode ? ` ${b.postcode}` : ""}</p>
        <p className="mt-1 text-slate-700">
          Hours {b.hours} ·{" "}
          <span className={`font-semibold ${b.is_open ? "text-emerald-800" : "text-slate-800"}`}>{b.is_open ? "Open now" : "Closed now"}</span>
        </p>
      </header>
      <section aria-labelledby="svc">
        <h2 id="svc" className="text-xl font-semibold text-slate-900">Choose a service</h2>
        <ul className="mt-3 space-y-3">
          {b.services.map((s) => (
            <li key={s.id} className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">{s.name}</h3>
                <p className="text-sm text-slate-700"><strong>{s.waiting}</strong> waiting · about <strong>{s.est_wait_minutes} min</strong></p>
              </div>
              <JoinButton serviceId={s.id} label={`Join ${s.name} queue`} disabled={!b.is_open} />
            </li>
          ))}
        </ul>
        {!b.is_open && <p className="mt-3 text-sm text-slate-700">This branch is closed. Come back during opening hours to join a queue.</p>}
        <p className="mt-4 text-sm text-slate-700">Waiting times are estimates based on people ahead of you and average service time. They are not guarantees.</p>
      </section>
    </div>
  );
}
