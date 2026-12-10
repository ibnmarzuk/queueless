"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import * as store from "@/lib/store";
import { assertBranch, assertOrg, assertService, assertTicket, currentUser, getCustomerId, hasRole, liveAuth, requireRole, roleCookie, roleFromCode, SESSION_MAX_AGE, sessionCookie } from "@/lib/session";
import * as auth from "@/lib/pg-auth";
import { SLOW_DOWN, tooMany } from "@/lib/ratelimit";
import { billingMode, createCheckout, createConnectAccount, createOnboardingLink, createPortal, createServiceCheckout, fetchAccountReady, handleStripeEvent, isPaidPlan } from "@/lib/billing";
import { errorText, Industry, INDUSTRIES, OrgStatus, Plan, QueueError, TicketAction, TicketSource } from "@/lib/types";

export interface FormState { error?: string; ok?: string; values?: Record<string, string | string[]> }

// React clears uncontrolled fields after a form action; return what was typed so errors do not wipe the form.
function snapshot(f: FormData): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const k of new Set(f.keys())) {
    const all = f.getAll(k).filter((v): v is string => typeof v === "string");
    out[k] = k === "days" ? all : (all[0] ?? "");
  }
  return out;
}

const oneYear = 60 * 60 * 24 * 365;
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => (str(f, k) === "" ? undefined : Number(str(f, k)));

async function guard(min: "staff" | "org" | "admin") {
  if (!(await hasRole(min))) throw new QueueError("not_authorised");
}

// ───────── customers ─────────
export async function joinAction(serviceId: string, source: TicketSource, _p?: FormState, form?: FormData): Promise<FormState> {
  if (await tooMany("join", 12, 10 * 60_000)) return { error: SLOW_DOWN };
  const jar = await cookies();
  let cid = await getCustomerId();
  if (!cid) {
    cid = crypto.randomUUID();
    jar.set("ql_cid", cid, { httpOnly: true, sameSite: "lax", maxAge: oneYear, path: "/" });
  }
  let id: string;
  try {
    id = (await store.joinQueue(serviceId, source === "walk_in" ? "remote" : source, cid, undefined, (form && str(form, "priority")) || undefined)).id;
  } catch (e) {
    return { error: errorText(e) };
  }
  redirect(`/ticket/${id}`);
}

export async function cancelAction(ticketId: string) {
  try {
    await store.ticketAction(ticketId, "cancel", { customerId: await getCustomerId() });
  } catch { /* the ticket view shows the real state */ }
  revalidatePath(`/ticket/${ticketId}`);
}

