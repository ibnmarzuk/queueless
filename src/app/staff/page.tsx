import type { Metadata } from "next";
import { StaffConsole } from "@/components/staff-console";
import { Page, btnGhost } from "@/components/ui";
import { listBranchesForStaff, staffBoard } from "@/lib/store";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Staff console" };
export const dynamic = "force-dynamic";

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  await requireRole("staff", "/staff");
  const branches = await listBranchesForStaff();
  const branchId = (await searchParams).branch ?? branches[0].id;
  const board = (await staffBoard(branchId)) ?? (await staffBoard(branches[0].id))!;
  return (
    <Page>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Staff console</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{board.branch_name}</h1>
          <p className="text-slate-700">{board.organisation_name}</p>
        </div>
        <form method="get" className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
          <div className="min-w-0 flex-1 sm:flex-none">
            <label htmlFor="branch" className="mb-1 block text-sm font-medium text-slate-800">Branch</label>
            <select id="branch" name="branch" defaultValue={branchId} className="min-h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base">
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
