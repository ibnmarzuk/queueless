// In-memory demo backend. Mirrors the SQL functions in supabase/migrations/0001_core.sql
// so the whole product can be run and tested without a Supabase project.
import {
  BranchDetail, BranchResult, Industry, QueueError, StaffBoard, StaffTicket,
  TicketAction, TicketSource, TicketStatus, TicketView,
} from "./types";

interface Org { id: string; name: string; industry: Industry; status: "pending" | "approved" }
interface Branch {
  id: string; orgId: string; name: string; state: string; city: string; lga?: string;
  neighbourhood?: string; street: string; postcode?: string; lat?: number; lng?: number;
  open: string; close: string; days: number[];
}
interface Service { id: string; branchId: string; name: string; prefix: string; avg: number }
interface Counter { id: string; branchId: string; name: string }
interface Ticket {
  id: string; serviceId: string; branchId: string; customerId?: string; walkInName?: string;
  date: string; seq: number; number: string; status: TicketStatus; source: TicketSource;
  counterId?: string; createdAt: number; servingAt?: number; finishedAt?: number;
}
interface State {
  orgs: Org[]; branches: Branch[]; services: Service[]; counters: Counter[]; tickets: Ticket[];
  seqs: Map<string, number>; events: { ticketId: string; event: string; at: number }[];
}

const ACTIVE: TicketStatus[] = ["waiting", "notified", "called", "serving"];
const QUEUED: TicketStatus[] = ["waiting", "notified"];
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
const id = () => crypto.randomUUID();

function seed(): State {
  const s: State = { orgs: [], branches: [], services: [], counters: [], tickets: [], seqs: new Map(), events: [] };
  const org = (key: string, name: string, industry: Industry) => {
    s.orgs.push({ id: key, name, industry, status: "approved" });
  };
  const branch = (key: string, orgId: string, name: string, lga: string, hood: string, street: string,
                  lat: number, lng: number, postcode: string) => {
    s.branches.push({ id: key, orgId, name, state: "Kwara", city: "Ilorin", lga, neighbourhood: hood, street,
      postcode, lat, lng, open: "08:00", close: "17:00", days: [1, 2, 3, 4, 5, 6] });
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
  return s;
}

const g = globalThis as unknown as { __queueless?: State };
const S = (): State => (g.__queueless ??= seed());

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

export function searchBranches(i: SearchInput): BranchResult[] {
  const s = S();
  const eq = (a?: string, b?: string) => !b || (a ?? "").toLowerCase() === b.toLowerCase();
  const q = i.q?.toLowerCase();
  const out: BranchResult[] = [];
  for (const b of s.branches) {
    const o = s.orgs.find((x) => x.id === b.orgId)!;
    if (o.status !== "approved") continue;
    if (!eq(b.state, i.state) || !eq(b.city, i.city) || !eq(b.lga, i.lga)) continue;
    if (i.postcode && b.postcode !== i.postcode) continue;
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
      street_address: b.street, city: b.city, state: b.state, lga: b.lga ?? null, postcode: b.postcode ?? null,
      distance_km: d, waiting: st.waiting, est_wait_minutes: st.est, is_open: st.open,
    });
  }
  return out.sort((a, b) => (a.distance_km ?? 1e9) - (b.distance_km ?? 1e9) || a.branch_name.localeCompare(b.branch_name));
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
    hours: `${b.open}–${b.close}`,
    services: s.services.filter((x) => x.branchId === b.id).map((x) => {
      const waiting = s.tickets.filter((t) => t.serviceId === x.id && t.date === today() && QUEUED.includes(t.status)).length;
      return { id: x.id, name: x.name, prefix: x.prefix, waiting, est_wait_minutes: Math.ceil((waiting * x.avg) / counters) };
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

export function joinQueue(serviceId: string, source: TicketSource, customerId?: string, walkInName?: string): Ticket {
  const s = S();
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
  }
  const key = `${serviceId}|${today()}`;
  const seq = (s.seqs.get(key) ?? 0) + 1;
  s.seqs.set(key, seq);
  const t: Ticket = {
    id: id(), serviceId, branchId: b.id, customerId: source === "walk_in" ? undefined : customerId,
    walkInName: walkInName?.trim() || undefined, date: today(), seq, number: `${sv.prefix}-${String(seq).padStart(3, "0")}`,
    status: "waiting", source, createdAt: Date.now(),
  };
  s.tickets.push(t);
  log(s, t.id, `joined:${source}`);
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
    ? s.tickets.filter((x) => x.serviceId === t.serviceId && x.date === t.date && QUEUED.includes(x.status) && x.seq < t.seq).length
    : null;
  const counters = Math.max(s.counters.filter((c) => c.branchId === b.id).length, 1);
  return {
    ticket_id: t.id, ticket_number: t.number, status: t.status,
    queue_position: ahead == null ? null : ahead + 1, ahead,
    est_wait_minutes: ahead == null ? null : Math.ceil((ahead * sv.avg) / counters),
    service_name: sv.name, branch_name: b.name, organisation_name: o.name,
    counter_name: s.counters.find((c) => c.id === t.counterId)?.name ?? null,
    created_at: new Date(t.createdAt).toISOString(),
  };
}

export function callNext(branchId: string, counterId: string, serviceId: string): Ticket {
  const s = S();
  const c = s.counters.find((x) => x.id === counterId && x.branchId === branchId);
  if (!c) throw new QueueError("counter_unavailable");
  if (s.tickets.some((t) => t.counterId === c.id && ["called", "serving"].includes(t.status))) throw new QueueError("counter_busy");
  const next = s.tickets
    .filter((t) => t.serviceId === serviceId && t.branchId === branchId && t.date === today() && QUEUED.includes(t.status))
    .sort((a, b) => a.seq - b.seq)[0];
  if (!next) throw new QueueError("queue_empty");
  next.status = "called";
  next.counterId = c.id;
  log(s, next.id, "called");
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
  return S().branches.map((b) => ({ id: b.id, name: `${S().orgs.find((o) => o.id === b.orgId)!.name} — ${b.name}` }));
}

export function registerOrganisation(input: { name: string; industry: Industry; city: string; state: string; street: string }) {
  const s = S();
  const orgId = id();
  s.orgs.push({ id: orgId, name: input.name, industry: input.industry, status: "pending" });
  s.branches.push({ id: id(), orgId, name: "Main branch", state: input.state, city: input.city, street: input.street,
    open: "08:00", close: "17:00", days: [1, 2, 3, 4, 5] });
  return orgId;
}

export function myTickets(customerId: string): TicketView[] {
  return S().tickets
    .filter((t) => t.customerId === customerId)
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((t) => ticketView(t.id, { customerId })!)
    .filter(Boolean);
}
