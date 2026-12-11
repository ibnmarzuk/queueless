// In-memory demo backend. Mirrors the SQL functions in supabase/migrations/0001_core.sql
// so the whole product can be run and tested without a Supabase project.
import { MATCH_RANK, postcodeMatch } from "./postcode";
import {
  Analytics, BillingInfo, BillingPatch, BillingStatus, BranchAdmin, BranchDetail, BranchResult, Industry, Notification, OrgStatus, OrgSummary, Plan,
  PRIORITY_CAP, PRIORITY_REASONS, ConnectInfo, QueueError, StaffBoard, SupportInput, SupportRequest, StaffTicket, TicketAction, TicketSource, TicketStatus, TicketView,
} from "./types";

interface Org { id: string; name: string; industry: Industry; status: OrgStatus; plan: Plan; createdAt: number; stripeAccount?: string; connectReady?: boolean; billing?: { status: BillingStatus; customerId?: string; subscriptionId?: string; renewsAt?: string } }
interface Branch {
  id: string; orgId: string; name: string; state: string; city: string; lga?: string;
  neighbourhood?: string; street: string; postcode?: string; lat?: number; lng?: number;
  open: string; close: string; days: number[];
}
export interface Service { id: string; branchId: string; name: string; prefix: string; avg: number; hidden?: boolean; maxWaiting?: number; priorityLane?: boolean; fee?: number }
interface Counter { id: string; branchId: string; name: string }
export interface Ticket {
  id: string; serviceId: string; branchId: string; customerId?: string; walkInName?: string;
  date: string; seq: number; number: string; status: TicketStatus; source: TicketSource;
  counterId?: string; createdAt: number; calledAt?: number; servingAt?: number; finishedAt?: number;
  checkedInAt?: number; rating?: number; comment?: string; sample?: boolean; priority?: string; paidAmount?: number; payRef?: string;
}
// Queue order: priority tickets first, then by arrival.
const qOrder = (a: Ticket, b: Ticket) => (b.priority ? 1 : 0) - (a.priority ? 1 : 0) || a.seq - b.seq;
interface Notif { id: string; customerId: string; ticketId: string; kind: Notification["kind"]; text: string; at: number; read: boolean }
export interface State {
  orgs: Org[]; branches: Branch[]; services: Service[]; counters: Counter[]; tickets: Ticket[];
  seqs: Map<string, number>; events: { ticketId: string; event: string; at: number }[];
  billingEvents?: Set<string>; notifs: Notif[]; audit: { at: number; text: string }[]; support: { id: string; message: string; contact: string | null; ticketRef: string | null; at: number; resolved: boolean }[];
}

const ACTIVE: TicketStatus[] = ["waiting", "notified", "called", "serving"];
const QUEUED: TicketStatus[] = ["waiting", "notified"];
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
const id = () => crypto.randomUUID();

export function buildSeed(): State {
  const s: State = { orgs: [], branches: [], services: [], counters: [], tickets: [], seqs: new Map(), events: [], notifs: [], audit: [], support: [] };
  const org = (key: string, name: string, industry: Industry) => {
    s.orgs.push({ id: key, name, industry, status: "approved", plan: "pilot", createdAt: Date.now() - 20 * 86400000 });
  };
  const branch = (key: string, orgId: string, name: string, lga: string, hood: string, street: string,
                  lat: number, lng: number, postcode: string) => {
    s.branches.push({ id: key, orgId, name, state: "Kwara", city: "Ilorin", lga, neighbourhood: hood, street,
      postcode, lat, lng, open: "00:00", close: "23:59", days: [1, 2, 3, 4, 5, 6, 7] }); // demo branches are always open so the demo works at any hour
  };
  const svc = (key: string, branchId: string, name: string, prefix: string, avg: number) =>
    s.services.push({ id: key, branchId, name, prefix, avg });
  const ctr = (key: string, branchId: string, name: string) => s.counters.push({ id: key, branchId, name });

  org("org-adeyemi", "Adeyemi Family Clinic", "healthcare");
  org("org-unilorin", "University of Ilorin Teaching Hospital", "healthcare");
  org("org-fcb", "First Community Bank", "banking");
  org("org-swift", "Swift Mobile", "telecom");
  org("org-nimc", "NIN Enrolment Centre", "government");
  org("org-poly", "Kwara Polytechnic", "education");

  branch("br-adeyemi", "org-adeyemi", "Tanke Branch", "Ilorin South", "Tanke", "12 Tanke Road", 8.4799, 4.6186, "240001");
  branch("br-uith", "org-unilorin", "Main Hospital", "Ilorin West", "Oke-Ose", "Oke-Ose, Ilorin", 8.4722, 4.5617, "240102");
  branch("br-fcb", "org-fcb", "Ahmadu Bello Way", "Ilorin West", "GRA", "45 Ahmadu Bello Way", 8.4966, 4.5421, "240101");
  branch("br-swift", "org-swift", "Challenge Service Centre", "Ilorin South", "Challenge", "Challenge Roundabout", 8.4513, 4.5876, "240003");
  branch("br-nimc", "org-nimc", "Ilorin East Centre", "Ilorin East", "Sango", "Sango Road", 8.5122, 4.6075, "240211");
  branch("br-poly", "org-poly", "Registry", "Asa", "Offa Garage", "Kwara Poly Campus", 8.4208, 4.6542, "240002");

  svc("sv-gen", "br-adeyemi", "General consultation", "A", 12);
  svc("sv-lab", "br-adeyemi", "Laboratory", "L", 8);
  svc("sv-uith", "br-uith", "Out-patient registration", "R", 6);
  svc("sv-pharm", "br-uith", "Pharmacy collection", "P", 4);
  svc("sv-acct", "br-fcb", "Account opening", "A", 15);
  svc("sv-care", "br-fcb", "Customer care", "C", 8);
  svc("sv-sim", "br-swift", "SIM replacement", "S", 7);
  svc("sv-nin", "br-nimc", "NIN enrolment", "N", 10);
  svc("sv-clear", "br-poly", "Bursary clearance", "B", 6);

  ["br-adeyemi", "br-uith", "br-fcb", "br-swift", "br-nimc", "br-poly"].forEach((b) => {
    ctr(`ct-${b}-1`, b, "Counter 1");
    ctr(`ct-${b}-2`, b, "Counter 2");
  });
  seedHistory(s);
  s.audit.push({ at: Date.now(), text: "Demo data loaded" });
  return s;
}

