import Link from "next/link";
import { SearchForm } from "@/components/search-form";
import { IconBell, IconChart, IconCheck, IconClock, IconPin, IconQr, IconShield, IconSignal, IconUsers, IndustryIcon } from "@/components/icons";
import { Page } from "@/components/ui";
import type { Industry } from "@/lib/types";

const SECTORS: { i: Industry; t: string; d: string }[] = [
  { i: "healthcare", t: "Hospitals & clinics", d: "Registration, consultation, lab and pharmacy queues. Clinicians keep control of who is seen first." },
  { i: "banking", t: "Banks", d: "Account opening, card collection, BVN support and customer care without crowding the hall." },
  { i: "telecom", t: "Telecom centres", d: "SIM swap, NIN linkage and complaints with a clear place in line." },
  { i: "government", t: "Government centres", d: "NIN enrolment, passports, vehicle and tax services, where an institution chooses to join." },
  { i: "education", t: "Universities", d: "Registration and department-by-department clearance, tracked in one place." },
];

const STEPS = [
  ["Find a branch", "Search by area, name, postcode or your location."],
  ["Pick a service", "See who is waiting and about how long it will take."],
  ["Get your ticket", "A digital number and QR code, live on your phone."],
  ["Arrive when called", "You get alerted as your turn nears. No standing around."],
];

const WAYS = [
  { icon: IconPin, t: "Remote", d: "Join from home or work before you set out." },
  { icon: IconQr, t: "Scan at the branch", d: "Scan the QR code on the wall. No app to install." },
  { icon: IconUsers, t: "Assisted walk-in", d: "Front-desk staff register people without smartphones, so nobody is left out." },
];