export async function checkInAction(ticketId: string): Promise<FormState> {
  try {
    await store.checkIn(ticketId, await getCustomerId());
    revalidatePath("/staff");
    return { ok: "Thanks. The branch knows you have arrived." };
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function feedbackAction(ticketId: string, _p: FormState, form: FormData): Promise<FormState> {
  try {
    await store.submitFeedback(ticketId, await getCustomerId(), Number(form.get("rating")), String(form.get("comment") ?? ""));
    return { ok: "Thank you for your feedback." };
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function markReadAction() {
  const cid = await getCustomerId();
  if (cid) await store.markNotificationsRead(cid);
  revalidatePath("/notifications");
}

// ───────── sign in ─────────
export async function signInAction(_p: FormState, form: FormData): Promise<FormState> {
  const next = str(form, "next");
  const safe = next.startsWith("/") && !next.startsWith("//") ? next : "";
  const jar = await cookies();
  if (liveAuth()) {
    let u;
    try {
      u = await auth.login(str(form, "email"), String(form.get("password") ?? ""));
    } catch (e) {
      return { error: errorText(e), values: { email: str(form, "email"), next } };
    }
    jar.set("ql_sess", sessionCookie(u.id), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: SESSION_MAX_AGE, path: "/" });
    if (u.mustChange) redirect("/account/password");
    redirect(safe || (u.role === "admin" ? "/admin" : u.role === "org" ? "/org" : "/staff"));
  }
  const role = roleFromCode(str(form, "code"));
  if (!role) return { error: "That access code is not correct." };
  jar.set("ql_role", roleCookie(role), { httpOnly: true, sameSite: "lax", maxAge: SESSION_MAX_AGE, path: "/" });
  redirect(safe || (role === "admin" ? "/admin" : role === "org" ? "/org" : "/staff"));
}

export async function signOutAction() {
  const jar = await cookies();
  jar.delete("ql_role");
  jar.delete("ql_sess");
  redirect("/");
}

export async function changePasswordAction(_p: FormState, form: FormData): Promise<FormState> {
  const u = await currentUser();
  if (!u) redirect("/signin");
  const next = String(form.get("next") ?? "");
  if (next !== String(form.get("confirm") ?? "")) return { error: "The two new passwords do not match." };
  try {
    await auth.changePassword(u.id, String(form.get("current") ?? ""), next);
  } catch (e) {
    return { error: errorText(e) };
  }
  redirect(u.role === "admin" ? "/admin" : u.role === "org" ? "/org" : "/staff");
}

// ───────── team (accounts) ─────────
export async function createUserAction(_p: FormState, form: FormData): Promise<FormState> {
  try {
    const me = await currentUser();
    if (!me || me.role === "staff") throw new QueueError("not_authorised");
    const role = str(form, "role") as "staff" | "org" | "admin";
    if (!["staff", "org", "admin"].includes(role)) throw new QueueError("invalid_input");
    const r = await auth.createUser(me, {
      name: str(form, "name"), email: str(form, "email"), role,
      orgId: me.role === "org" ? me.orgId : str(form, "orgId") || null, branchId: str(form, "branchId") || null,
    });
    revalidatePath("/team");
    return { ok: `Account created. Temporary password: ${r.password}. Share it privately. It is shown only once, and ${str(form, "name")} must choose a new one at first sign-in.` };
  } catch (e) {
    return { error: errorText(e), values: snapshot(form) };
  }
}
export async function resetPasswordAction(userId: string, _p: FormState, _f: FormData): Promise<FormState> {
  try {
    const me = await currentUser();
    if (!me) throw new QueueError("not_authorised");
    const pw = await auth.resetPassword(me, userId);
    return { ok: `New temporary password: ${pw}. Shown only once.` };
  } catch (e) {
    return { error: errorText(e) };
  }
}
export async function setActiveAction(userId: string, active: boolean) {
  const me = await currentUser();
  if (!me) redirect("/signin");
  await auth.setActive(me, userId, active);
  revalidatePath("/team");
}

// ───────── staff ─────────
export async function callNextAction(branchId: string, counterId: string, serviceId: string): Promise<FormState> {
  try {
    await guard("staff");
    await assertBranch(branchId);
    const t = await store.callNext(branchId, counterId, serviceId);
    revalidatePath("/staff");
    return { ok: `Called ${t.number}` };
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function staffTicketAction(ticketId: string, action: TicketAction): Promise<FormState> {
  try {
    await guard("staff");
    await assertTicket(ticketId);
    await store.ticketAction(ticketId, action, { staff: true });
    revalidatePath("/staff");
    return {};
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function setTicketPriorityAction(ticketId: string, reason: string | null): Promise<FormState> {
  try {
    await guard("staff");
    await assertTicket(ticketId);
    await store.setTicketPriority(ticketId, reason);
    revalidatePath("/staff");
    return {};
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function walkInAction(serviceId: string, _p: FormState, form: FormData): Promise<FormState> {
  try {
    await guard("staff");
    await assertService(serviceId);
    const name = str(form, "name");
    const t = await store.joinQueue(serviceId, "walk_in", undefined, name, str(form, "priority") || undefined);
    revalidatePath("/staff");
    return { ok: `Registered ${name} as ${t.number}` };
  } catch (e) {
    return { error: errorText(e) };
  }
}

// ───────── organisations ─────────
export async function registerBusinessAction(_p: FormState, form: FormData): Promise<FormState> {
  if (await tooMany("register", 3, 60 * 60_000)) return { error: SLOW_DOWN, values: snapshot(form) };
  const name = str(form, "name");
  const industry = str(form, "industry") as Industry;
  const city = str(form, "city");
  const state = str(form, "state");
  const street = str(form, "street");
  if (!name || !city || !state || !street) return { error: "Please fill in every field.", values: snapshot(form) };
  if (!INDUSTRIES.some((i) => i.value === industry)) return { error: "Choose an industry.", values: snapshot(form) };
  await store.registerOrganisation({ name, industry, city, state, street });
  return { ok: "Thanks. Your organisation is pending review. We will contact you before it appears in the directory." };
}

function branchInput(f: FormData): store.BranchInput {
  return {
    name: str(f, "name"), state: str(f, "state"), city: str(f, "city"), lga: str(f, "lga") || undefined,
    neighbourhood: str(f, "neighbourhood") || undefined, street: str(f, "street"), postcode: str(f, "postcode") || undefined,
    lat: num(f, "lat"), lng: num(f, "lng"), open: str(f, "open"), close: str(f, "close"),
    days: f.getAll("days").map(Number).filter((d) => d >= 1 && d <= 7),
  };
}

export async function saveBranchAction(orgId: string, branchId: string | null, _p: FormState, form: FormData): Promise<FormState> {
  try {
    await guard("org");
    await assertOrg(orgId);
    if (branchId) await assertBranch(branchId);
    const i = branchInput(form);
    if (Number.isNaN(i.lat) || Number.isNaN(i.lng)) throw new QueueError("invalid_input");
    if (branchId) {
      await store.updateBranch(branchId, i);
      revalidatePath(`/org/branches/${branchId}`);
      revalidatePath("/org");
      return { ok: "Branch saved." };
    }
    const id = await store.addBranch(orgId, i);
    revalidatePath("/org");
    redirect(`/org/branches/${id}`);
  } catch (e) {
    if (e instanceof Error && e.message === "NEXT_REDIRECT") throw e;
    if ((e as { digest?: string }).digest?.startsWith("NEXT_REDIRECT")) throw e;
    return { error: errorText(e), values: snapshot(form) };
  }
}

export async function addServiceAction(branchId: string, _p: FormState, form: FormData): Promise<FormState> {
  try {
    await guard("org");
    await assertBranch(branchId);
    await store.addService(branchId, str(form, "name"), str(form, "prefix"), Number(form.get("avg")));
    revalidatePath(`/org/branches/${branchId}`);
    return { ok: "Service added." };
  } catch (e) {
    return { error: errorText(e), values: snapshot(form) };
  }
}

export async function setQueueLimitAction(branchId: string, serviceId: string, form: FormData) {
  await requireRole("org", `/org/branches/${branchId}`);
  await assertBranch(branchId);
  await assertService(serviceId);
  const raw = str(form, "limit");
  try { await store.setQueueLimit(serviceId, raw === "" ? null : Number(raw)); } catch { /* invalid input: leave the limit unchanged */ }
  revalidatePath(`/org/branches/${branchId}`);
}

export async function submitSupportAction(_p: FormState, form: FormData): Promise<FormState> {
  if (await tooMany("support", 3, 30 * 60_000)) return { error: SLOW_DOWN, values: snapshot(form) };
  try {
    await store.submitSupport({ message: str(form, "message"), contact: str(form, "contact"), ticketRef: str(form, "ticket") });
  } catch (e) {
    return { error: errorText(e), values: snapshot(form) };
  }
  return { ok: "Thank you. We have your message and will follow up if you left a way to reach you." };
}

export async function setSupportResolvedAction(supportId: string, resolved: boolean) {
  await requireRole("admin", "/admin");
  await store.setSupportResolved(supportId, resolved);
  revalidatePath("/admin");
}

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  return `${h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https")}://${host}`;
}
const billingBack = (orgId: string, err?: string) => `/org/billing?org=${encodeURIComponent(orgId)}${err ? `&error=${err}` : ""}`;

export async function startCheckoutAction(orgId: string, plan: string) {
  await requireRole("org", "/org/billing");
  await assertOrg(orgId);
  if (!isPaidPlan(plan) || billingMode() === "off") redirect(billingBack(orgId, "unavailable"));
  let url: string;
  try {
    url = billingMode() === "stripe" ? await createCheckout(orgId, plan, await origin()) : `/org/billing/simulate?org=${encodeURIComponent(orgId)}&plan=${plan}`;
  } catch {
    redirect(billingBack(orgId, "checkout"));
  }
  redirect(url);
}

export async function openPortalAction(orgId: string) {
  await requireRole("org", "/org/billing");
  await assertOrg(orgId);
  const b = await store.getBilling(orgId);
  if (billingMode() !== "stripe" || !b.has_customer) redirect(billingBack(orgId, "unavailable"));
  let url: string;
  try {
    // The Stripe customer id never leaves the server.
    const o = await store.getBillingCustomer(orgId);
    url = await createPortal(o!, await origin());
  } catch {
    redirect(billingBack(orgId, "portal"));
  }
  redirect(url);
}

/** Simulated mode only: completes the fake checkout by feeding the same event the real webhook would get. */
export async function simulatePaymentAction(orgId: string, plan: string) {
  await requireRole("org", "/org/billing");
  await assertOrg(orgId);
  if (billingMode() !== "simulated" || !isPaidPlan(plan)) redirect(billingBack(orgId, "unavailable"));
  await handleStripeEvent({
    id: `evt_sim_${crypto.randomUUID()}`, type: "checkout.session.completed",
    data: { object: { mode: "subscription", client_reference_id: orgId, customer: `cus_sim_${orgId}`, subscription: `sub_sim_${orgId}`, metadata: { org_id: orgId, plan } } },
  });
  await handleStripeEvent({
    id: `evt_sim_${crypto.randomUUID()}`, type: "invoice.paid",
    data: { object: { customer: `cus_sim_${orgId}`, subscription: `sub_sim_${orgId}`, lines: { data: [{ period: { end: Math.floor(Date.now() / 1000) + 30 * 86400 } }] } } },
  });
  revalidatePath("/org/billing");
  redirect(`/org/billing?org=${encodeURIComponent(orgId)}&paid=1`);
}

// ───────── Stripe Connect: organisations get paid ─────────
export async function startPayoutSetupAction(orgId: string) {
  await requireRole("org", "/org/billing");
  await assertOrg(orgId);
  const mode = billingMode();
  if (mode === "off") redirect(billingBack(orgId, "unavailable"));
  let url: string;
  try {
    if (mode === "simulated") {
      await store.setConnect(orgId, { accountId: `acct_sim_${orgId}`, ready: false });
      await handleStripeEvent({ id: `evt_sim_${crypto.randomUUID()}`, type: "account.updated", data: { object: { id: `acct_sim_${orgId}`, charges_enabled: true, details_submitted: true, metadata: { org_id: orgId } } } });
      url = `/org/billing?org=${encodeURIComponent(orgId)}&connect=return`;
    } else {
      let acct = await store.getConnectAccount(orgId);
      if (!acct) { acct = await createConnectAccount(orgId); await store.setConnect(orgId, { accountId: acct }); }
      url = await createOnboardingLink(acct, orgId, await origin());
    }
  } catch {
    redirect(billingBack(orgId, "connect"));
  }
  redirect(url);
}

export async function setServiceFeeAction(branchId: string, serviceId: string, form: FormData) {
  await requireRole("org", `/org/branches/${branchId}`);
  await assertBranch(branchId);
  await assertService(serviceId);
  const raw = str(form, "fee");
  const info = await store.serviceFeeInfo(serviceId);
  if (!info) return;
  if (raw !== "" && !(await store.getConnect(info.orgId)).ready) redirect(billingBack(info.orgId, "connect_first"));
  try { await store.setServiceFee(serviceId, raw === "" ? null : Math.round(Number(raw) * 100)); } catch { /* invalid amount: leave unchanged */ }
  revalidatePath(`/org/branches/${branchId}`);
}

/** Customer-facing: pay a service's fee online, then (via the webhook) get the ticket. */
export async function payAndJoinAction(serviceId: string, source: TicketSource, _p?: FormState, form?: FormData): Promise<FormState> {
  if (await tooMany("pay", 8, 10 * 60_000)) return { error: SLOW_DOWN };
  const info = await store.serviceFeeInfo(serviceId);
  const mode = billingMode();
  if (!info?.fee || mode === "off" || !(await store.getConnect(info.orgId)).ready) return { error: errorText(new QueueError("fee_not_available")) };
  const priority = (form && str(form, "priority")) || undefined;
  const jar = await cookies();
  let cid = await getCustomerId();
  if (!cid) { cid = crypto.randomUUID(); jar.set("ql_cid", cid, { httpOnly: true, sameSite: "lax", maxAge: oneYear, path: "/" }); }
  void source;
  let url: string;
  try {
    url = mode === "stripe"
      ? await createServiceCheckout({ orgId: info.orgId, accountId: (await store.getConnectAccount(info.orgId))!, serviceId, serviceName: info.serviceName, orgName: info.orgName, fee: info.fee, cid, priority }, await origin())
      : `/pay/simulate?service=${encodeURIComponent(serviceId)}${priority ? `&priority=${encodeURIComponent(priority)}` : ""}`;
  } catch {
    return { error: errorText(new QueueError("payment_failed")) };
  }
  redirect(url);
}

/** Simulated mode only: completes the fake customer payment through the same code as the real webhook. */
export async function simulateServicePaymentAction(serviceId: string, priority: string) {
  if (billingMode() !== "simulated") redirect("/search");
  const cid = await getCustomerId();
  const info = await store.serviceFeeInfo(serviceId);
  if (!cid || !info?.fee) redirect("/search");
  const id = `cs_sim_${crypto.randomUUID()}`;
  await handleStripeEvent({
    id: `evt_sim_${crypto.randomUUID()}`, type: "checkout.session.completed",
    data: { object: { id, mode: "payment", payment_status: "paid", amount_total: info.fee, payment_intent: `pi_sim_${id}`, metadata: { kind: "service_fee", org_id: info.orgId, service_id: serviceId, cid, ...(priority ? { priority } : {}) } } },
  });
  redirect(`/pay/complete?session_id=${id}`);
}

/** Called by the billing page after Stripe sends the organisation back: refresh payout status straight from Stripe. */
export async function refreshPayoutStatus(orgId: string) {
  if (billingMode() !== "stripe") return;
  const acct = await store.getConnectAccount(orgId);
  if (acct) { try { await store.setConnect(orgId, { ready: await fetchAccountReady(acct) }); } catch { /* shown as not ready */ } }
}

export async function setPriorityLaneAction(branchId: string, serviceId: string, on: boolean) {
  await requireRole("org", `/org/branches/${branchId}`);
  await assertBranch(branchId);
  await assertService(serviceId);
  await store.setPriorityLane(serviceId, on);
  revalidatePath(`/org/branches/${branchId}`);
}

export async function toggleServiceAction(branchId: string, serviceId: string, active: boolean) {
  await requireRole("org", `/org/branches/${branchId}`);
  await assertBranch(branchId);
  await store.setServiceActive(serviceId, active);
  revalidatePath(`/org/branches/${branchId}`);
}

export async function addCounterAction(branchId: string, _p: FormState, form: FormData): Promise<FormState> {
  try {
    await guard("org");
    await assertBranch(branchId);
    await store.addCounter(branchId, str(form, "name"));
    revalidatePath(`/org/branches/${branchId}`);
    return { ok: "Counter added." };
  } catch (e) {
    return { error: errorText(e) };
  }
}

// ───────── platform admin ─────────
export async function setOrgStatusAction(orgId: string, status: OrgStatus) {
  await requireRole("admin", "/admin");
  await store.setOrgStatus(orgId, status);
  revalidatePath("/admin");
}
export async function setOrgPlanAction(orgId: string, plan: Plan) {
  await requireRole("admin", "/admin");
  await store.setOrgPlan(orgId, plan);
  revalidatePath("/admin");
}
