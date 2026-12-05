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

const ROW_A = ["General consultation", "A-014", "SIM replacement", "Account opening", "L-007", "Pharmacy collection", "NIN enrolment", "S-021", "Bursary clearance"];
const ROW_B = ["Laboratory", "Customer care", "R-003", "Out-patient registration", "Card collection", "N-018", "Passport photo", "C-009", "Complaints desk"];

function Chips({ row }: { row: 0 | 1 }) {
  return (
    <>
      {(row === 0 ? ROW_A : ROW_B).map((x) => /^[A-Z]-\d+$/.test(x)
        ? <span key={x} className="shrink-0 rounded-full bg-ink px-5 py-3 font-mono text-sm font-bold text-lime-accent">{x}</span>
        : <span key={x} className="shrink-0 rounded-full bg-white px-5 py-3 text-sm font-medium text-slate-700 ring-1 ring-black/5">{x}</span>)}
    </>
  );
}

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 pb-10 pt-10 lg:grid-cols-[1.05fr_.95fr] lg:pb-16 lg:pt-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-slate-800 shadow-sm ring-1 ring-black/5">
              <span className="size-2 rounded-full bg-teal-600" aria-hidden="true" /> Now piloting in Ilorin, Kwara State
            </p>
            <h1 className="mt-5 text-5xl font-light leading-[1.02] tracking-[-0.04em] text-ink sm:text-6xl lg:text-7xl">
              Skip the crowd.<br /><strong className="font-extrabold">Keep your place in line.</strong>
            </h1>
            <p className="mt-5 max-w-md text-lg text-slate-700">Live queues for clinics, banks and service centres, on your phone. Arrive when it is your turn.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/search" className="inline-flex min-h-12 items-center gap-3 rounded-full bg-ink py-1.5 pl-6 pr-1.5 text-sm font-semibold text-white hover:bg-teal-900">
                Find a queue<span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-lime-accent text-ink">↗</span>
              </Link>
              <a href="#how" className="inline-flex min-h-12 items-center rounded-full bg-white px-6 text-sm font-semibold text-ink shadow-sm ring-1 ring-black/5 hover:bg-slate-50">See how it works</a>
            </div>
            <p className="mt-4 text-sm text-slate-700">No smartphone? Ask the branch front desk to register you.</p>
          </div>

          <div className="relative mx-auto aspect-square w-full max-w-md lg:max-w-none" aria-hidden="true">
            <div className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle_at_35%_30%,#2f7a55,#123d2c_58%,#0a2a1d)] shadow-[0_40px_80px_-30px_rgba(14,31,23,0.6)]" />
            <div className="dots absolute inset-[8%] rounded-full opacity-60 [mask-image:radial-gradient(circle,#000_55%,transparent_72%)]" />
            <svg viewBox="0 0 100 100" className="absolute inset-[8%] size-[84%] text-lime-accent" fill="none" stroke="currentColor" strokeWidth=".6">
              <circle cx="50" cy="50" r="44" strokeDasharray="1 3" />
              <path d="M18 62 C 30 30, 62 24, 82 40" strokeWidth=".9" />
              <circle cx="18" cy="62" r="2" fill="currentColor" /><circle cx="50" cy="31" r="2" fill="currentColor" /><circle cx="82" cy="40" r="2" fill="currentColor" />
            </svg>

            <div className="floaty absolute left-[2%] top-[14%] flex items-center gap-2 rounded-full bg-white/90 py-2 pl-2 pr-4 shadow-lg ring-1 ring-black/5">
              <span className="flex size-8 items-center justify-center rounded-full bg-ink text-xs text-lime-accent">✓</span>
              <span className="text-xs leading-tight"><b className="block text-ink">Ticket A-042 issued</b><span className="text-slate-600">General consultation</span></span>
            </div>
            <div className="floaty absolute right-[0%] top-[36%] flex items-center gap-2 rounded-full bg-white/90 py-2 pl-2 pr-4 shadow-lg ring-1 ring-black/5 [animation-delay:-2s]">
              <span className="flex size-8 items-center justify-center rounded-full bg-ink text-xs text-lime-accent">2</span>
              <span className="text-xs leading-tight"><b className="block text-ink">2 people ahead</b><span className="text-slate-600">About 18 minutes</span></span>
            </div>
            <div className="floaty absolute bottom-[8%] right-[6%] flex items-center gap-2 rounded-full bg-white/90 py-2 pl-2 pr-4 shadow-lg ring-1 ring-black/5 [animation-delay:-4s]">
              <span className="flex size-8 items-center justify-center rounded-full bg-lime-accent text-xs text-ink">●</span>
              <span className="text-xs leading-tight"><b className="block text-ink">You&apos;re next</b><span className="text-slate-600">Head to Counter 2</span></span>
            </div>

            <div className="absolute bottom-[10%] left-[6%] w-[38%] -rotate-6 rounded-3xl bg-[#faf9f4] p-3 shadow-2xl ring-1 ring-black/10">
              <p className="text-[10px] font-medium text-slate-600">Your number</p>
              <p className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">A-042</p>
              <div className="mt-2 space-y-1.5"><div className="h-1.5 w-full rounded-full bg-teal-800" /><div className="h-1.5 w-4/5 rounded-full bg-teal-800/40" /><div className="h-1.5 w-3/5 rounded-full bg-teal-800/40" /></div>
              <span className="mt-3 inline-block rounded-full bg-lime-accent px-2 py-0.5 text-[10px] font-bold text-ink">Position 3</span>
            </div>
          </div>
        </div>

        <div className="relative pb-14" aria-hidden="true">
          <div className="marquee"><div className="marquee-track">{[0, 1].map((k) => <Chips key={k} row={0} />)}</div></div>
          <div className="marquee mt-3"><div className="marquee-track rev">{[0, 1].map((k) => <Chips key={k} row={1} />)}</div></div>
        </div>
        <p className="mx-auto -mt-2 mb-10 w-fit rounded-full bg-ink px-6 py-3 text-center text-lg font-semibold tracking-tight text-white shadow-xl sm:text-xl">
          Long lines. No updates. <span className="text-lime-accent">No place.</span>
        </p>
        <div className="mx-auto max-w-3xl px-4"><SearchForm id="hero" /></div>
      </section>

      <Page>
        <section aria-labelledby="sectors" className="py-6">
          <h2 id="sectors" className="text-3xl font-light tracking-[-0.03em] text-ink sm:text-4xl">Built for the places we wait most</h2>
          <p className="mt-2 max-w-2xl text-slate-700">One platform, five sectors, each with its own services and rules.</p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SECTORS.map((s) => (
              <li key={s.i}>
                <Link href={`/search?industry=${s.i}`} className="group flex h-full flex-col gap-3 rounded-3xl border border-black/5 bg-white p-5 shadow-sm transition hover:border-teal-600 hover:shadow-md">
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

        <section id="how" aria-labelledby="how-h" className="scroll-mt-24 py-10">
          <h2 id="how-h" className="text-3xl font-light tracking-[-0.03em] text-ink sm:text-4xl">How it works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([t, d], i) => (
              <li key={t} className="rounded-3xl border border-black/5 bg-white p-5">
                <span className="flex size-9 items-center justify-center rounded-full bg-ink text-sm font-bold text-lime-accent">{i + 1}</span>
                <h3 className="mt-3 font-semibold text-slate-900">{t}</h3>
                <p className="mt-1 text-sm text-slate-700">{d}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="ways" className="rounded-[2rem] bg-ink px-5 py-10 text-white sm:px-10">
          <h2 id="ways" className="text-2xl font-bold tracking-tight sm:text-3xl">Three ways to join, so nobody is excluded</h2>
          <ul className="mt-6 grid gap-4 md:grid-cols-3">
            {WAYS.map((w) => (
              <li key={w.t} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                <w.icon className="text-lime-accent" />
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
            <div key={c.t} className="rounded-3xl border border-black/5 bg-white p-6 shadow-sm">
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
            <div key={c.t} className="rounded-3xl border border-black/5 bg-white p-5">
              <c.icon className="text-teal-700" />
              <h3 className="mt-3 font-semibold text-slate-900">{c.t}</h3>
              <p className="mt-1 text-sm text-slate-700">{c.d}</p>
            </div>
          ))}
        </section>

        <section aria-labelledby="faq" className="mx-auto max-w-3xl py-12">
          <h2 id="faq" className="text-3xl font-light tracking-[-0.03em] text-ink sm:text-4xl">Questions</h2>
          <div className="mt-6 divide-y divide-slate-200 rounded-3xl border border-black/5 bg-white">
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

        <section className="rounded-[2rem] bg-teal-900 p-8 text-white sm:p-12">
          <h2 className="text-2xl font-bold sm:text-3xl">Run a clinic, bank branch or service centre?</h2>
          <p className="mt-2 max-w-2xl text-teal-50">Give customers a live queue and give your staff one calm screen. Register your organisation to join the Ilorin pilot.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/business" className="inline-flex min-h-11 items-center rounded-full bg-lime-accent px-6 font-semibold text-ink hover:brightness-95">Register your organisation</Link>
            <Link href="/signin" className="inline-flex min-h-11 items-center rounded-full border border-white/40 px-6 font-semibold text-white hover:bg-white/10">Staff sign in</Link>
          </div>
        </section>
      </Page>
    </>
  );
}
