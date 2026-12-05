import type { Metadata } from "next";
import { SignInForm } from "@/components/simple-form";
import { Card, Page } from "@/components/ui";
import { signInAction } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <Page narrow>
      <p className="mx-auto mb-3 w-fit rounded-full bg-lime-accent/70 px-3 py-1 text-xs font-bold uppercase tracking-wider">Staff only</p>
      <h1 className="text-center text-4xl font-bold tracking-tight text-ink">Staff &amp; admin sign in</h1>
      <p className="mt-2 text-center text-slate-700">For branch staff, organisation admins and the QueueLess team. Customers never need to sign in.</p>
      <Card className="mt-6"><SignInForm action={signInAction} next={next} /></Card>
      <p className="mt-4 text-center text-xs text-slate-700">Demo build: one access code per role (staff, organisation, admin), set by environment variables. Real accounts with individual logins come with Supabase Auth.</p>
    </Page>
  );
}
