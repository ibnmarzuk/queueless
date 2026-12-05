"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { callNext, joinQueue, registerOrganisation, ticketAction } from "@/lib/demo-store";
import { checkStaffCode, getCustomerId, isStaff, staffToken } from "@/lib/session";
import { errorText, Industry, INDUSTRIES, TicketAction, TicketSource } from "@/lib/types";

export interface FormState { error?: string; ok?: string }

const oneYear = 60 * 60 * 24 * 365;

export async function joinAction(serviceId: string, source: TicketSource): Promise<FormState> {
  const jar = await cookies();
  let cid = await getCustomerId();
  if (!cid) {
    cid = crypto.randomUUID();
    jar.set("ql_cid", cid, { httpOnly: true, sameSite: "lax", maxAge: oneYear, path: "/" });
  }
  let id: string;
  try {
    id = joinQueue(serviceId, source === "walk_in" ? "remote" : source, cid).id;
  } catch (e) {
    return { error: errorText(e) };
  }
  redirect(`/ticket/${id}`);
}

export async function cancelAction(ticketId: string) {
  try {
    ticketAction(ticketId, "cancel", { customerId: await getCustomerId() });
  } catch { /* ticket view shows the real state */ }
  revalidatePath(`/ticket/${ticketId}`);
}

export async function staffLoginAction(_p: FormState, form: FormData): Promise<FormState> {
  if (!checkStaffCode(String(form.get("code") ?? ""))) return { error: "That code is not correct." };
  (await cookies()).set("ql_staff", staffToken(), { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 12, path: "/" });
  redirect("/staff");
}

export async function staffLogoutAction() {
  (await cookies()).delete("ql_staff");
  redirect("/staff");
}

async function guard() {
  if (!(await isStaff())) throw new Error("not_authorised");
}

export async function callNextAction(branchId: string, counterId: string, serviceId: string): Promise<FormState> {
  try {
    await guard();
    const t = callNext(branchId, counterId, serviceId);
    revalidatePath("/staff");
    return { ok: `Called ${t.number}` };
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function staffTicketAction(ticketId: string, action: TicketAction): Promise<FormState> {
  try {
    await guard();
    ticketAction(ticketId, action, { staff: true });
    revalidatePath("/staff");
    return {};
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function walkInAction(serviceId: string, _p: FormState, form: FormData): Promise<FormState> {
  try {
    await guard();
    const name = String(form.get("name") ?? "");
    const t = joinQueue(serviceId, "walk_in", undefined, name);
    revalidatePath("/staff");
    return { ok: `Registered ${name.trim()} as ${t.number}` };
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function registerBusinessAction(_p: FormState, form: FormData): Promise<FormState> {
  const name = String(form.get("name") ?? "").trim();
  const industry = String(form.get("industry") ?? "") as Industry;
  const city = String(form.get("city") ?? "").trim();
  const state = String(form.get("state") ?? "").trim();
  const street = String(form.get("street") ?? "").trim();
  if (!name || !city || !state || !street) return { error: "Please fill in every field." };
  if (!INDUSTRIES.some((i) => i.value === industry)) return { error: "Choose an industry." };
  registerOrganisation({ name, industry, city, state, street });
  return { ok: "Thanks. Your organisation is pending review. We will contact you before it appears in the directory." };
}
