import type { Metadata } from "next";
import { StaffConsole } from "@/components/staff-console";
import { StaffLogin } from "@/components/simple-form";
import { btnGhost } from "@/components/ui";
import { listBranchesForStaff, staffBoard } from "@/lib/demo-store";
import { isStaff } from "@/lib/session";
import { staffLoginAction, staffLogoutAction } from "../actions";

export const metadata: Metadata = { title: "Staff console" };
export const dynamic = "force-dynamic";

export default async function StaffPage({ searchParams }: { searchParams: Promise<{ branch?: string }> }) {
  if (!(await isStaff())) {
    return (
      <div className="space-y-4">
        <h1 className="text-center text-3xl font-bold text-slate-900">Staff console</h1>
        <StaffLogin action={staffLoginAction} />
      </div>
    );
  }
  const branches = listBranchesForStaff();
  const branchId = (await searchParams).branch ?? branches[0].id;
  const board = staffBoard(branchId) ?? staffBoard(branches[0].id)!;
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">{board.branch_name}</h1>
          <p className="text-slate-700">{board.organisation_name}</p>
        </div>
        <div className="flex items-end gap-2">
          <form method="get">
            <label htmlFor="branch" className="mb-1 block text-sm font-medium text-slate-800">Branch</label>
            <select id="branch" name="branch" defaultValue={branchId} className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-base">
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <button className={`${btnGhost} ml-2`}>Switch</button>
          </form>
          <form action={staffLogoutAction}><button className={btnGhost}>Sign out</button></form>
        </div>
      </header>
      <StaffConsole key={branchId} board={board} branchId={branchId} />
    </div>
  );
}
