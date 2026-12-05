import type { Metadata } from "next";
import { SignInForm } from "@/components/simple-form";
import { Card, Page } from "@/components/ui";
import { liveAuth } from "@/lib/session";
import { signInAction } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <Page narrow>
      <p className="mx-auto mb-3 w-fit rounded-full bg-lime-accent/70 px-3 py-1 text-xs font-bold uppercase tracking-wider">Staff only</p>
      <h1 className="text-center text-4xl font-bold tracking-tight text-ink">Staff &amp; admin sign in</h1>
      <p className="mt-2 text-center text-slate-700">For branch staff, organisation admins and the QueueLess team. Customers never need to sign in.</p>
      <Card className="mt-6"><SignInForm action={signInAction} next={next} live={liveAuth()} /></Card>
      {liveAuth()
        ? <p className="mt-4 text-center text-xs text-slate-700">No account yet? Your organisation admin creates it for you and gives you a temporary password.</p>
        : <p className="mt-4 text-center text-xs text-slate-700">Demo mode (no database connected): one access code per role. Real accounts switch on automatically when a database is connected.</p>}
    </Page>
  );
}
