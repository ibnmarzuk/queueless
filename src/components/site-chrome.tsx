import Link from "next/link";
import { getCustomerId, getRole } from "@/lib/session";
import { unreadCount } from "@/lib/store";
import { signOutAction } from "@/app/actions";
import { IconBell, IconMenu } from "./icons";
import { Logo } from "./ui";

const navLink = "rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900";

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
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">{links}</nav>
        <div className="flex items-center gap-2">
          <Link href="/notifications" className="relative inline-flex size-11 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}>
            <IconBell />
            {unread > 0 && <span className="absolute right-1.5 top-1.5 flex min-w-5 items-center justify-center rounded-full bg-teal-700 px-1 text-[11px] font-bold leading-5 text-white">{unread}</span>}
          </Link>
          {role ? (
            <>
              <Link href={consoleHref} className="hidden min-h-11 items-center rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 sm:inline-flex">
                {role === "admin" ? "Admin" : role === "org" ? "Organisation" : "Staff"} console
              </Link>
              <form action={signOutAction} className="hidden sm:block"><button className="min-h-11 rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100">Sign out</button></form>
            </>
          ) : (
            <Link href="/signin" className="hidden min-h-11 items-center rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-800 hover:bg-slate-50 sm:inline-flex">Staff sign in</Link>
          )}
          <details className="relative md:hidden">
            <summary className="flex size-11 cursor-pointer list-none items-center justify-center rounded-lg text-slate-800 hover:bg-slate-100 [&::-webkit-details-marker]:hidden" aria-label="Menu"><IconMenu /></summary>
            <div className="absolute right-0 mt-2 flex w-56 flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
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
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-3 lg:col-span-1">
          <Logo />
          <p className="text-sm text-slate-600">Less Waiting. Better Service. Smart queue management for the places Nigerians wait most.</p>
          <p className="text-sm text-slate-600">Built in Ilorin, Kwara State.</p>
        </div>
        <nav aria-label="For customers" className="space-y-2">
          <p className="text-sm font-semibold text-slate-900">Customers</p>
          <ul className="space-y-2">
            <li><Link className={col} href="/search">Find a queue</Link></li>
            <li><Link className={col} href="/my-tickets">My tickets</Link></li>
            <li><Link className={col} href="/notifications">Notifications</Link></li>
          </ul>
        </nav>
        <nav aria-label="For organisations" className="space-y-2">
          <p className="text-sm font-semibold text-slate-900">Organisations</p>
          <ul className="space-y-2">
            <li><Link className={col} href="/business">Register your organisation</Link></li>
            <li><Link className={col} href="/signin">Staff and admin sign in</Link></li>
          </ul>
        </nav>
        <div className="space-y-2 text-sm text-slate-600">
          <p className="font-semibold text-slate-900">Good to know</p>
          <p>Waiting times are estimates, not guarantees.</p>
          <p>QueueLess is not an official government platform unless an institution formally authorises it.</p>
        </div>
      </div>
      <div className="border-t border-slate-200 py-4 text-center text-xs text-slate-600">© 2026 QueueLess. All rights reserved.</div>
    </footer>
  );
}