// Deterministic sample history for the last 7 days so analytics are not empty in the demo.
// Marked sample: true and labelled as demo data in the UI.
function seedHistory(s: State) {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const now = Date.now();
  for (let d = 1; d <= 7; d++) {
    for (const sv of s.services) {
      const n = 6 + Math.floor(rnd() * 18);
      const day = new Date(now - d * 86400000);
      const date = day.toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
      for (let i = 1; i <= n; i++) {
        const hour = 8 + Math.floor(rnd() * 9);
        const created = new Date(`${date}T${String(hour).padStart(2, "0")}:${String(Math.floor(rnd() * 60)).padStart(2, "0")}:00+01:00`).getTime();
        const r = rnd();
        const status: TicketStatus = r < 0.84 ? "served" : r < 0.92 ? "no_show" : "cancelled";
        const wait = (4 + Math.floor(rnd() * 22)) * 60000;
        const dur = Math.max(2, sv.avg + Math.floor(rnd() * 7) - 3) * 60000;
        const t: Ticket = {
          id: id(), serviceId: sv.id, branchId: sv.branchId, customerId: `sample-${d}-${i}`, date, seq: i,
          number: `${sv.prefix}-${String(i).padStart(3, "0")}`, status, source: rnd() < 0.2 ? "walk_in" : rnd() < 0.5 ? "qr" : "remote",
          createdAt: created, sample: true,
        };
        if (status !== "cancelled") t.calledAt = created + wait;
        if (status === "served") {
          t.servingAt = created + wait + 30000;
          t.finishedAt = t.servingAt + dur;
          if (rnd() < 0.6) t.rating = 3 + Math.floor(rnd() * 3);
        } else t.finishedAt = created + wait;
        s.tickets.push(t);
      }
    }
  }
}

const g = globalThis as unknown as { __queueless?: State };
const S = (): State => (g.__queueless ??= buildSeed());

