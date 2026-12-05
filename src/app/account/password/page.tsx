import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChangePasswordForm } from "@/components/simple-form";
import { Card, Page } from "@/components/ui";
import { currentUser } from "@/lib/session";
import { changePasswordAction } from "../../actions";

export const metadata: Metadata = { title: "Choose a new password" };
export const dynamic = "force-dynamic";

export default async function PasswordPage() {
  const u = await currentUser();
  if (!u) redirect("/signin");
  return (
    <Page narrow>
      <p className="mx-auto mb-3 w-fit rounded-full bg-lime-accent/70 px-3 py-1 text-xs font-bold uppercase tracking-wider">{u.mustChange ? "First sign-in" : "Account"}</p>
      <h1 className="text-center text-4xl font-bold tracking-tight text-ink">Choose your own password</h1>
      <p className="mt-2 text-center text-slate-700">{u.mustChange ? "The password you were given is temporary. Replace it before you continue." : `Signed in as ${u.email}.`}</p>
      <Card className="mt-6"><ChangePasswordForm action={changePasswordAction} /></Card>
    </Page>
  );
}
