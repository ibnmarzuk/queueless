import { cookies } from "next/headers";
import { createHash } from "node:crypto";

// Demo identity: an anonymous customer id cookie, and a staff cookie unlocked by a shared demo code.
// Replace with Supabase Auth + organisation_members roles when going live.
const STAFF_CODE = process.env.STAFF_DEMO_CODE ?? "queueless-demo";
export const staffToken = () => createHash("sha256").update(`ql-staff:${STAFF_CODE}`).digest("hex");
export const checkStaffCode = (code: string) => code.trim() === STAFF_CODE;

export async function getCustomerId() {
  return (await cookies()).get("ql_cid")?.value;
}
export async function isStaff() {
  return (await cookies()).get("ql_staff")?.value === staffToken();
}
