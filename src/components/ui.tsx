import Link from "next/link";
import type { TicketStatus } from "@/lib/types";

export function Logo({ className = "", light = false }: { className?: string; light?: boolean }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 ${light ? "text-white" : "text-ink"} ${className}`} aria-label="QueueLess home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/queueless-mark.svg" alt="" width="36" height="36" className="size-9" />
      <span className="font-display text-xl font-extrabold uppercase italic tracking-tight">Queue<span className={light ? "text-lime-accent" : "text-teal-700"}>Less</span></span>
    </Link>
  );
}

const BADGE: Record<TicketStatus, { label: string; cls: string }> = {
  waiting: { label: "Waiting", cls: "bg-amber-100 text-amber-900" },
  notified: { label: "You're next", cls: "bg-amber-100 text-amber-900" },
  called: { label: "Called", cls: "bg-teal-100 text-teal-900" },
  serving: { label: "Being served", cls: "bg-blue-100 text-blue-900" },
  served: { label: "Served", cls: "bg-slate-200 text-slate-800" },
  skipped: { label: "Skipped", cls: "bg-orange-100 text-orange-900" },
  no_show: { label: "No show", cls: "bg-red-100 text-red-900" },
  cancelled: { label: "Cancelled", cls: "bg-slate-200 text-slate-800" },
};

export function StatusBadge({ status }: { status: TicketStatus }) {
  const b = BADGE[status];
  return <span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${b.cls}`}>{b.label}</span>;
}

export function PageHeader({ title, sub, actions, eyebrow }: { title: string; sub?: string; actions?: React.ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-lime-accent/70 px-3 py-1 text-xs font-bold uppercase tracking-wider text-ink">{eyebrow}</p>}
        <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">{title}</h1>
        {sub && <p className="mt-2 max-w-2xl text-lg text-slate-700">{sub}</p>}
      </div>
      {actions}
    </div>
  );
}

/** Dark, dotted hero panel used at the top of detail pages. */
export function Hero({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <section className={`relative overflow-hidden rounded-[2rem] bg-ink p-6 text-white sm:p-10 ${className}`}>
      <div aria-hidden="true" className="dots pointer-events-none absolute -right-24 -top-24 size-80 rounded-full opacity-40 [mask-image:radial-gradient(circle,#000_30%,transparent_70%)]" />
      <div className="relative">{children}</div>
    </section>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`relative rounded-3xl border border-black/5 bg-white p-5 shadow-[0_1px_2px_rgba(14,31,23,0.04),0_8px_24px_-12px_rgba(14,31,23,0.12)] ${className}`}>{children}</div>;
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-sm text-slate-700">{label}</p>
      <p className="font-display tnum mt-1 text-4xl font-bold tracking-tight text-ink">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-600">{hint}</p>}
    </Card>
  );
}

export function Bars({ data, label }: { data: { label: string; value: number }[]; label: string }) {
  const max = Math.max(...data.map((d) => d.value), 1);
  return (
    <figure>
      <div className="flex h-36 items-end gap-1.5" role="img" aria-label={`${label}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
        {data.map((d) => (
          <div key={d.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[11px] font-medium text-slate-700">{d.value || ""}</span>
            <div className="w-full rounded-t-md bg-teal-600" style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value ? 4 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5" aria-hidden="true">
        {data.map((d) => <span key={d.label} className="flex-1 text-center text-[11px] text-slate-600">{d.label}</span>)}
      </div>
      <figcaption className="sr-only">{label}</figcaption>
    </figure>
  );
}

export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center rounded-full bg-ink px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60";
export const btnGhost =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-black/10 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60";
export const btnDanger =
  "inline-flex min-h-11 items-center justify-center rounded-full border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-800 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 disabled:opacity-60";
export const inputCls =
  "min-h-11 w-full rounded-2xl border border-black/10 bg-white px-4 py-2 text-base text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700";
export const labelCls = "mb-1 block text-sm font-medium text-slate-800";

export function Page({ children, narrow = false }: { children: React.ReactNode; narrow?: boolean }) {
  return <div className={`mx-auto w-full px-4 py-10 sm:py-14 ${narrow ? "max-w-xl" : "max-w-5xl"}`}>{children}</div>;
}
