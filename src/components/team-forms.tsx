"use client";
import { useActionState, useState } from "react";
import { createUserAction, resetPasswordAction, setActiveAction, type FormState } from "@/app/actions";
import { btnGhost, btnPrimary, inputCls, labelCls } from "./ui";

type Org = { id: string; name: string };
type Branch = { id: string; name: string; orgId: string };

export function CreateUserForm({ me, orgs, branches }: { me: "admin" | "org"; orgs: Org[]; branches: Branch[] }) {
  const [s, a, p] = useActionState<FormState, FormData>(createUserAction, {});
  const [role, setRole] = useState<string>("staff");
  const [org, setOrg] = useState(orgs[0]?.id ?? "");
  const opts = branches.filter((b) => b.orgId === org);
  const v = (k: string) => s.values?.[k] as string | undefined;
  return (
    <form action={a} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="u-name" className={labelCls}>Full name</label><input id="u-name" name="name" required defaultValue={v("name")} className={inputCls} /></div>
        <div><label htmlFor="u-email" className={labelCls}>Email</label><input id="u-email" name="email" type="email" required defaultValue={v("email")} className={inputCls} /></div>
        <div>
          <label htmlFor="u-role" className={labelCls}>Role</label>
          <select id="u-role" name="role" value={role} onChange={(e) => setRole(e.target.value)} className={inputCls}>
            <option value="staff">Branch staff</option>
            {me === "admin" && <option value="org">Organisation admin</option>}
            {me === "admin" && <option value="admin">Super admin (QueueLess team)</option>}
          </select>
        </div>
        {me === "admin" && role !== "admin" && (
          <div>
            <label htmlFor="u-org" className={labelCls}>Organisation</label>
            <select id="u-org" name="orgId" value={org} onChange={(e) => setOrg(e.target.value)} className={inputCls}>{orgs.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
          </div>
        )}
        {role === "staff" && (
          <div>
            <label htmlFor="u-branch" className={labelCls}>Branch</label>
            <select id="u-branch" name="branchId" required className={inputCls} defaultValue="">
              <option value="" disabled>Choose…</option>
              {opts.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
        )}
      </div>
      <button className={btnPrimary} disabled={p}>Create account</button>
      {s.ok && <p role="status" className="rounded-2xl bg-lime-accent/40 p-4 text-sm font-medium text-ink">{s.ok}</p>}
      {s.error && <p role="alert" className="text-sm font-medium text-red-700">{s.error}</p>}
    </form>
  );
}

export function MemberActions({ id, active }: { id: string; active: boolean }) {
  const [s, a, p] = useActionState<FormState, FormData>(resetPasswordAction.bind(null, id), {});
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        <form action={a}><button className={btnGhost} disabled={p}>Reset password</button></form>
        <form action={setActiveAction.bind(null, id, !active)}><button className={btnGhost}>{active ? "Disable" : "Re-enable"}</button></form>
      </div>
      {s.ok && <p role="status" className="max-w-xs rounded-xl bg-lime-accent/40 p-2 text-xs font-medium text-ink">{s.ok}</p>}
      {s.error && <p role="alert" className="text-xs font-medium text-red-700">{s.error}</p>}
    </div>
  );
}