const haversine = (a: number, b: number, c: number, d: number) => {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

const lagos = () => {
  const p = new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Lagos" }));
  return { hm: `${String(p.getHours()).padStart(2, "0")}:${String(p.getMinutes()).padStart(2, "0")}`, dow: p.getDay() || 7 };
};

function branchStats(s: State, b: Branch) {
  const sv = s.services.filter((x) => x.branchId === b.id);
  const waiting = s.tickets.filter((t) => t.branchId === b.id && t.date === today() && QUEUED.includes(t.status)).length;
  const avg = sv.length ? sv.reduce((a, x) => a + x.avg, 0) / sv.length : 10;
  const counters = Math.max(s.counters.filter((c) => c.branchId === b.id).length, 1);
  const { hm, dow } = lagos();
  return { waiting, est: Math.ceil((waiting * avg) / counters), open: hm >= b.open && hm <= b.close && b.days.includes(dow) };
}

export interface SearchInput {
  lat?: number; lng?: number; radiusKm?: number; state?: string; city?: string; lga?: string;
  postcode?: string; q?: string; industry?: string;
}

export const byRelevance = (a: BranchResult, b: BranchResult) =>
  (b.postcode_match ? MATCH_RANK[b.postcode_match] : 0) - (a.postcode_match ? MATCH_RANK[a.postcode_match] : 0) ||
  (a.distance_km ?? 1e9) - (b.distance_km ?? 1e9) || a.est_wait_minutes - b.est_wait_minutes || a.branch_name.localeCompare(b.branch_name);

export function searchBranches(i: SearchInput): BranchResult[] {
  const s = S();
  const eq = (a?: string, b?: string) => !b || (a ?? "").toLowerCase() === b.toLowerCase();
  const q = i.q?.toLowerCase();
  const out: BranchResult[] = [];
  for (const b of s.branches) {
    const o = s.orgs.find((x) => x.id === b.orgId)!;
    if (o.status !== "approved") continue;
    if (!eq(b.state, i.state) || !eq(b.city, i.city) || !eq(b.lga, i.lga)) continue;
    const pm = i.postcode ? postcodeMatch(i.postcode, b.postcode ?? null) : null;
    if (i.postcode && !pm) continue;
    if (i.industry && o.industry !== i.industry) continue;
    if (q && ![b.name, o.name, b.neighbourhood, b.street].some((x) => x?.toLowerCase().includes(q))) continue;
    let d: number | null = null;
    if (i.lat != null && i.lng != null && b.lat != null && b.lng != null) {
      d = Math.round(haversine(i.lat, i.lng, b.lat, b.lng) * 10) / 10;
      if (d > (i.radiusKm ?? 25)) continue;
    }
    const st = branchStats(s, b);
    out.push({
      branch_id: b.id, branch_name: b.name, organisation_name: o.name, industry: o.industry,
      street_address: b.street, city: b.city, state: b.state, lga: b.lga ?? null, postcode: b.postcode ?? null, postcode_match: pm,
      distance_km: d, waiting: st.waiting, est_wait_minutes: st.est, is_open: st.open,
    });
  }
  return out.sort(byRelevance);
}

export function getBranch(branchId: string): BranchDetail | null {
  const s = S();
  const b = s.branches.find((x) => x.id === branchId);
  if (!b) return null;
  const base = searchBranches({ q: undefined }).find((r) => r.branch_id === branchId);
  if (!base) return null;
  const counters = Math.max(s.counters.filter((c) => c.branchId === b.id).length, 1);
  return {
    ...base,
    lat: b.lat ?? null, lng: b.lng ?? null,
    hours: b.open === "00:00" && b.close === "23:59" && b.days.length === 7 ? "24 hours, every day" : `${b.open}–${b.close}`,
    services: s.services.filter((x) => x.branchId === b.id && !x.hidden).map((x) => {
      const waiting = s.tickets.filter((t) => t.serviceId === x.id && t.date === today() && QUEUED.includes(t.status)).length;
      return { id: x.id, name: x.name, prefix: x.prefix, waiting, est_wait_minutes: Math.ceil((waiting * x.avg) / counters), priority_lane: !!x.priorityLane, fee: x.fee ?? null };
    }),
  };
}

export function getService(serviceId: string) {
  const s = S();
  const sv = s.services.find((x) => x.id === serviceId);
  if (!sv) return null;
  return { service: sv, branch: getBranch(sv.branchId) };
}

function log(s: State, ticketId: string, event: string) {
  s.events.push({ ticketId, event, at: Date.now() });
}

function notify(s: State, t: Ticket, kind: Notification["kind"], text: string) {
  if (t.customerId && !t.sample) s.notifs.push({ id: id(), customerId: t.customerId, ticketId: t.id, kind, text, at: Date.now(), read: false });
}

// The first two people in each queue are told they are nearly up (status "notified").
function promote(s: State) {
  const keys = new Set(s.tickets.filter((t) => t.date === today() && QUEUED.includes(t.status)).map((t) => t.serviceId));
  for (const serviceId of keys) {
    const line = s.tickets
      .filter((t) => t.serviceId === serviceId && t.date === today() && QUEUED.includes(t.status))
      .sort(qOrder);
    line.forEach((t, i) => {
      if (i < 2 && t.status === "waiting") {
        t.status = "notified";
        notify(s, t, "next", `${t.number} — you are ${i === 0 ? "next" : "almost up"}. Please head to the branch now.`);
      } else if (i >= 2 && t.status === "notified") t.status = "waiting";
    });
  }
}

export function joinQueue(serviceId: string, source: TicketSource, customerId?: string, walkInName?: string, priority?: string, pay?: { amount: number; ref: string }): Ticket {
  const s = S();
  if (pay) { const done = s.tickets.find((t) => t.payRef === pay.ref); if (done) return done; }
  const sv = s.services.find((x) => x.id === serviceId);
  if (!sv) throw new QueueError("service_unavailable");
  const b = s.branches.find((x) => x.id === sv.branchId)!;
  if (s.orgs.find((o) => o.id === b.orgId)?.status !== "approved") throw new QueueError("organisation_unavailable");
  if (source === "walk_in") {
    if (!walkInName?.trim()) throw new QueueError("walk_in_name_required");
  } else {
    if (!customerId) throw new QueueError("sign_in_required");
    if (s.tickets.some((t) => t.customerId === customerId && t.serviceId === serviceId && ACTIVE.includes(t.status)))
      throw new QueueError("already_in_queue");
    if (sv.maxWaiting != null && s.tickets.filter((t) => t.serviceId === serviceId && t.date === today() && QUEUED.includes(t.status)).length >= sv.maxWaiting)
      throw new QueueError("queue_full");
  }
  if (priority && (!sv.priorityLane || !PRIORITY_REASONS.some((r) => r.value === priority))) throw new QueueError("priority_not_available");
  if (priority && source !== "walk_in" && s.tickets.filter((t) => t.serviceId === serviceId && t.date === today() && t.priority && QUEUED.includes(t.status)).length >= PRIORITY_CAP) throw new QueueError("priority_full");
  const key = `${serviceId}|${today()}`;
  const seq = (s.seqs.get(key) ?? 0) + 1;
  s.seqs.set(key, seq);
  const t: Ticket = {
    id: id(), serviceId, branchId: b.id, customerId: source === "walk_in" ? undefined : customerId,
    walkInName: walkInName?.trim() || undefined, date: today(), seq, number: `${sv.prefix}-${String(seq).padStart(3, "0")}`,
    status: "waiting", source, createdAt: Date.now(), priority: priority || undefined, paidAmount: pay?.amount, payRef: pay?.ref,
  };
  s.tickets.push(t);
  log(s, t.id, `joined:${source}`);
  notify(s, t, "joined", `You are in the queue as ${t.number} for ${sv.name} at ${b.name}.`);
  promote(s);
  return t;
}

export function ticketView(ticketId: string, viewer?: { customerId?: string; staff?: boolean }): TicketView | null {
  const s = S();
  const t = s.tickets.find((x) => x.id === ticketId);
  if (!t) return null;
  if (!viewer?.staff && t.customerId !== viewer?.customerId) return null;
  const sv = s.services.find((x) => x.id === t.serviceId)!;
  const b = s.branches.find((x) => x.id === t.branchId)!;
  const o = s.orgs.find((x) => x.id === b.orgId)!;
  const queued = QUEUED.includes(t.status);
  const ahead = queued
    ? s.tickets.filter((x) => x.serviceId === t.serviceId && x.date === t.date && QUEUED.includes(x.status) && x.id !== t.id && qOrder(x, t) < 0).length
    : null;
  const counters = Math.max(s.counters.filter((c) => c.branchId === b.id).length, 1);
  return {
    ticket_id: t.id, ticket_number: t.number, status: t.status,
    queue_position: ahead == null ? null : ahead + 1, ahead,
    est_wait_minutes: ahead == null ? null : Math.ceil((ahead * sv.avg) / counters),
    service_name: sv.name, branch_name: b.name, organisation_name: o.name,
    counter_name: s.counters.find((c) => c.id === t.counterId)?.name ?? null,
    created_at: new Date(t.createdAt).toISOString(),
    checked_in: !!t.checkedInAt, rated: t.rating != null, priority: t.priority ?? null,
  };
}

export function callNext(branchId: string, counterId: string, serviceId: string): Ticket {
  const s = S();
  const c = s.counters.find((x) => x.id === counterId && x.branchId === branchId);
  if (!c) throw new QueueError("counter_unavailable");
  if (s.tickets.some((t) => t.counterId === c.id && ["called", "serving"].includes(t.status))) throw new QueueError("counter_busy");
  const next = s.tickets
    .filter((t) => t.serviceId === serviceId && t.branchId === branchId && t.date === today() && QUEUED.includes(t.status))
    .sort(qOrder)[0];
  if (!next) throw new QueueError("queue_empty");
  next.status = "called";
  next.counterId = c.id;
  next.calledAt = Date.now();
  log(s, next.id, "called");
  notify(s, next, "called", `${next.number} — it is your turn. Please go to ${c.name} now.`);
  promote(s);
  return next;
}

export function ticketAction(ticketId: string, action: TicketAction, actor: { customerId?: string; staff?: boolean }): Ticket {
  const s = S();
  const t = s.tickets.find((x) => x.id === ticketId);
  if (!t) throw new QueueError("ticket_not_found");
  let next: TicketStatus | undefined;
  if (action === "cancel" && t.customerId && t.customerId === actor.customerId && QUEUED.includes(t.status)) next = "cancelled";
  else if (!actor.staff) throw new QueueError("not_authorised");
  else if (action === "serving" && t.status === "called") next = "serving";
  else if (action === "served" && t.status === "serving") next = "served";
  else if (action === "skip" && ["called", "waiting", "notified"].includes(t.status)) next = "skipped";
  else if (action === "no_show" && t.status === "called") next = "no_show";
  else if (action === "recall" && ["skipped", "no_show"].includes(t.status)) next = "waiting";
  else if (action === "cancel") next = "cancelled";
  if (!next) throw new QueueError(`invalid_transition: ${t.status} -> ${action}`);
  t.status = next;
  if (next === "serving") t.servingAt = Date.now();
  if (["served", "skipped", "no_show", "cancelled"].includes(next)) t.finishedAt = Date.now();
  if (["waiting", "skipped", "no_show", "cancelled"].includes(next)) t.counterId = undefined;
  log(s, t.id, action);
  if (next === "served") notify(s, t, "served", `Thank you. ${t.number} is complete. Tell us how it went.`);
  if (next === "cancelled") notify(s, t, "cancelled", `${t.number} was cancelled.`);
  promote(s);
  return t;
}

export function staffBoard(branchId: string): StaffBoard | null {
  const s = S();
  const b = s.branches.find((x) => x.id === branchId);
  if (!b) return null;
  const o = s.orgs.find((x) => x.id === b.orgId)!;
  const todays = s.tickets.filter((t) => t.branchId === b.id && t.date === today());
  const served = todays.filter((t) => t.status === "served");
  const waits = served.filter((t) => t.servingAt).map((t) => (t.servingAt! - t.createdAt) / 60000);
  const tickets: StaffTicket[] = todays
    .filter((t) => ACTIVE.includes(t.status) || ["skipped", "no_show"].includes(t.status))
    .sort((a, c) => a.seq - c.seq)
    .map((t) => ({
      id: t.id, ticket_number: t.number, status: t.status, name: t.walkInName ?? "Customer (app)", source: t.source,
      checked_in: !!t.checkedInAt, priority: t.priority ?? null,
      counter_name: s.counters.find((c) => c.id === t.counterId)?.name ?? null, created_at: new Date(t.createdAt).toISOString(),
    }));
  return {
    branch_name: b.name, organisation_name: o.name,
    counters: s.counters.filter((c) => c.branchId === b.id).map((c) => {
      const active = todays.find((t) => t.counterId === c.id && ["called", "serving"].includes(t.status));
      return { id: c.id, name: c.name, active: active ? ticketView(active.id, { staff: true }) : null };
    }),
    services: s.services.filter((x) => x.branchId === b.id).map((x) => ({
      id: x.id, name: x.name, prefix: x.prefix,
      waiting: todays.filter((t) => t.serviceId === x.id && QUEUED.includes(t.status)).length,
    })),
    tickets,
    stats: {
      waiting: todays.filter((t) => QUEUED.includes(t.status)).length,
      served_today: served.length,
      avg_wait_minutes: waits.length ? Math.round(waits.reduce((a, v) => a + v, 0) / waits.length) : null,
    },
  };
}

export function listBranchesForStaff() {
  return S().branches.map((b) => ({ id: b.id, org_id: b.orgId, name: `${S().orgs.find((o) => o.id === b.orgId)!.name} — ${b.name}` }));
}

export function registerOrganisation(input: { name: string; industry: Industry; city: string; state: string; street: string }) {
  const s = S();
  const orgId = id();
  s.orgs.push({ id: orgId, name: input.name, industry: input.industry, status: "pending", plan: "pilot", createdAt: Date.now() });
  s.branches.push({ id: id(), orgId, name: "Main branch", state: input.state, city: input.city, street: input.street,
    open: "08:00", close: "17:00", days: [1, 2, 3, 4, 5] });
  s.audit.push({ at: Date.now(), text: `Organisation registered: ${input.name} (pending review)` });
  return orgId;
}

export function myTickets(customerId: string): TicketView[] {
  return S().tickets
    .filter((t) => t.customerId === customerId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((t) => ticketView(t.id, { customerId })!)
    .filter(Boolean);
}

// ───────────── customer extras: check-in, feedback, notifications ─────────────
export function checkIn(ticketId: string, customerId?: string) {
  const s = S();
  const t = s.tickets.find((x) => x.id === ticketId);
  if (!t || !customerId || t.customerId !== customerId) throw new QueueError("ticket_not_found");
  if (!ACTIVE.includes(t.status)) throw new QueueError("not_waiting");
  t.checkedInAt ??= Date.now();
  log(s, t.id, "checked_in");
}

export function submitFeedback(ticketId: string, customerId: string | undefined, rating: number, comment: string) {
  const s = S();
  const t = s.tickets.find((x) => x.id === ticketId);
  if (!t || !customerId || t.customerId !== customerId) throw new QueueError("ticket_not_found");
  if (t.status !== "served" || !Number.isInteger(rating) || rating < 1 || rating > 5) throw new QueueError("invalid_input");
  t.rating = rating;
  t.comment = comment.trim().slice(0, 500) || undefined;
  log(s, t.id, "feedback");
}

export function listNotifications(customerId: string): Notification[] {
  return S().notifs
    .filter((n) => n.customerId === customerId)
    .sort((a, b) => b.at - a.at)
    .slice(0, 50)
    .map((n) => ({ id: n.id, ticket_id: n.ticketId, text: n.text, kind: n.kind, at: new Date(n.at).toISOString(), read: n.read }));
}
export const unreadCount = (customerId: string) => S().notifs.filter((n) => n.customerId === customerId && !n.read).length;
export function markNotificationsRead(customerId: string) {
  S().notifs.forEach((n) => { if (n.customerId === customerId) n.read = true; });
}

// ───────────── organisation management ─────────────
const toOrgSummary = (s: State, o: Org): OrgSummary => ({
  id: o.id, name: o.name, industry: o.industry, status: o.status, plan: o.plan,
  branches: s.branches.filter((b) => b.orgId === o.id).length, created_at: new Date(o.createdAt).toISOString(),
});

export function listOrganisations(): OrgSummary[] {
  const s = S();
  return s.orgs.map((o) => toOrgSummary(s, o)).sort((a, b) => b.created_at.localeCompare(a.created_at));
}
export function getOrganisation(orgId: string) {
  const s = S();
  const o = s.orgs.find((x) => x.id === orgId);
  return o ? toOrgSummary(s, o) : null;
}

export function listOrgBranches(orgId: string): BranchAdmin[] {
  const s = S();
  return s.branches.filter((b) => b.orgId === orgId).map((b) => branchAdmin(s, b));
}
export function getBranchAdmin(branchId: string): (BranchAdmin & { orgId: string }) | null {
  const s = S();
  const b = s.branches.find((x) => x.id === branchId);
  return b ? { ...branchAdmin(s, b), orgId: b.orgId } : null;
}
function branchAdmin(s: State, b: Branch): BranchAdmin {
  return {
    id: b.id, name: b.name, state: b.state, city: b.city, lga: b.lga ?? null, neighbourhood: b.neighbourhood ?? null,
    street: b.street, postcode: b.postcode ?? null, lat: b.lat ?? null, lng: b.lng ?? null, phone: null,
    open: b.open, close: b.close, days: b.days,
    services: s.services.filter((x) => x.branchId === b.id).map((x) => ({ id: x.id, name: x.name, prefix: x.prefix, avg: x.avg, active: !x.hidden, max_waiting: x.maxWaiting ?? null, priority_lane: !!x.priorityLane, fee: x.fee ?? null })),
    counters: s.counters.filter((c) => c.branchId === b.id).map((c) => ({ id: c.id, name: c.name })),
  };
}

export interface BranchInput {
  name: string; state: string; city: string; lga?: string; neighbourhood?: string; street: string; postcode?: string;
  lat?: number; lng?: number; open: string; close: string; days: number[];
}
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export function validBranch(i: BranchInput) {
  if (!i.name.trim() || !i.state.trim() || !i.city.trim() || !i.street.trim()) throw new QueueError("invalid_input");
  if (!HHMM.test(i.open) || !HHMM.test(i.close) || i.open >= i.close || !i.days.length) throw new QueueError("invalid_input");
  if (i.postcode && !/^\d{6}$/.test(i.postcode)) throw new QueueError("invalid_input");
  if ((i.lat != null) !== (i.lng != null)) throw new QueueError("invalid_input");
  if (i.lat != null && (i.lat < -90 || i.lat > 90 || i.lng! < -180 || i.lng! > 180)) throw new QueueError("invalid_input");
}
export function addBranch(orgId: string, i: BranchInput) {
  const s = S();
  if (!s.orgs.some((o) => o.id === orgId)) throw new QueueError("not_found");
  validBranch(i);
  const b: Branch = { id: id(), orgId, name: i.name.trim(), state: i.state.trim(), city: i.city.trim(), lga: i.lga?.trim() || undefined,
    neighbourhood: i.neighbourhood?.trim() || undefined, street: i.street.trim(), postcode: i.postcode || undefined, lat: i.lat, lng: i.lng,
    open: i.open, close: i.close, days: i.days };
  s.branches.push(b);
  s.counters.push({ id: id(), branchId: b.id, name: "Counter 1" });
  s.audit.push({ at: Date.now(), text: `Branch added: ${b.name}` });
  return b.id;
}
export function updateBranch(branchId: string, i: BranchInput) {
  const s = S();
  const b = s.branches.find((x) => x.id === branchId);
  if (!b) throw new QueueError("not_found");
  validBranch(i);
  Object.assign(b, { name: i.name.trim(), state: i.state.trim(), city: i.city.trim(), lga: i.lga?.trim() || undefined,
    neighbourhood: i.neighbourhood?.trim() || undefined, street: i.street.trim(), postcode: i.postcode || undefined,
    lat: i.lat, lng: i.lng, open: i.open, close: i.close, days: i.days });
  s.audit.push({ at: Date.now(), text: `Branch updated: ${b.name}` });
}
export function addService(branchId: string, name: string, prefix: string, avg: number) {
  const s = S();
  if (!s.branches.some((b) => b.id === branchId)) throw new QueueError("not_found");
  const p = prefix.trim().toUpperCase();
  if (!name.trim() || !/^[A-Z]$/.test(p) || !Number.isInteger(avg) || avg < 1 || avg > 240) throw new QueueError("invalid_input");
  if (s.services.some((x) => x.branchId === branchId && x.prefix === p)) throw new QueueError("invalid_input");
  s.services.push({ id: id(), branchId, name: name.trim(), prefix: p, avg });
}
export function setPriorityLane(serviceId: string, on: boolean) {
  const sv = S().services.find((x) => x.id === serviceId);
  if (!sv) throw new QueueError("not_found");
  sv.priorityLane = on;
}
/** Staff verify a customer's claim: grant a reason, or clear it (null) to send them back to their arrival position. */
export function setTicketPriority(ticketId: string, reason: string | null) {
  const s = S();
  const t = s.tickets.find((x) => x.id === ticketId);
  if (!t) throw new QueueError("not_found");
  if (!QUEUED.includes(t.status)) throw new QueueError("not_waiting");
  if (reason && !PRIORITY_REASONS.some((r) => r.value === reason)) throw new QueueError("invalid_input");
  t.priority = reason ?? undefined;
  log(s, t.id, reason ? `priority:${reason}` : "priority:cleared");
  promote(s);
}
function cleanSupport(i: SupportInput) {
  const message = i.message.trim();
  if (message.length < 10) throw new QueueError("message_too_short");
  return { message: message.slice(0, 1000), contact: i.contact?.trim().slice(0, 120) || null, ticketRef: i.ticketRef?.trim().slice(0, 20) || null };
}
export function submitSupport(i: SupportInput) {
  const c = cleanSupport(i);
  S().support.push({ id: id(), ...c, at: Date.now(), resolved: false });
}
export function listSupport(): SupportRequest[] {
  return S().support.slice().sort((a, b) => Number(a.resolved) - Number(b.resolved) || b.at - a.at).slice(0, 100)
    .map((x) => ({ id: x.id, message: x.message, contact: x.contact, ticket_ref: x.ticketRef, created_at: new Date(x.at).toISOString(), resolved: x.resolved }));
}
export function setSupportResolved(supportId: string, resolved: boolean) {
  const r = S().support.find((x) => x.id === supportId);
  if (!r) throw new QueueError("not_found");
  r.resolved = resolved;
}
export function getBilling(orgId: string): BillingInfo {
  const o = S().orgs.find((x) => x.id === orgId);
  if (!o) throw new QueueError("not_found");
  return { plan: o.plan, status: o.billing?.status ?? "free", renews_at: o.billing?.renewsAt ?? null, has_customer: !!o.billing?.customerId };
}
export function setBilling(orgId: string, p: BillingPatch) {
  const s = S();
  const o = s.orgs.find((x) => x.id === orgId);
  if (!o) throw new QueueError("not_found");
  const b = (o.billing ??= { status: "free" });
  if (p.plan) o.plan = p.plan;
  if (p.status) b.status = p.status;
  if (p.customerId !== undefined) b.customerId = p.customerId ?? undefined;
  if (p.subscriptionId !== undefined) b.subscriptionId = p.subscriptionId ?? undefined;
  if (p.renewsAt !== undefined) b.renewsAt = p.renewsAt ?? undefined;
  s.audit.push({ at: Date.now(), text: `${o.name} billing: ${p.status ?? b.status}${p.plan ? `, plan ${p.plan}` : ""}` });
}
export function findOrgByStripe(customerId?: string, subscriptionId?: string): string | null {
  const o = S().orgs.find((x) => (subscriptionId && x.billing?.subscriptionId === subscriptionId) || (customerId && x.billing?.customerId === customerId));
  return o?.id ?? null;
}
/** True the first time an event id is seen, so a re-delivered webhook is applied once. */
export function recordBillingEvent(eventId: string): boolean {
  const s = S();
  const seen = (s.billingEvents ??= new Set());
  if (seen.has(eventId)) return false;
  seen.add(eventId);
  return true;
}
export function getBillingCustomer(orgId: string): string | null {
  return S().orgs.find((x) => x.id === orgId)?.billing?.customerId ?? null;
}
export function getConnect(orgId: string): ConnectInfo {
  const o = S().orgs.find((x) => x.id === orgId);
  if (!o) throw new QueueError("not_found");
  return { has_account: !!o.stripeAccount, ready: !!o.connectReady };
}
export function getConnectAccount(orgId: string): string | null {
  return S().orgs.find((x) => x.id === orgId)?.stripeAccount ?? null;
}
export function setConnect(orgId: string, p: { accountId?: string; ready?: boolean }) {
  const s = S();
  const o = s.orgs.find((x) => x.id === orgId);
  if (!o) throw new QueueError("not_found");
  if (p.accountId !== undefined) o.stripeAccount = p.accountId;
  if (p.ready !== undefined) o.connectReady = p.ready;
  s.audit.push({ at: Date.now(), text: `${o.name} payouts ${o.connectReady ? "ready" : "set up in progress"}` });
}
export function findOrgByAccount(accountId: string): string | null {
  return S().orgs.find((x) => x.stripeAccount === accountId)?.id ?? null;
}
export function setServiceFee(serviceId: string, fee: number | null) {
  if (fee != null && (!Number.isInteger(fee) || fee < 100 || fee > 10_000_000)) throw new QueueError("invalid_input");
  const sv = S().services.find((x) => x.id === serviceId);
  if (!sv) throw new QueueError("not_found");
  sv.fee = fee ?? undefined;
}
export function serviceFeeInfo(serviceId: string): { fee: number | null; orgId: string; serviceName: string; orgName: string; branchId: string } | null {
  const s = S();
  const sv = s.services.find((x) => x.id === serviceId);
  const b = sv && s.branches.find((x) => x.id === sv.branchId);
  const o = b && s.orgs.find((x) => x.id === b.orgId);
  return sv && b && o ? { fee: sv.fee ?? null, orgId: o.id, serviceName: sv.name, orgName: o.name, branchId: b.id } : null;
}
export function ticketByPayRef(ref: string): string | null {
  return S().tickets.find((t) => t.payRef === ref)?.id ?? null;
}
export function forgetBillingEvent(eventId: string) {
  S().billingEvents?.delete(eventId);
}
export function setQueueLimit(serviceId: string, limit: number | null) {
  if (limit != null && (!Number.isInteger(limit) || limit < 1 || limit > 5000)) throw new QueueError("invalid_input");
  const sv = S().services.find((x) => x.id === serviceId);
  if (!sv) throw new QueueError("not_found");
  sv.maxWaiting = limit ?? undefined;
}
export function setServiceActive(serviceId: string, active: boolean) {
  const sv = S().services.find((x) => x.id === serviceId);
  if (!sv) throw new QueueError("not_found");
  sv.hidden = !active;
}
export function addCounter(branchId: string, name: string) {
  const s = S();
  if (!s.branches.some((b) => b.id === branchId) || !name.trim()) throw new QueueError("invalid_input");
  s.counters.push({ id: id(), branchId, name: name.trim() });
}

// ───────────── analytics ─────────────
export function analytics(scope: { orgId?: string; branchId?: string }, days = 7): Analytics {
  const s = S();
  const branchIds = new Set(
    s.branches.filter((b) => (scope.branchId ? b.id === scope.branchId : scope.orgId ? b.orgId === scope.orgId : true)).map((b) => b.id),
  );
  const cutoff = new Date(Date.now() - days * 86400000).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
  const rows = s.tickets.filter((t) => branchIds.has(t.branchId) && t.date >= cutoff);
  return computeAnalytics(rows, s.services.filter((sv) => branchIds.has(sv.branchId)), days);
}

export function computeAnalytics(rows: Ticket[], services: Service[], days: number): Analytics {
  const done = rows.filter((t) => ["served", "no_show", "cancelled"].includes(t.status));
  const served = rows.filter((t) => t.status === "served");
  const waits = rows.filter((t) => t.calledAt).map((t) => (t.calledAt! - t.createdAt) / 60000);
  const durs = served.filter((t) => t.servingAt && t.finishedAt).map((t) => (t.finishedAt! - t.servingAt!) / 60000);
  const ratings = served.filter((t) => t.rating != null).map((t) => t.rating!);
  const avg = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : null);

  const hours = new Map<number, number>();
  rows.forEach((t) => {
    const h = Number(new Date(t.createdAt).toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Lagos" }));
    hours.set(h, (hours.get(h) ?? 0) + 1);
  });
  const dayMap = new Map<string, number>();
  for (let d = days - 1; d >= 0; d--) {
    dayMap.set(new Date(Date.now() - d * 86400000).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" }), 0);
  }
  rows.forEach((t) => dayMap.has(t.date) && dayMap.set(t.date, dayMap.get(t.date)! + 1));

  return {
    days,
    totals: {
      tickets: rows.length, served: served.length,
      no_show: rows.filter((t) => t.status === "no_show").length,
      cancelled: rows.filter((t) => t.status === "cancelled").length,
      completion_rate: pct(served.length, done.length), no_show_rate: pct(rows.filter((t) => t.status === "no_show").length, done.length),
      avg_wait_min: avg(waits), avg_service_min: avg(durs), avg_rating: avg(ratings), ratings: ratings.length,
    },
    by_hour: Array.from({ length: 12 }, (_, i) => ({ hour: 7 + i, tickets: hours.get(7 + i) ?? 0 })),
    by_day: [...dayMap].map(([date, tickets]) => ({ date, tickets })),
    by_service: services.map((sv) => {
      const r = rows.filter((t) => t.serviceId === sv.id);
      return { name: `${sv.name}`, tickets: r.length, avg_wait_min: avg(r.filter((t) => t.calledAt).map((t) => (t.calledAt! - t.createdAt) / 60000)) };
    }).filter((x) => x.tickets > 0),
  };
}

// ───────────── platform admin ─────────────
export function setOrgStatus(orgId: string, status: OrgStatus) {
  const s = S();
  const o = s.orgs.find((x) => x.id === orgId);
  if (!o) throw new QueueError("not_found");
  o.status = status;
  s.audit.push({ at: Date.now(), text: `${o.name} marked ${status}` });
}
export function setOrgPlan(orgId: string, plan: Plan) {
  const s = S();
  const o = s.orgs.find((x) => x.id === orgId);
  if (!o) throw new QueueError("not_found");
  o.plan = plan;
  s.audit.push({ at: Date.now(), text: `${o.name} plan set to ${plan}` });
}
export function platformStats() {
  const s = S();
  const real = s.tickets.filter((t) => !t.sample);
  return {
    organisations: s.orgs.filter((o) => o.status === "approved").length,
    pending: s.orgs.filter((o) => o.status === "pending").length,
    branches: s.branches.length,
    tickets_today: real.filter((t) => t.date === today()).length,
    tickets_week: analytics({}, 7).totals.tickets,
    events: s.events.length,
  };
}
export function recentAudit(limit = 25) {
  const s = S();
  const ev = s.events.slice(-limit).map((e) => {
    const t = s.tickets.find((x) => x.id === e.ticketId);
    return { at: e.at, text: `${t?.number ?? "ticket"} — ${e.event.replace(":", " via ")}` };
  });
  return [...s.audit, ...ev].sort((a, b) => b.at - a.at).slice(0, limit).map((x) => ({ at: new Date(x.at).toISOString(), text: x.text }));
}
