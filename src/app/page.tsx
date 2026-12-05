import Link from "next/link";
import { SearchForm } from "@/components/search-form";
import { INDUSTRIES } from "@/lib/types";

const STEPS = [
  ["Find a branch", "Search by area, name, postcode or your location."],
  ["Join the queue", "Pick a service and get a digital ticket with your number."],
  ["Track it live", "See your position and estimated wait from anywhere."],
  ["Arrive when called", "Show your ticket at the counter. No standing around."],
];

export default function Home() {
  return (
    <>
      <section className="py-4 text-center sm:py-8">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">Less waiting. <span className="text-teal-700">Better service.</span></h1>
        <p className="mx-auto mt-3 max-w-xl text-lg text-slate-700">
          Join queues at clinics, banks, telecom centres, government offices and universities in Ilorin, without standing in line.
        </p>
      </section>
      <section aria-labelledby="find" className="mx-auto max-w-2xl">
        <h2 id="find" className="sr-only">Find a queue</h2>
        <SearchForm />
        <p className="mt-3 text-center text-sm text-slate-700">
          No smartphone? Ask the branch front desk to register you.
        </p>
      </section>
      <section aria-labelledby="how" className="mt-12">
        <h2 id="how" className="text-2xl font-bold text-slate-900">How it works</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="rounded-2xl border border-slate-200 bg-white p-4">
              <span className="flex size-8 items-center justify-center rounded-full bg-teal-700 text-sm font-bold text-white">{i + 1}</span>
              <h3 className="mt-3 font-semibold text-slate-900">{t}</h3>
              <p className="mt-1 text-sm text-slate-700">{d}</p>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="who" className="mt-12">
        <h2 id="who" className="text-2xl font-bold text-slate-900">Browse by service</h2>
        <ul className="mt-4 flex flex-wrap gap-2">
          {INDUSTRIES.map((i) => (
            <li key={i.value}>
              <Link href={`/search?industry=${i.value}`} className="inline-flex min-h-11 items-center rounded-full border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-100">
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="mt-12 rounded-2xl bg-teal-800 p-6 text-white">
        <h2 className="text-xl font-bold">Run a clinic, bank branch or service centre?</h2>
        <p className="mt-1 max-w-xl text-teal-50">Give customers a live queue and give your staff one simple screen to call the next person.</p>
        <Link href="/business" className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-white px-4 font-semibold text-teal-900 hover:bg-teal-50">Register your organisation</Link>
      </section>
    </>
  );
}
