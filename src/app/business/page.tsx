import type { Metadata } from "next";
import { BusinessForm } from "@/components/simple-form";
import { IconBell, IconChart, IconShield } from "@/components/icons";
import { Page } from "@/components/ui";
import { INDUSTRIES } from "@/lib/types";
import { registerBusinessAction } from "../actions";

export const metadata: Metadata = { title: "Register your organisation" };

export default function Business() {
  return (
    <Page>
      <div className="grid gap-10 lg:grid-cols-2">
        <div>
          <p className="inline-flex rounded-full bg-lime-accent/70 px-3 py-1 text-xs font-bold uppercase tracking-wider text-ink">For organisations</p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-slate-900">Turn your waiting room into a calm, measured operation.</h1>
          <p className="mt-3 text-lg text-slate-700">Register your organisation, add branches, services and counters, and open your first queue. New organisations are reviewed by our team before they appear in the directory.</p>
          <ul className="mt-6 space-y-4">
            {[
              [IconBell, "Customers join remotely, by QR or at the front desk", "And get alerted as their turn approaches."],
              [IconChart, "See where the day goes", "Wait times, peaks, no-shows and satisfaction per branch and service."],
              [IconShield, "Control and accountability", "Role-based access, branch isolation, priority rules you configure, and an audit trail."],
            ].map(([I, t, d]) => {
              const Icon = I as typeof IconBell;
              return <li key={String(t)} className="flex gap-3"><span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-ink text-lime-accent"><Icon /></span><div><p className="font-semibold text-slate-900">{String(t)}</p><p className="text-sm text-slate-700">{String(d)}</p></div></li>;
            })}
          </ul>
          <p className="mt-6 text-sm text-slate-700">Pilot organisations use QueueLess free while we learn together. Pricing is set after the pilot.</p>
        </div>
        <div><BusinessForm action={registerBusinessAction} industries={INDUSTRIES} /></div>
      </div>
    </Page>
  );
}
