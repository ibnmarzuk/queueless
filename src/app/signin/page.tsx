import type { Metadata } from "next";
import { SignInForm } from "@/components/simple-form";
import { Card, Page } from "@/components/ui";
import { signInAction } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <Page narrow>
      <h1 className="text-center text-3xl font-bold tracking-tight text-slate-900">Staff &amp; admin sign in</h1>
      <p className="mt-2 text-center text-slate-700">For branch staff, organisation admins and the QueueLess team. Customers never need to sign in.</p>
      <Card className="mt-6"><SignInForm action={signInAction} next={next} /></Card>
      <p className="mt-4 text-center text-xs text-slate-700">Demo build: one access code per role (staff, organisation, admin), set by environment variables. Real accounts with individual logins come with Supabase Auth.</p>
    </Page>
  );
}
