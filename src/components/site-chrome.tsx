import Link from "next/link";
import { getCustomerId, getRole } from "@/lib/session";
import { unreadCount } from "@/lib/store";
import { signOutAction } from "@/app/actions";
import { IconBell, IconMenu } from "./icons";
import { Logo } from "./ui";

const navLink = "rounded-full px-3 py-2 text-sm font-medium text-slate-700 hover:bg-black/5 hover:text-ink";

export async function Header() {
  const role = await getRole();
  const cid = await getCustomerId();
  const unread = cid ? await unreadCount(cid) : 0;
  const consoleHref = role === "admin" ? "/admin" : role === "org" ? "/org" : "/staff";
  const links = (
    <>
      <Link className={navLink} href="/search">Find a queue</Link>
      <Link className={navLink} href="/my-tickets">My tickets</Link>
      <Link className={navLink} href="/business">For business</Link>
    </>
  );
  return (
    <header className="sticky top-3 z-40 px-3 pt-3">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 rounded-full border border-black/5 bg-white/85 py-1.5 pl-4 pr-1.5 shadow-[0_8px_30px_-12px_rgba(14,31,23,0.25)] backdrop-blur">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">{links}</nav>
        <div className="flex items-center gap-2">
          <Link href="/notifications" className="relative inline-flex size-11 items-center justify-center rounded-lg text-slate-700 hover:bg-black/5" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
            <IconBell />
            {unread > 0 && <span className="absolute right-1.5 top-1.5 flex min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] font-bold leading-5 text-white">{unread}</span>}
          </Link>
          {role ? (
            <>
              <Link href={consoleHref} className="hidden min-h-11 items-center rounded-full bg-ink px-4 text-sm font-semibold text-white hover:bg-teal-900 sm:inline-flex">
                {role === "admin" ? "Admin" : role === "org" ? "Organisation" : "Staff"} console
              </Link>
              <form action={signOutAction} className="hidden sm:block"><button className="min-h-11 rounded-full px-3 text-sm font-medium text-slate-700 hover:bg-black/5">Sign out</button></form>
            </>
          ) : (
            <Link href="/signin" className="hidden min-h-11 items-center gap-2 rounded-full bg-ink py-1 pl-4 pr-1 text-sm font-semibold text-white hover:bg-teal-900 sm:inline-flex">Staff sign in<span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-lime-accent text-ink">↗</span></Link>
          )}
          <details className="relative md:hidden">
            <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-full text-slate-800 hover:bg-black/5 [&::-webkit-details-marker]:hidden" aria-label="Menu"><IconMenu /></summary>
            <div className="absolute right-0 mt-3 flex w-56 flex-col gap-1 rounded-3xl border border-black/5 bg-white p-2 shadow-xl">
              {links}
              <hr className="my-1 border-slate-200" />
              {role ? (
                <>
                  <Link className={navLink} href={consoleHref}>Open console</Link>
                  <form action={signOutAction}><button className={`${navLink} w-full text-left`}>Sign out</button></form>
                </>
              ) : <Link className={navLink} href="/signin">Staff sign in</Link>}
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  const col = "text-sm text-slate-600 hover:text-slate-900";
  return (
    <footer className="mt-auto border-t border-black/5 bg-white/60">
      <div className="mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3 lg:col-span-1">
          <Logo />
          <p className="text-sm text-slate-600">Less Waiting. Better Service. Smart queue management for the places Nigerians wait most.</p>
          <p className="text-sm text-slate-600">Built in Ilorin, Kwara State.</p>
        </div>
        <nav aria-label="For customers" className="space-y-2">
          <p className="font-display text-base font-bold text-ink">Customers</p>
          <ul className="space-y-2">
            <li><Link className={col} href="/search">Find a queue</Link></li>
            <li><Link className={col} href="/my-tickets">My tickets</Link></li>
            <li><Link className={col} href="/notifications">Notifications</Link></li>
            <li><Link className={col} href="/help">Help and support</Link></li>
          </ul>
        </nav>
        <nav aria-label="For organisations" className="space-y-2">
          <p className="font-display text-base font-bold text-ink">Organisations</p>
          <ul className="space-y-2">
            <li><Link className={col} href="/business">Register your organisation</Link></li>
            <li><Link className={col} href="/signin">Staff and admin sign in</Link></li>
          </ul>
        </nav>
        <div className="space-y-2 text-sm text-slate-600">
          <p className="font-display text-base font-bold text-ink">Good to know</p>
          <p>Waiting times are estimates, not guarantees.</p>
          <p>QueueLess is not an official government platform unless an institution formally authorises it.</p>
        </div>
      </div>
      <div className="border-t border-slate-200 py-4 text-center text-xs text-slate-600">© 2026 QueueLess. All rights reserved.</div>
    </footer>
  );
}

