import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CreateUserForm, MemberActions } from "@/components/team-forms";
import { Card, Page, PageHeader } from "@/components/ui";
import { currentUser, requireRole } from "@/lib/session";
import { listTeam } from "@/lib/pg-auth";
import { listBranchesForStaff, listOrganisations } from "@/lib/store";

export const metadata: Metadata = { title: "Team and accounts" };
export const dynamic = "force-dynamic";

const ROLE: Record<string, string> = { admin: "Super admin", org: "Organisation admin", staff: "Branch staff" };

export default async function Team() {
  await requireRole("org", "/team");
  const me = await currentUser();
  if (!me) redirect("/org"); // demo mode has no accounts
  const [team, orgs, branches] = await Promise.all([listTeam(me), listOrganisations(), listBranchesForStaff()]);
  const myOrgs = me.role === "admin" ? orgs : orgs.filter((o) => o.id === me.orgId);
  const myBranches = branches.filter((b) => myOrgs.some((o) => o.id === b.org_id)).map((b) => ({ id: b.id, name: b.name, orgId: b.org_id }));
  return (
    <Page>
      <Link href={me.role === "admin" ? "/admin" : "/org"} className="mb-4 inline-flex items-center rounded-full bg-white px-4 py-2 text-sm font-semibold text-ink shadow-sm hover:bg-white/70">← Back</Link>
      <PageHeader eyebrow="Accounts" title="Team" sub={me.role === "admin" ? "Create accounts for organisation admins and branch staff. Each person gets their own login." : "Create logins for your branch staff. Each person gets their own."} />
      <Card className="mb-8">
        <h2 className="font-display mb-1 text-2xl font-bold text-ink">Add a person</h2>
        <p className="mb-4 text-sm text-slate-700">You will see a one-time temporary password. Give it to them privately. They must replace it the first time they sign in.</p>
        <CreateUserForm me={me.role === "admin" ? "admin" : "org"} orgs={myOrgs.map((o) => ({ id: o.id, name: o.name }))} branches={myBranches} />
      </Card>
      <h2 className="font-display mb-3 text-2xl font-bold text-ink">People ({team.length})</h2>
      {team.length === 0 ? <p className="text-slate-700">No accounts yet.</p> : (
        <ul className="space-y-3">
          {team.map((m) => (
            <li key={m.id} className="flex flex-wrap items-start justify-between gap-3 rounded-3xl border border-black/5 bg-white p-5 shadow-[0_8px_24px_-12px_rgba(14,31,23,0.15)]">
              <div>
                <p className="font-display text-xl font-bold text-ink">{m.name}{!m.active && <span className="ml-2 rounded-full bg-slate-200 px-2 py-0.5 align-middle text-xs font-semibold">Disabled</span>}{m.mustChange && m.active && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 align-middle text-xs font-semibold text-amber-900">Hasn&apos;t signed in yet</span>}</p>
                <p className="text-sm text-slate-700">{m.email}</p>
                <p className="text-sm text-slate-700">{ROLE[m.role]}{m.orgName ? ` · ${m.orgName}` : ""}{m.branchName ? ` · ${m.branchName}` : ""}</p>
              </div>
              {m.id !== me.id && <MemberActions id={m.id} active={m.active} />}
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