const FAQ = [
  ["Do customers pay to join a queue?", "No. Joining a queue is free for customers. QueueLess never sells priority in essential or regulated service queues."],
  ["How accurate is the waiting time?", "It is an estimate based on how many people are ahead, the average service time and how many counters are open. It is indicative, not a guarantee, and it improves as a branch records real service times."],
  ["What if I do not know my postcode?", "Postcode is optional. Search by area, name or neighbourhood, or let your phone share its location. Declining location access never blocks you."],
  ["What if I do not have a smartphone?", "Ask the front desk. Staff can register you and give you a printed or spoken ticket number."],
  ["Is my information visible to others?", "Public screens show ticket numbers only, never names or details. Staff see only their own branch, and every queue action is logged."],
];

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-gradient-to-br from-teal-950 via-teal-900 to-teal-700 text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 lg:grid-cols-[1.15fr_.85fr] lg:py-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-teal-50 ring-1 ring-white/20">
              <span className="size-2 rounded-full bg-emerald-300" aria-hidden="true" /> Now piloting in Ilorin, Kwara State
            </p>
            <h1 className="mt-4 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">Less waiting.<br />Better service.</h1>
            <p className="mt-4 max-w-xl text-lg text-teal-50">
              Join the queue from wherever you are, watch your place move in real time, and walk in when it is your turn. For clinics, banks, telecom centres, government offices and universities.
            </p>
            <div className="mt-6 max-w-xl"><SearchForm id="hero" /></div>
            <p className="mt-3 text-sm text-teal-100">No smartphone? Ask the branch front desk to register you.</p>
          </div>
          <div className="mx-auto w-full max-w-xs" aria-hidden="true">
            <div className="rotate-2 rounded-[2rem] bg-slate-950 p-3 shadow-2xl ring-1 ring-white/20">
              <div className="overflow-hidden rounded-[1.5rem] bg-white text-slate-900">
                <div className="bg-slate-800 px-4 py-3 text-white"><p className="text-xs opacity-80">Adeyemi Family Clinic · Tanke</p><p className="text-sm font-semibold">General consultation</p></div>
                <div className="space-y-3 p-4 text-center">
                  <p className="text-xs text-slate-600">Your number</p>
                  <p className="text-5xl font-extrabold">A-042</p>
                  <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">You&apos;re next</span>
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2 text-xs"><div><p className="text-slate-600">Position</p><p className="text-lg font-bold">3</p></div><div><p className="text-slate-600">Ahead</p><p className="text-lg font-bold">2</p></div><div><p className="text-slate-600">Est. wait</p><p className="text-lg font-bold">18m</p></div></div>
                  <div className="mx-auto grid size-24 grid-cols-6 gap-0.5 rounded-lg bg-white p-1 ring-1 ring-slate-200">{Array.from({ length: 36 }, (_, i) => <span key={i} className={[0,1,2,5,6,8,10,11,12,14,17,18,20,22,23,24,27,29,30,32,33,35].includes(i) ? "bg-slate-900" : "bg-slate-100"} />)}</div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-xs text-teal-100">Illustrative ticket</p>
          </div>
        </div>
      </section>

      <Page>
        <section aria-labelledby="sectors" className="py-6">
          <h2 id="sectors" className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Built for the places we wait most</h2>
          <p className="mt-2 max-w-2xl text-slate-700">One platform, five sectors, each with its own services and rules.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SECTORS.map((s) => (
              <li key={s.i}>
                <Link href={`/search?industry=${s.i}`} className="group flex h-full flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-teal-600 hover:shadow-md">
                  <span className="flex size-12 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><IndustryIcon industry={s.i} /></span>
                  <h3 className="text-lg font-semibold text-slate-900">{s.t}</h3>
                  <p className="text-sm text-slate-700">{s.d}</p>
                  <span className="mt-auto text-sm font-semibold text-teal-800 group-hover:underline">Browse queues →</span>
                </Link>
              </li>
            ))}
            <li className="flex flex-col justify-center rounded-2xl bg-teal-50 p-5">
              <h3 className="text-lg font-semibold text-teal-950">Not on the list?</h3>
              <p className="mt-1 text-sm text-teal-900">QueueLess works for any counter-based service. Register your organisation and we will help you set it up.</p>
              <Link href="/business" className="mt-3 text-sm font-semibold text-teal-900 underline">Register your organisation</Link>
            </li>
          </ul>
        </section>

        <section aria-labelledby="how" className="py-10">
          <h2 id="how" className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">How it works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="rounded-2xl border border-slate-200 bg-white p-5">
                <span className="flex size-9 items-center justify-center rounded-full bg-teal-700 text-sm font-bold text-white">{i + 1}</span>
                <h3 className="mt-3 font-semibold text-slate-900">{t}</h3>
                <p className="mt-1 text-sm text-slate-700">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="ways" className="rounded-3xl bg-slate-900 px-5 py-10 text-white sm:px-10">
          <h2 id="ways" className="text-2xl font-bold tracking-tight sm:text-3xl">Three ways to join, so nobody is excluded</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {WAYS.map((w) => (
              <li key={w.t} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                <w.icon className="text-teal-300" />
                <h3 className="mt-3 text-lg font-semibold">{w.t}</h3>
                <p className="mt-1 text-sm text-slate-200">{w.d}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="both" className="grid gap-6 py-12 lg:grid-cols-2">
          <h2 id="both" className="sr-only">Benefits</h2>
          {[
            { t: "For customers", icon: IconClock, items: ["Find nearby branches by area, name, postcode or GPS", "See live position and estimated wait", "Alerts when your turn is close and when you are called", "Cancel any time, rate your visit afterwards"] },
            { t: "For organisations", icon: IconChart, items: ["One screen to call, serve, skip and recall", "Branches, services, counters and opening hours in one place", "Wait times, peaks, no-shows and satisfaction", "Role-based access and a full audit trail"] },
          ].map((c) => (
            <div key={c.t} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-teal-50 text-teal-800"><c.icon /></span><h3 className="text-xl font-semibold text-slate-900">{c.t}</h3></div>
              <ul className="mt-4 space-y-2">
                {c.items.map((x) => <li key={x} className="flex gap-2 text-slate-800"><IconCheck className="mt-0.5 size-5 shrink-0 text-teal-700" />{x}</li>)}
              </ul>
            </div>
          ))}
        </section>

        <section aria-labelledby="real" className="grid gap-4 md:grid-cols-3">
          <h2 id="real" className="sr-only">Designed for Nigeria and for trust</h2>
          {[
            { icon: IconSignal, t: "Light and fast", d: "Works in the browser on modest phones and patchy data. Your place is safe even if you go offline." },
            { icon: IconBell, t: "Honest estimates", d: "Times are shown as estimates and recalculated as the queue moves. We never promise what we cannot know." },
            { icon: IconShield, t: "Private by design", d: "Public screens show numbers, not names. Staff see only their branch. Priority rules are set by the organisation, never sold." },
          ].map((c) => (
            <div key={c.t} className="rounded-2xl border border-slate-200 bg-white p-5">
              <c.icon className="text-teal-700" />
              <h3 className="mt-3 font-semibold text-slate-900">{c.t}</h3>
              <p className="mt-1 text-sm text-slate-700">{c.d}</p>
            </div>
          ))}
        </section>

        <section aria-labelledby="faq" className="mx-auto max-w-3xl py-12">
          <h2 id="faq" className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Questions</h2>
          <div className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group p-4">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold text-slate-900 [&::-webkit-details-marker]:hidden">
                  {q}<span aria-hidden="true" className="text-xl text-teal-700 group-open:rotate-45">+</span>
                </summary>
                <p className="pb-2 pt-1 text-slate-700">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="rounded-3xl bg-gradient-to-br from-teal-900 to-teal-700 p-8 text-white sm:p-12">
          <h2 className="text-2xl font-bold sm:text-3xl">Run a clinic, bank branch or service centre?</h2>
          <p className="mt-2 max-w-2xl text-teal-50">Give customers a live queue and give your staff one calm screen. Register your organisation to join the Ilorin pilot.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/business" className="inline-flex min-h-11 items-center rounded-xl bg-white px-5 font-semibold text-teal-900 hover:bg-teal-50">Register your organisation</Link>
            <Link href="/signin" className="inline-flex min-h-11 items-center rounded-xl border border-white/40 px-5 font-semibold text-white hover:bg-white/10">Staff sign in</Link>
          </div>
        </section>
      </Page>
    </>
  );
}
