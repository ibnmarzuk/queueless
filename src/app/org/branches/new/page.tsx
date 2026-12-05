import type { Metadata } from "next";
import Link from "next/link";
import { BranchForm } from "@/components/org-forms";
import { Card, Page, PageHeader } from "@/components/ui";
import { getOrganisation } from "@/lib/store";
import { currentUser, requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Add branch" };

export default async function NewBranch({ searchParams }: { searchParams: Promise<{ org?: string }> }) {
  await requireRole("org", "/org");
  const me = await currentUser();
  const org = await getOrganisation(me?.role === "org" ? (me.orgId ?? "") : ((await searchParams).org ?? "org-adeyemi"));
  return (
    <Page narrow>
      <Link href="/org" className="inline-flex items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-white/70">← Dashboard</Link>
      <div className="mt-3"><PageHeader title="Add a branch" sub={org?.name} /></div>
      <Card>{org ? <BranchForm orgId={org.id} /> : <p>Organisation not found.</p>}</Card>
    </Page>
  );
}
