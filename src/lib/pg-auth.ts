/* eslint-disable @typescript-eslint/no-explicit-any */
// Real accounts (Postgres only). Passwords are scrypt-hashed; accounts are created by the super admin or an
// organisation admin, who hand over a one-time temporary password. The person must replace it on first sign-in.
import { _ensure, _pool } from "./pg-store";
import { hashPassword, tempPassword, verifyPassword } from "./passwords";
import { QueueError, type Role } from "./types";

export interface User { id: string; email: string; name: string; role: Role; orgId: string | null; branchId: string | null; mustChange: boolean; active: boolean }
export interface TeamMember extends User { orgName: string | null; branchName: string | null }

const row = (r: any): User => ({ id: r.id, email: r.email, name: r.name, role: r.role, orgId: r.org_id, branchId: r.branch_id, mustChange: r.must_change, active: r.active });
const q = async (text: string, params: unknown[] = []) => { await _ensure(); return (await _pool().query(text, params)).rows as any[]; };
const audit = (text: string) => q("insert into audit(text) values($1)", [text]);

export async function userById(id: string): Promise<User | null> {
  const r = (await q("select * from users where id=$1", [id]))[0];
  return r && r.active ? row(r) : null;
}

const MAX_FAILS = 5;
export async function login(email: string, password: string): Promise<User> {
  const r = (await q("select * from users where lower(email)=lower($1)", [email.trim()]))[0];
  // Same message for unknown email, wrong password, and disabled account, so nobody can probe which emails exist.
  const bad = new QueueError("bad_login");
  if (!r) { verifyPassword(password, "scrypt$00$00"); throw bad; }
  if (r.locked_until && new Date(r.locked_until) > new Date()) throw new QueueError("locked");
  if (!r.active || !verifyPassword(password, r.password_hash)) {
    if (r.active) await q("update users set failed=failed+1, locked_until = case when failed+1 >= $2 then now() + interval '15 minutes' else null end where id=$1", [r.id, MAX_FAILS]);
    throw bad;
  }
  await q("update users set failed=0, locked_until=null where id=$1", [r.id]);
  return row(r);
}

export async function changePassword(id: string, current: string, next: string) {
  const r = (await q("select password_hash from users where id=$1", [id]))[0];
  if (!r || !verifyPassword(current, r.password_hash)) throw new QueueError("bad_login");
  if (next.length < 10 || next === current) throw new QueueError("weak_password");
  await q("update users set password_hash=$2, must_change=false where id=$1", [id, hashPassword(next)]);
}

export interface NewUser { name: string; email: string; role: Role; orgId?: string | null; branchId?: string | null }
export async function createUser(by: User, i: NewUser): Promise<{ id: string; password: string }> {
  const email = i.email.trim().toLowerCase();
  if (!i.name.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new QueueError("invalid_input");
  if (by.role === "staff") throw new QueueError("not_authorised");
  if (by.role === "org" && (i.role !== "staff" || i.orgId !== by.orgId)) throw new QueueError("not_authorised");
  if (i.role !== "admin" && !i.orgId) throw new QueueError("invalid_input");
  if (i.role === "staff") {
    if (!i.branchId) throw new QueueError("invalid_input");
    const ok = (await q("select 1 from branches where id=$1 and org_id=$2", [i.branchId, i.orgId]))[0];
    if (!ok) throw new QueueError("invalid_input");
  }
  if ((await q("select 1 from users where lower(email)=$1", [email]))[0]) throw new QueueError("email_taken");
  const password = tempPassword();
  const id = crypto.randomUUID();
  await q("insert into users(id,email,name,role,org_id,branch_id,password_hash) values($1,$2,$3,$4,$5,$6,$7)",
    [id, email, i.name.trim(), i.role, i.role === "admin" ? null : i.orgId, i.role === "staff" ? i.branchId : null, hashPassword(password)]);
  await audit(`${by.name} created a ${i.role} account for ${email}`);
  return { id, password };
}

async function target(by: User, id: string): Promise<any> {
  const t = (await q("select * from users where id=$1", [id]))[0];
  if (!t || t.id === by.id) throw new QueueError("not_found");
  if (by.role === "org" && (t.org_id !== by.orgId || t.role !== "staff")) throw new QueueError("not_authorised");
  if (by.role === "staff") throw new QueueError("not_authorised");
  return t;
}
export async function resetPassword(by: User, id: string): Promise<string> {
  const t = await target(by, id);
  const password = tempPassword();
  await q("update users set password_hash=$2, must_change=true, failed=0, locked_until=null where id=$1", [id, hashPassword(password)]);
  await audit(`${by.name} reset the password for ${t.email}`);
  return password;
}
export async function setActive(by: User, id: string, active: boolean) {
  const t = await target(by, id);
  await q("update users set active=$2 where id=$1", [id, active]);
  await audit(`${by.name} ${active ? "re-enabled" : "disabled"} ${t.email}`);
}

export async function listTeam(by: User, orgId?: string | null): Promise<TeamMember[]> {
  const scope = by.role === "admin" ? (orgId ?? null) : by.orgId;
  const rows = await q(
    `select u.*, o.name oname, b.name bname from users u left join organisations o on o.id=u.org_id left join branches b on b.id=u.branch_id
     where ($1::text is null or u.org_id=$1) order by u.role desc, u.name`, [scope]);
  return rows.map((r) => ({ ...row(r), orgName: r.oname, branchName: r.bname }));
}

// Where may this person act?  (checked on the server for every staff and organisation action)
export async function branchOrg(branchId: string): Promise<string | null> {
  return (await q("select org_id from branches where id=$1", [branchId]))[0]?.org_id ?? null;
}
export async function branchOfService(serviceId: string): Promise<string | null> {
  return (await q("select branch_id from services where id=$1", [serviceId]))[0]?.branch_id ?? null;
}
export async function branchOfTicket(ticketId: string): Promise<string | null> {
  return (await q("select branch_id from tickets where id=$1", [ticketId]))[0]?.branch_id ?? null;
}

// Counts only, for the health page. No emails, no hashes.
export async function adminStatus() {
  const r = (await q("select count(*) filter (where role='admin' and active)::int admins, count(*) filter (where role='admin' and must_change)::int awaiting_first_sign_in from users"))[0];
  return { configured: !!(process.env.SUPER_ADMIN_EMAIL && process.env.SUPER_ADMIN_PASSWORD), admins: r.admins as number, awaiting_first_sign_in: r.awaiting_first_sign_in as number };
}
