import Link from "next/link";
import type { TicketStatus } from "@/lib/types";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2 font-bold tracking-tight text-slate-900 ${className}`} aria-label="QueueLess home">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="#0f766e" />
        <circle cx="10" cy="16" r="3" fill="#fff" />
        <circle cx="17" cy="16" r="3" fill="#fff" opacity=".7" />
        <circle cx="24" cy="16" r="3" fill="#fff" opacity=".4" />
      </svg>
      <span className="text-lg">Queue<span className="text-teal-700">Less</span></span>
    </Link>
  );
}

export function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Logo />
        <nav aria-label="Main" className="flex items-center gap-1 whitespace-nowrap text-sm font-medium text-slate-700">
          <Link className="rounded-md px-3 py-2 hover:bg-slate-100" href="/my-tickets">My tickets</Link>
          <Link className="hidden rounded-md px-3 py-2 hover:bg-slate-100 sm:block" href="/staff">Staff</Link>
          <Link className="rounded-md bg-teal-700 px-3 py-2 text-white hover:bg-teal-800" href="/business">For business</Link>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-5xl px-4 py-6 text-sm text-slate-600">
        <p className="font-medium text-slate-800">QueueLess — Less Waiting. Better Service.</p>
        <p className="mt-1">Built in Ilorin, Kwara State. Waiting times are estimates, not guarantees. QueueLess is not an official government platform.</p>
      </div>
    </footer>
  );
}

const BADGE: Record<TicketStatus, { label: string; cls: string }> = {
  waiting: { label: "Waiting", cls: "bg-amber-100 text-amber-900" },
  notified: { label: "Almost your turn", cls: "bg-amber-100 text-amber-900" },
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

export const btnPrimary =
  "inline-flex min-h-11 items-center justify-center rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60";
export const btnGhost =
  "inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:opacity-60";
export const inputCls =
  "min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-teal-700";
