import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash } from "node:crypto";
import type { Role } from "./types";

// Demo identity. Customers get an anonymous id cookie. Staff, organisation admins and the platform
// admin unlock their consoles with a shared demo code per role (set via env). Replace with
// Supabase Auth + organisation_members roles when going live.
const CODES: Record<Role, string> = {
  staff: process.env.STAFF_DEMO_CODE ?? "queueless-demo",
  org: process.env.ORG_DEMO_CODE ?? "queueless-org",
  admin: process.env.ADMIN_DEMO_CODE ?? "queueless-admin",
};
const sig = (role: Role) => createHash("sha256").update(`ql:${role}:${CODES[role]}`).digest("hex");

export const roleFromCode = (code: string): Role | null =>
  (Object.keys(CODES) as Role[]).find((r) => CODES[r] === code.trim()) ?? null;
export const roleCookie = (role: Role) => `${role}.${sig(role)}`;

export async function getCustomerId() {
  return (await cookies()).get("ql_cid")?.value;
}

export async function getRole(): Promise<Role | null> {
  const v = (await cookies()).get("ql_role")?.value;
  if (!v) return null;
  const [role, s] = v.split(".") as [Role, string];
  return role in CODES && s === sig(role) ? role : null;
}

const RANK: Record<Role, number> = { staff: 1, org: 2, admin: 3 };
export async function hasRole(min: Role) {
  const r = await getRole();
  return !!r && RANK[r] >= RANK[min];
}
export async function requireRole(min: Role, next: string) {
  if (!(await hasRole(min))) redirect(`/signin?next=${encodeURIComponent(next)}`);
}
export const isStaff = () => hasRole("staff");
