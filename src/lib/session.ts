import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type { Role } from "./types";
import type { User } from "./pg-auth";

// Two modes.
//  • Live (DATABASE_URL set): real accounts. A signed session cookie carries the user id; the user is
//    loaded from the database on every request, so disabling an account takes effect immediately.
//  • Demo (no database): one shared access code per role, for local development and tests only.
export const liveAuth = () => !!process.env.DATABASE_URL;

const DEMO: Record<Role, string> = {
  staff: process.env.STAFF_DEMO_CODE ?? "queueless-demo",
  org: process.env.ORG_DEMO_CODE ?? "queueless-org",
  admin: process.env.ADMIN_DEMO_CODE ?? "queueless-admin",
};
const demoSig = (role: Role) => createHash("sha256").update(`ql:${role}:${DEMO[role]}`).digest("hex");
export const roleFromCode = (code: string): Role | null => (Object.keys(DEMO) as Role[]).find((r) => DEMO[r] === code.trim()) ?? null;
export const roleCookie = (role: Role) => `${role}.${demoSig(role)}`;

const SESSION_HOURS = 12;
const secret = () => process.env.AUTH_SECRET ?? createHash("sha256").update(`ql-auth:${process.env.DATABASE_URL}`).digest("hex");
const mac = (body: string) => createHmac("sha256", secret()).update(body).digest("hex");
export function sessionCookie(userId: string) {
  const body = `${userId}.${Date.now() + SESSION_HOURS * 3600_000}`;
  return `${body}.${mac(body)}`;
}
export const SESSION_MAX_AGE = SESSION_HOURS * 3600;

export async function getCustomerId() {
  return (await cookies()).get("ql_cid")?.value;
}

export async function currentUser(): Promise<User | null> {
  if (!liveAuth()) return null;
  const v = (await cookies()).get("ql_sess")?.value;
  const [id, exp, sig] = (v ?? "").split(".");
  if (!id || !exp || !sig || Number(exp) < Date.now()) return null;
  const want = Buffer.from(mac(`${id}.${exp}`)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return (await import("./pg-auth")).userById(id);
}

export async function getRole(): Promise<Role | null> {
  if (liveAuth()) return (await currentUser())?.role ?? null;
  const v = (await cookies()).get("ql_role")?.value;
  if (!v) return null;
  const [role, s] = v.split(".") as [Role, string];
  return role in DEMO && s === demoSig(role) ? role : null;
}

const RANK: Record<Role, number> = { staff: 1, org: 2, admin: 3 };
export async function hasRole(min: Role) {
  const r = await getRole();
  return !!r && RANK[r] >= RANK[min];
}
export async function requireRole(min: Role, next: string) {
  if (liveAuth()) {
    const u = await currentUser();
    if (!u || RANK[u.role] < RANK[min]) redirect(`/signin?next=${encodeURIComponent(next)}`);
    if (u.mustChange) redirect("/account/password");
    return;
  }
  if (!(await hasRole(min))) redirect(`/signin?next=${encodeURIComponent(next)}`);
}
export const isStaff = () => hasRole("staff");

// ── scope: an organisation admin only touches their own organisation, staff only their own branch ──
const deny = () => { throw new Error("not_authorised"); };
export async function assertOrg(orgId: string) {
  if (!liveAuth()) return;
  const u = await currentUser();
  if (!u || (u.role !== "admin" && u.orgId !== orgId)) deny();
}
export async function assertBranch(branchId: string) {
  if (!liveAuth()) return;
  const u = await currentUser();
  if (!u) deny();
  if (u!.role === "admin") return;
  const a = await import("./pg-auth");
  if (u!.role === "staff" ? u!.branchId !== branchId : (await a.branchOrg(branchId)) !== u!.orgId) deny();
}
export async function assertService(serviceId: string) {
  if (!liveAuth()) return;
  const b = await (await import("./pg-auth")).branchOfService(serviceId);
  if (!b) deny();
  await assertBranch(b!);
}
export async function assertTicket(ticketId: string) {
  if (!liveAuth()) return;
  const b = await (await import("./pg-auth")).branchOfTicket(ticketId);
  if (!b) deny();
  await assertBranch(b!);
}
