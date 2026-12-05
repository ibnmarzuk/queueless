import type { Metadata } from "next";
import { StaffConsole } from "@/components/staff-console";
import { Page, btnGhost } from "@/components/ui";
import { listBranchesForStaff, staffBoard } from "@/lib/store";
import { currentUser, requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Staff console" };
export const dynamic = "force-dynamic";

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  await requireRole("staff", "/staff");
  const me = await currentUser();
  const all = await listBranchesForStaff();
  // Real accounts: staff see only their own branch, organisation admins only their organisation's branches.
  const branches = !me || me.role === "admin" ? all : all.filter((b) => (me.role === "staff" ? b.id === me.branchId : b.org_id === me.orgId));
  if (!branches.length) return <Page narrow><p className="text-center text-slate-700">Your account is not linked to a branch yet. Ask your organisation admin.</p></Page>;
  const branchId = (await searchParams).branch ?? branches[0].id;
  const board = (await staffBoard(branchId)) ?? (await staffBoard(branches[0].id))!;
  return (
    <Page>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="mb-2 inline-flex rounded-full bg-lime-accent/70 px-3 py-1 text-xs font-bold uppercase tracking-wider">Staff console</p>
          <h1 className="text-4xl font-bold tracking-tight text-ink sm:text-5xl">{board.branch_name}</h1>
          <p className="text-slate-700">{board.organisation_name}</p>
        </div>
        <form method="get" className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
          <div className="min-w-0 flex-1 sm:flex-none">
            <label htmlFor="branch" className="mb-1 block text-sm font-medium text-slate-800">Branch</label>
            <select id="branch" name="branch" defaultValue={branchId} className="min-h-11 w-full rounded-2xl border border-black/10 bg-white px-4 text-base">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <button className={btnGhost}>Switch</button>
        </form>
      </header>
      <StaffConsole key={branchId} board={board} branchId={branchId} />
    </Page>
  );
}
