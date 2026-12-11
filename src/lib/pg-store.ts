/* eslint-disable @typescript-eslint/no-explicit-any */
// Postgres (Neon) backend. Same behaviour as demo-store.ts, but persistent and safe across serverless instances.
// Queue-critical steps run in transactions: per-service-per-day counter upsert, FOR UPDATE row locks,
// FOR UPDATE SKIP LOCKED for call-next, and a unique index for one active ticket per customer+service.
import { Pool, type PoolClient } from "pg";
import {
  Analytics, BillingInfo, BillingPatch, ConnectInfo, BranchAdmin, BranchDetail, BranchResult, Industry, Notification, OrgStatus, OrgSummary, Plan,
  PRIORITY_CAP, PRIORITY_REASONS, QueueError, StaffBoard, SupportInput, SupportRequest, StaffTicket, TicketAction, TicketSource, TicketStatus, TicketView,
} from "./types";
import { postcodeMatch } from "./postcode";
import { buildSeed, byRelevance, computeAnalytics, validBranch, type BranchInput, type SearchInput, type Ticket } from "./demo-store";
import { SCHEMA } from "./schema";
import { hashPassword } from "./passwords";
import { AsyncLocalStorage } from "node:async_hooks";
import { after } from "next/server";
import { deliver, type PushMessage } from "./push";

type Db = { query: (text: string, params?: unknown[]) => Promise<{ rows: any[]; rowCount: number | null }> };

const ACTIVE = "('waiting','notified','called','serving')";
const QUEUED = "('waiting','notified')";
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
const uid = () => crypto.randomUUID();
const ms = (d: any) => (d == null ? undefined : new Date(d).getTime());
const iso = (d: any) => new Date(d).toISOString();

const g = globalThis as any;
const pool = (): Pool =>
  (g.__qlpool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 4, idleTimeoutMillis: 10000, connectionTimeoutMillis: 10000 }));

function ensure(): Promise<void> {
  return (g.__qlready ??= init().catch((e) => {
    g.__qlready = undefined;
    throw e;
  }));
}

export { pool as _pool, ensure as _ensure };

async function init() {
  const c = await pool().connect();
  try {
    await c.query("begin");
    await c.query("select pg_advisory_xact_lock(727001)");
    await c.query(SCHEMA);
    const { rows } = await c.query("select count(*)::int n from organisations");
    if (!rows[0].n) await seedInto(c);
    // Super admin, from private environment variables. Until that person has chosen their own password
    // (must_change still true) the environment values are re-applied on every start, which also clears a lockout.
    // After the first real sign-in the database owns the password and these variables are ignored.
    const email = process.env.SUPER_ADMIN_EMAIL?.trim().toLowerCase();
    const pw = process.env.SUPER_ADMIN_PASSWORD;
    if (email && pw) {
      const ex = (await c.query("select id, role, must_change from users where lower(email)=$1", [email])).rows[0];
      if (ex) {
        if (ex.role === "admin" && ex.must_change)
          await c.query("update users set password_hash=$2, active=true, failed=0, locked_until=null where id=$1", [ex.id, hashPassword(pw)]);
      } else if (!(await c.query("select 1 from users where role='admin' limit 1")).rowCount) {
        await c.query("insert into users(id,email,name,role,password_hash,must_change) values($1,$2,'Super admin','admin',$3,true)", [crypto.randomUUID(), email, hashPassword(pw)]);
      }
    }
    await c.query("commit");
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

async function seedInto(c: Db) {
  const s = buildSeed();
  for (const o of s.orgs)
    await c.query("insert into organisations(id,name,industry,status,plan,created_at) values($1,$2,$3,$4,$5,to_timestamp($6/1000.0))",
      [o.id, o.name, o.industry, o.status, o.plan, o.createdAt]);
  for (const b of s.branches)
    await c.query(
      "insert into branches(id,org_id,name,state,city,lga,neighbourhood,street,postcode,lat,lng,open_at,close_at,days) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",
      [b.id, b.orgId, b.name, b.state, b.city, b.lga ?? null, b.neighbourhood ?? null, b.street, b.postcode ?? null, b.lat ?? null, b.lng ?? null, b.open, b.close, b.days]);
  for (const v of s.services)
    await c.query("insert into services(id,branch_id,name,prefix,avg) values($1,$2,$3,$4,$5)", [v.id, v.branchId, v.name, v.prefix, v.avg]);
  for (const k of s.counters) await c.query("insert into counters(id,branch_id,name) values($1,$2,$3)", [k.id, k.branchId, k.name]);
  const t = s.tickets;
  const col = (f: (x: Ticket) => unknown) => t.map(f);
  await c.query(
    `insert into tickets(id,service_id,branch_id,customer_id,date,seq,number,status,source,created_at,called_at,serving_at,finished_at,rating,sample)
     select id,service_id,branch_id,customer_id,date,seq,number,status,source,
       to_timestamp(c/1000.0),to_timestamp(ca/1000.0),to_timestamp(sa/1000.0),to_timestamp(fa/1000.0),rating,sample
     from unnest($1::text[],$2::text[],$3::text[],$4::text[],$5::text[],$6::int[],$7::text[],$8::text[],$9::text[],
       $10::float8[],$11::float8[],$12::float8[],$13::float8[],$14::int[],$15::bool[])
       as x(id,service_id,branch_id,customer_id,date,seq,number,status,source,c,ca,sa,fa,rating,sample)`,
    [col((x) => x.id), col((x) => x.serviceId), col((x) => x.branchId), col((x) => x.customerId ?? null), col((x) => x.date),
      col((x) => x.seq), col((x) => x.number), col((x) => x.status), col((x) => x.source), col((x) => x.createdAt),
      col((x) => x.calledAt ?? null), col((x) => x.servingAt ?? null), col((x) => x.finishedAt ?? null), col((x) => x.rating ?? null),
      col((x) => !!x.sample)],
  );
  await c.query("insert into audit(text) values('Demo data loaded')");
}

async function db<T>(fn: (c: Db) => Promise<T>): Promise<T> {
  await ensure();
  return fn(pool());
}
// Notifications raised inside a transaction are pushed only after it commits (and never if it rolls back).
type Pending = { customerId: string; ticketId: string; kind: string; text: string };
const pendingPush = new AsyncLocalStorage<Pending[]>();
const PUSH_TITLE: Record<string, string> = { next: "You are next", called: "It is your turn", served: "All done" };

async function sendPush(items: Pending[]) {
  try {
    for (const it of items) {
      const title = PUSH_TITLE[it.kind];
      if (!title) continue; // joining and cancelling are the customer's own actions
      const subs = (await pool().query("select endpoint, p256dh, auth from push_subscriptions where customer_id=$1", [it.customerId])).rows;
      if (!subs.length) continue;
      const msg: PushMessage = { title, body: it.text, url: `/ticket/${it.ticketId}`, tag: `ticket-${it.ticketId}` };
      const gone = await deliver(subs, msg);
      if (gone.length) await pool().query("delete from push_subscriptions where endpoint = any($1)", [gone]);
    }
  } catch { /* a failed push must never break the queue */ }
}
function schedulePush(items: Pending[]) {
  if (!items.length) return;
  try { after(() => sendPush(items)); } catch { void sendPush(items); }
}

async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  await ensure();
  const c = await pool().connect();
  const queue: Pending[] = [];
  try {
    await c.query("begin");
    const r = await pendingPush.run(queue, () => fn(c));
    await c.query("commit");
    schedulePush(queue);
    return r;
  } catch (e) {
    await c.query("rollback").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export async function savePushSubscription(customerId: string, s: { endpoint: string; p256dh: string; auth: string }) {
  await db((c) => c.query(
    "insert into push_subscriptions(endpoint,customer_id,p256dh,auth) values($1,$2,$3,$4) on conflict (endpoint) do update set customer_id=$2, p256dh=$3, auth=$4",
    [s.endpoint, customerId, s.p256dh, s.auth]));
}
export async function removePushSubscription(customerId: string, endpoint: string) {
  await db((c) => c.query("delete from push_subscriptions where endpoint=$1 and customer_id=$2", [endpoint, customerId]));
}

const toT = (r: any): Ticket => ({
  id: r.id, serviceId: r.service_id, branchId: r.branch_id, customerId: r.customer_id ?? undefined,
  walkInName: r.walk_in_name ?? undefined, date: r.date, seq: r.seq, number: r.number, status: r.status, source: r.source,
  counterId: r.counter_id ?? undefined, createdAt: ms(r.created_at)!, calledAt: ms(r.called_at), servingAt: ms(r.serving_at),
  finishedAt: ms(r.finished_at), checkedInAt: ms(r.checked_in_at), rating: r.rating ?? undefined, comment: r.comment ?? undefined,
  sample: r.sample, priority: r.priority ?? undefined, paidAmount: r.paid_amount ?? undefined, payRef: r.pay_ref ?? undefined,
});

const haversine = (a: number, b: number, c: number, d: number) => {
  const r = (x: number) => (x * Math.PI) / 180;
  const h = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
const lagos = () => {
  const p = new Date(new Date().toLocaleString("en-US", { timeZone: "Africa/Lagos" }));
  return { hm: `${String(p.getHours()).padStart(2, "0")}:${String(p.getMinutes()).padStart(2, "0")}`, dow: p.getDay() || 7 };
};

async function log(c: Db, ticketId: string, event: string) {
  await c.query("insert into events(ticket_id,event) values($1,$2)", [ticketId, event]);
}
async function notify(c: Db, t: Ticket, kind: Notification["kind"], text: string) {
  if (t.customerId && !t.sample) {
    await c.query("insert into notifications(id,customer_id,ticket_id,kind,text) values($1,$2,$3,$4,$5)", [uid(), t.customerId, t.id, kind, text]);
    pendingPush.getStore()?.push({ customerId: t.customerId, ticketId: t.id, kind, text });
  }
}
async function audit(c: Db, text: string) {
  await c.query("insert into audit(text) values($1)", [text]);
}

// The first two people in each queue are told they are nearly up (status "notified").
async function promote(c: Db, serviceId: string) {
  const { rows } = await c.query(
    `select * from tickets where service_id=$1 and date=$2 and status in ${QUEUED} order by (priority is not null) desc, seq for update`,
    [serviceId, today()],
  );
  for (let i = 0; i < rows.length; i++) {
    const t = toT(rows[i]);
    if (i < 2 && t.status === "waiting") {
      await c.query("update tickets set status='notified' where id=$1", [t.id]);
      await notify(c, t, "next", `${t.number} — you are ${i === 0 ? "next" : "almost up"}. Please head to the branch now.`);
    } else if (i >= 2 && t.status === "notified") await c.query("update tickets set status='waiting' where id=$1", [t.id]);
  }
}

// ───────────── discovery ─────────────
export async function searchBranches(i: SearchInput): Promise<BranchResult[]> {
  return db(async (c) => {
    const [bs, w, a, k] = await Promise.all([
      c.query("select b.*, o.name oname, o.industry from branches b join organisations o on o.id=b.org_id where o.status='approved'"),
      c.query(`select branch_id, count(*)::int n from tickets where date=$1 and status in ${QUEUED} group by 1`, [today()]),
      c.query("select branch_id, avg(avg)::float a from services group by 1"),
      c.query("select branch_id, count(*)::int n from counters group by 1"),
    ]);
    const waitMap = new Map(w.rows.map((r) => [r.branch_id, r.n as number]));
    const avgMap = new Map(a.rows.map((r) => [r.branch_id, r.a as number]));
    const ctrMap = new Map(k.rows.map((r) => [r.branch_id, r.n as number]));
    const eq = (x?: string | null, y?: string) => !y || (x ?? "").toLowerCase() === y.toLowerCase();
    const q = i.q?.toLowerCase();
    const { hm, dow } = lagos();
    const out: BranchResult[] = [];
    for (const b of bs.rows) {
      if (!eq(b.state, i.state) || !eq(b.city, i.city) || !eq(b.lga, i.lga)) continue;
      const pm = i.postcode ? postcodeMatch(i.postcode, b.postcode ?? null) : null;
      if (i.postcode && !pm) continue;
      if (i.industry && b.industry !== i.industry) continue;
      if (q && ![b.name, b.oname, b.neighbourhood, b.street].some((x) => x?.toLowerCase().includes(q))) continue;
      let d: number | null = null;
      if (i.lat != null && i.lng != null && b.lat != null && b.lng != null) {
        d = Math.round(haversine(i.lat, i.lng, b.lat, b.lng) * 10) / 10;
        if (d > (i.radiusKm ?? 25)) continue;
      }
      const waiting = waitMap.get(b.id) ?? 0;
      const avg = avgMap.get(b.id) ?? 10;
      const counters = Math.max(ctrMap.get(b.id) ?? 0, 1);
      out.push({
        branch_id: b.id, branch_name: b.name, organisation_name: b.oname, industry: b.industry,
        street_address: b.street, city: b.city, state: b.state, lga: b.lga ?? null, postcode: b.postcode ?? null, postcode_match: pm,
        distance_km: d, waiting, est_wait_minutes: Math.ceil((waiting * avg) / counters),
        is_open: hm >= b.open_at && hm <= b.close_at && (b.days as number[]).includes(dow),
      });
    }
    return out.sort(byRelevance);
  });
}

export async function getBranch(branchId: string): Promise<BranchDetail | null> {
  const base = (await searchBranches({})).find((r) => r.branch_id === branchId);
  if (!base) return null;
  return db(async (c) => {
    const b = (await c.query("select * from branches where id=$1", [branchId])).rows[0];
    if (!b) return null;
    const counters = Math.max((await c.query("select count(*)::int n from counters where branch_id=$1", [branchId])).rows[0].n, 1);
    const sv = await c.query(
      `select s.*, (select count(*)::int from tickets t where t.service_id=s.id and t.date=$2 and t.status in ${QUEUED}) waiting
       from services s where s.branch_id=$1 and not s.hidden order by s.name`,
      [branchId, today()],
    );
    return {
      ...base,
      lat: b.lat ?? null, lng: b.lng ?? null,
      hours: b.open_at === "00:00" && b.close_at === "23:59" && b.days.length === 7 ? "24 hours, every day" : `${b.open_at}–${b.close_at}`,
      services: sv.rows.map((x) => ({
        id: x.id, name: x.name, prefix: x.prefix, waiting: x.waiting, est_wait_minutes: Math.ceil((x.waiting * x.avg) / counters), priority_lane: !!x.priority_lane, fee: x.fee ?? null,
      })),
    };
  });
}

export async function getService(serviceId: string) {
  const sv = await db(async (c) => (await c.query("select * from services where id=$1", [serviceId])).rows[0]);
  if (!sv) return null;
  return {
    service: { id: sv.id, branchId: sv.branch_id, name: sv.name, prefix: sv.prefix, avg: sv.avg, hidden: sv.hidden },
    branch: await getBranch(sv.branch_id),
  };
}

// ───────────── queue engine ─────────────
export async function joinQueue(serviceId: string, source: TicketSource, customerId?: string, walkInName?: string, priority?: string, pay?: { amount: number; ref: string }): Promise<Ticket> {
  return tx(async (c) => {
    if (pay) { const done = (await c.query("select * from tickets where pay_ref=$1", [pay.ref])).rows[0]; if (done) return toT(done); }
    const sv = (await c.query("select s.*, b.name bname, o.status ostatus from services s join branches b on b.id=s.branch_id join organisations o on o.id=b.org_id where s.id=$1", [serviceId])).rows[0];
    if (!sv) throw new QueueError("service_unavailable");
    if (sv.ostatus !== "approved") throw new QueueError("organisation_unavailable");
    if (priority && (!sv.priority_lane || !PRIORITY_REASONS.some((r) => r.value === priority))) throw new QueueError("priority_not_available");
    if (priority && source !== "walk_in") {
      const np = (await c.query(`select count(*)::int n from tickets where service_id=$1 and date=$2 and priority is not null and status in ${QUEUED}`, [serviceId, today()])).rows[0].n;
      if (np >= PRIORITY_CAP) throw new QueueError("priority_full");
    }
    if (source === "walk_in") {
      if (!walkInName?.trim()) throw new QueueError("walk_in_name_required");
    } else {
      if (!customerId) throw new QueueError("sign_in_required");
      const dup = await c.query(`select 1 from tickets where customer_id=$1 and service_id=$2 and status in ${ACTIVE}`, [customerId, serviceId]);
      if (dup.rowCount) throw new QueueError("already_in_queue");
      if (sv.max_waiting != null) {
        const n = (await c.query(`select count(*)::int n from tickets where service_id=$1 and date=$2 and status in ${QUEUED}`, [serviceId, today()])).rows[0].n;
        if (n >= sv.max_waiting) throw new QueueError("queue_full");
      }
    }
    const date = today();
    const seq = (await c.query(
      "insert into service_seqs(service_id,date,seq) values($1,$2,1) on conflict (service_id,date) do update set seq=service_seqs.seq+1 returning seq",
      [serviceId, date],
    )).rows[0].seq as number;
    let row;
    try {
      row = (await c.query(
        `insert into tickets(id,service_id,branch_id,customer_id,walk_in_name,date,seq,number,status,source,priority,paid_amount,pay_ref)
         values($1,$2,$3,$4,$5,$6,$7,$8,'waiting',$9,$10,$11,$12) returning *`,
        [uid(), serviceId, sv.branch_id, source === "walk_in" ? null : customerId, walkInName?.trim() || null, date, seq,
          `${sv.prefix}-${String(seq).padStart(3, "0")}`, source, priority || null, pay?.amount ?? null, pay?.ref ?? null],
      )).rows[0];
    } catch (e: any) {
      if (e?.code === "23505") throw new QueueError("already_in_queue");
      throw e;
    }
    const t = toT(row);
    await log(c, t.id, `joined:${source}`);
    await notify(c, t, "joined", `You are in the queue as ${t.number} for ${sv.name} at ${sv.bname}.`);
    await promote(c, serviceId);
    return t;
  });
}

export async function ticketView(ticketId: string, viewer?: { customerId?: string; staff?: boolean }): Promise<TicketView | null> {
  return db(async (c) => {
    const r = (await c.query(
      `select t.*, s.name sname, s.avg, b.name bname, o.name oname, k.name kname
       from tickets t join services s on s.id=t.service_id join branches b on b.id=t.branch_id
       join organisations o on o.id=b.org_id left join counters k on k.id=t.counter_id where t.id=$1`,
      [ticketId],
    )).rows[0];
    if (!r) return null;
    if (!viewer?.staff && r.customer_id !== viewer?.customerId) return null;
    const queued = r.status === "waiting" || r.status === "notified";
    // Queue order is priority first, then arrival; so "ahead" counts priority tickets plus (for non-priority) earlier arrivals.
    const ahead = queued
      ? (await c.query(
        `select count(*)::int n from tickets where service_id=$1 and date=$2 and status in ${QUEUED} and id<>$4
         and (case when $5::boolean then priority is not null and seq<$3 else priority is not null or seq<$3 end)`,
        [r.service_id, r.date, r.seq, r.id, r.priority != null],
      )).rows[0].n as number
      : null;
    const counters = Math.max((await c.query("select count(*)::int n from counters where branch_id=$1", [r.branch_id])).rows[0].n, 1);
    return {
      ticket_id: r.id, ticket_number: r.number, status: r.status,
      queue_position: ahead == null ? null : ahead + 1, ahead,
      est_wait_minutes: ahead == null ? null : Math.ceil((ahead * r.avg) / counters),
      service_name: r.sname, branch_name: r.bname, organisation_name: r.oname, counter_name: r.kname ?? null,
      created_at: iso(r.created_at), checked_in: !!r.checked_in_at, rated: r.rating != null, priority: r.priority ?? null,
    };
  });
}

export async function callNext(branchId: string, counterId: string, serviceId: string): Promise<Ticket> {
  return tx(async (c) => {
    const ctr = (await c.query("select * from counters where id=$1 and branch_id=$2 for update", [counterId, branchId])).rows[0];
    if (!ctr) throw new QueueError("counter_unavailable");
    const busy = await c.query("select 1 from tickets where counter_id=$1 and status in ('called','serving')", [counterId]);
    if (busy.rowCount) throw new QueueError("counter_busy");
    const next = (await c.query(
      `select * from tickets where service_id=$1 and branch_id=$2 and date=$3 and status in ${QUEUED}
       order by (priority is not null) desc, seq limit 1 for update skip locked`,
      [serviceId, branchId, today()],
    )).rows[0];
    if (!next) throw new QueueError("queue_empty");
    const t = toT((await c.query("update tickets set status='called', counter_id=$2, called_at=now() where id=$1 returning *", [next.id, counterId])).rows[0]);
    await log(c, t.id, "called");
    await notify(c, t, "called", `${t.number} — it is your turn. Please go to ${ctr.name} now.`);
    await promote(c, serviceId);
    return t;
  });
}

export async function ticketAction(ticketId: string, action: TicketAction, actor: { customerId?: string; staff?: boolean }): Promise<Ticket> {
  return tx(async (c) => {
    const row = (await c.query("select * from tickets where id=$1 for update", [ticketId])).rows[0];
    if (!row) throw new QueueError("ticket_not_found");
    const t = toT(row);
    const queued = t.status === "waiting" || t.status === "notified";
    let next: TicketStatus | undefined;
    if (action === "cancel" && t.customerId && t.customerId === actor.customerId && queued) next = "cancelled";
    else if (!actor.staff) throw new QueueError("not_authorised");
    else if (action === "serving" && t.status === "called") next = "serving";
    else if (action === "served" && t.status === "serving") next = "served";
    else if (action === "skip" && ["called", "waiting", "notified"].includes(t.status)) next = "skipped";
    else if (action === "no_show" && t.status === "called") next = "no_show";
    else if (action === "recall" && ["skipped", "no_show"].includes(t.status)) next = "waiting";
    else if (action === "cancel") next = "cancelled";
    if (!next) throw new QueueError(`invalid_transition: ${t.status} -> ${action}`);
    const upd = (await c.query(
      `update tickets set status=$2::text,
         serving_at = case when $2::text='serving' then now() else serving_at end,
         finished_at = case when $2::text in ('served','skipped','no_show','cancelled') then now() else finished_at end,
         counter_id = case when $2::text in ('waiting','skipped','no_show','cancelled') then null else counter_id end
       where id=$1 returning *`,
      [ticketId, next],
    )).rows[0];
    const out = toT(upd);
    await log(c, t.id, action);
    if (next === "served") await notify(c, out, "served", `Thank you. ${t.number} is complete. Tell us how it went.`);
    if (next === "cancelled") await notify(c, out, "cancelled", `${t.number} was cancelled.`);
    await promote(c, t.serviceId);
    return out;
  });
}

export async function staffBoard(branchId: string): Promise<StaffBoard | null> {
  const head = await db(async (c) =>
    (await c.query("select b.name bname, o.name oname from branches b join organisations o on o.id=b.org_id where b.id=$1", [branchId])).rows[0]);
  if (!head) return null;
  const [todays, svcs, ctrs] = await db((c) => Promise.all([
    c.query("select t.*, k.name kname from tickets t left join counters k on k.id=t.counter_id where t.branch_id=$1 and t.date=$2 order by t.seq", [branchId, today()]),
    c.query("select * from services where branch_id=$1 order by name", [branchId]),
    c.query("select * from counters where branch_id=$1 order by name", [branchId]),
  ]));
  const rows = todays.rows;
  const queued = (r: any) => r.status === "waiting" || r.status === "notified";
  const served = rows.filter((r) => r.status === "served");
  const waits = served.filter((r) => r.serving_at).map((r) => (ms(r.serving_at)! - ms(r.created_at)!) / 60000);
  const tickets: StaffTicket[] = rows
    .filter((r) => ["waiting", "notified", "called", "serving", "skipped", "no_show"].includes(r.status))
    .map((r) => ({
      id: r.id, ticket_number: r.number, status: r.status, name: r.walk_in_name ?? "Customer (app)", source: r.source,
      checked_in: !!r.checked_in_at, counter_name: r.kname ?? null, created_at: iso(r.created_at), priority: r.priority ?? null,
    }));
  const counters = await Promise.all(ctrs.rows.map(async (k) => {
    const active = rows.find((r) => r.counter_id === k.id && ["called", "serving"].includes(r.status));
    return { id: k.id as string, name: k.name as string, active: active ? await ticketView(active.id, { staff: true }) : null };
  }));
  return {
    branch_name: head.bname, organisation_name: head.oname, counters,
    services: svcs.rows.map((x) => ({ id: x.id, name: x.name, prefix: x.prefix, waiting: rows.filter((r) => r.service_id === x.id && queued(r)).length })),
    tickets,
    stats: {
      waiting: rows.filter(queued).length, served_today: served.length,
      avg_wait_minutes: waits.length ? Math.round(waits.reduce((a, v) => a + v, 0) / waits.length) : null,
    },
  };
}

export async function listBranchesForStaff() {
  return db(async (c) =>
    (await c.query("select b.id, b.org_id, o.name || ' — ' || b.name as name from branches b join organisations o on o.id=b.org_id order by o.name, b.name")).rows as { id: string; org_id: string; name: string }[]);
}

export async function registerOrganisation(input: { name: string; industry: Industry; city: string; state: string; street: string }) {
  return tx(async (c) => {
    const orgId = uid();
    await c.query("insert into organisations(id,name,industry,status,plan) values($1,$2,$3,'pending','pilot')", [orgId, input.name, input.industry]);
    await c.query("insert into branches(id,org_id,name,state,city,street,open_at,close_at,days) values($1,$2,'Main branch',$3,$4,$5,'08:00','17:00','{1,2,3,4,5}')",
      [uid(), orgId, input.state, input.city, input.street]);
    await audit(c, `Organisation registered: ${input.name} (pending review)`);
    return orgId;
  });
}

export async function myTickets(customerId: string): Promise<TicketView[]> {
  const ids = await db(async (c) => (await c.query("select id from tickets where customer_id=$1 order by created_at desc limit 50", [customerId])).rows);
  const views = await Promise.all(ids.map((r) => ticketView(r.id, { customerId })));
  return views.filter((v): v is TicketView => !!v);
}

// ───────────── customer extras ─────────────
export async function checkIn(ticketId: string, customerId?: string) {
  return tx(async (c) => {
    const r = (await c.query("select * from tickets where id=$1 for update", [ticketId])).rows[0];
    if (!r || !customerId || r.customer_id !== customerId) throw new QueueError("ticket_not_found");
    if (!["waiting", "notified", "called", "serving"].includes(r.status)) throw new QueueError("not_waiting");
    await c.query("update tickets set checked_in_at = coalesce(checked_in_at, now()) where id=$1", [ticketId]);
    await log(c, ticketId, "checked_in");
  });
}

export async function submitFeedback(ticketId: string, customerId: string | undefined, rating: number, comment: string) {
  return tx(async (c) => {
    const r = (await c.query("select * from tickets where id=$1 for update", [ticketId])).rows[0];
    if (!r || !customerId || r.customer_id !== customerId) throw new QueueError("ticket_not_found");
    if (r.status !== "served" || !Number.isInteger(rating) || rating < 1 || rating > 5) throw new QueueError("invalid_input");
    await c.query("update tickets set rating=$2, comment=$3 where id=$1", [ticketId, rating, comment.trim().slice(0, 500) || null]);
    await log(c, ticketId, "feedback");
  });
}

export async function listNotifications(customerId: string): Promise<Notification[]> {
  return db(async (c) =>
    (await c.query("select * from notifications where customer_id=$1 order by at desc limit 50", [customerId])).rows.map((n) => ({
      id: n.id, ticket_id: n.ticket_id, text: n.text, kind: n.kind, at: iso(n.at), read: n.read,
    })));
}
export async function unreadCount(customerId: string): Promise<number> {
  return db(async (c) => (await c.query("select count(*)::int n from notifications where customer_id=$1 and not read", [customerId])).rows[0].n);
}
export async function markNotificationsRead(customerId: string) {
  await db((c) => c.query("update notifications set read=true where customer_id=$1 and not read", [customerId]));
}

// ───────────── organisation management ─────────────
const orgRow = (o: any): OrgSummary => ({
  id: o.id, name: o.name, industry: o.industry, status: o.status, plan: o.plan, branches: o.branches, created_at: iso(o.created_at),
});
const ORG_SQL = "select o.*, (select count(*)::int from branches b where b.org_id=o.id) branches from organisations o";

export async function listOrganisations(): Promise<OrgSummary[]> {
  return db(async (c) => (await c.query(`${ORG_SQL} order by o.created_at desc`)).rows.map(orgRow));
}
export async function getOrganisation(orgId: string): Promise<OrgSummary | null> {
  return db(async (c) => {
    const r = (await c.query(`${ORG_SQL} where o.id=$1`, [orgId])).rows[0];
    return r ? orgRow(r) : null;
  });
}

async function branchAdmins(c: Db, where: string, param: string): Promise<(BranchAdmin & { orgId: string })[]> {
  const bs = (await c.query(`select * from branches where ${where} order by name`, [param])).rows;
  if (!bs.length) return [];
  const ids = bs.map((b) => b.id);
  const [sv, ct] = await Promise.all([
    c.query("select * from services where branch_id = any($1) order by name", [ids]),
    c.query("select * from counters where branch_id = any($1) order by name", [ids]),
  ]);
  return bs.map((b) => ({
    id: b.id, orgId: b.org_id, name: b.name, state: b.state, city: b.city, lga: b.lga ?? null, neighbourhood: b.neighbourhood ?? null,
    street: b.street, postcode: b.postcode ?? null, lat: b.lat ?? null, lng: b.lng ?? null, phone: null,
    open: b.open_at, close: b.close_at, days: b.days,
    services: sv.rows.filter((x) => x.branch_id === b.id).map((x) => ({ id: x.id, name: x.name, prefix: x.prefix, avg: x.avg, active: !x.hidden, max_waiting: x.max_waiting ?? null, priority_lane: !!x.priority_lane, fee: x.fee ?? null })),
    counters: ct.rows.filter((x) => x.branch_id === b.id).map((x) => ({ id: x.id, name: x.name })),
  }));
}
export async function listOrgBranches(orgId: string): Promise<BranchAdmin[]> {
  return db((c) => branchAdmins(c, "org_id=$1", orgId));
}
export async function getBranchAdmin(branchId: string): Promise<(BranchAdmin & { orgId: string }) | null> {
  return db(async (c) => (await branchAdmins(c, "id=$1", branchId))[0] ?? null);
}

const bparams = (i: BranchInput) => [
  i.name.trim(), i.state.trim(), i.city.trim(), i.lga?.trim() || null, i.neighbourhood?.trim() || null, i.street.trim(),
  i.postcode || null, i.lat ?? null, i.lng ?? null, i.open, i.close, i.days,
];
export async function addBranch(orgId: string, i: BranchInput) {
  return tx(async (c) => {
    if (!(await c.query("select 1 from organisations where id=$1", [orgId])).rowCount) throw new QueueError("not_found");
    validBranch(i);
    const id = uid();
    await c.query(
      "insert into branches(id,org_id,name,state,city,lga,neighbourhood,street,postcode,lat,lng,open_at,close_at,days) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",
      [id, orgId, ...bparams(i)]);
    await c.query("insert into counters(id,branch_id,name) values($1,$2,'Counter 1')", [uid(), id]);
    await audit(c, `Branch added: ${i.name.trim()}`);
    return id;
  });
}
export async function updateBranch(branchId: string, i: BranchInput) {
  return tx(async (c) => {
    if (!(await c.query("select 1 from branches where id=$1", [branchId])).rowCount) throw new QueueError("not_found");
    validBranch(i);
    await c.query(
      `update branches set name=$2,state=$3,city=$4,lga=$5,neighbourhood=$6,street=$7,postcode=$8,lat=$9,lng=$10,open_at=$11,close_at=$12,days=$13 where id=$1`,
      [branchId, ...bparams(i)]);
    await audit(c, `Branch updated: ${i.name.trim()}`);
  });
}
export async function addService(branchId: string, name: string, prefix: string, avg: number) {
  return tx(async (c) => {
    if (!(await c.query("select 1 from branches where id=$1", [branchId])).rowCount) throw new QueueError("not_found");
    const p = prefix.trim().toUpperCase();
    if (!name.trim() || !/^[A-Z]$/.test(p) || !Number.isInteger(avg) || avg < 1 || avg > 240) throw new QueueError("invalid_input");
    if ((await c.query("select 1 from services where branch_id=$1 and prefix=$2", [branchId, p])).rowCount) throw new QueueError("invalid_input");
    await c.query("insert into services(id,branch_id,name,prefix,avg) values($1,$2,$3,$4,$5)", [uid(), branchId, name.trim(), p, avg]);
  });
}
export async function setPriorityLane(serviceId: string, on: boolean) {
  await db(async (c) => {
    if (!(await c.query("update services set priority_lane=$2 where id=$1", [serviceId, on])).rowCount) throw new QueueError("not_found");
  });
}
/** Staff verify a customer's claim: grant a reason, or clear it (null) to send them back to their arrival position. */
export async function setTicketPriority(ticketId: string, reason: string | null) {
  if (reason && !PRIORITY_REASONS.some((r) => r.value === reason)) throw new QueueError("invalid_input");
  await tx(async (c) => {
    const t = (await c.query(`select * from tickets where id=$1 and status in ${QUEUED} for update`, [ticketId])).rows[0];
    if (!t) throw new QueueError("not_waiting");
    await c.query("update tickets set priority=$2 where id=$1", [ticketId, reason]);
    await log(c, ticketId, reason ? `priority:${reason}` : "priority:cleared");
    await promote(c, t.service_id);
  });
}
export async function submitSupport(i: SupportInput) {
  const message = i.message.trim();
  if (message.length < 10) throw new QueueError("message_too_short");
  await db((c) => c.query("insert into support_requests(id,message,contact,ticket_ref) values($1,$2,$3,$4)",
    [uid(), message.slice(0, 1000), i.contact?.trim().slice(0, 120) || null, i.ticketRef?.trim().slice(0, 20) || null]));
}
export async function listSupport(): Promise<SupportRequest[]> {
  return db(async (c) => (await c.query("select * from support_requests order by resolved, created_at desc limit 100")).rows.map((r) => ({
    id: r.id, message: r.message, contact: r.contact, ticket_ref: r.ticket_ref, created_at: iso(r.created_at), resolved: r.resolved,
  })));
}
export async function setSupportResolved(supportId: string, resolved: boolean) {
  await db(async (c) => {
    if (!(await c.query("update support_requests set resolved=$2 where id=$1", [supportId, resolved])).rowCount) throw new QueueError("not_found");
  });
}
export async function getBilling(orgId: string): Promise<BillingInfo> {
  return db(async (c) => {
    const r = (await c.query("select plan, billing_status, renews_at, stripe_customer from organisations where id=$1", [orgId])).rows[0];
    if (!r) throw new QueueError("not_found");
    return { plan: r.plan, status: r.billing_status, renews_at: r.renews_at ? iso(r.renews_at) : null, has_customer: !!r.stripe_customer };
  });
}
export async function setBilling(orgId: string, p: BillingPatch) {
  await tx(async (c) => {
    const sets: string[] = []; const vals: unknown[] = [orgId];
    const add = (col: string, v: unknown) => { vals.push(v); sets.push(`${col}=$${vals.length}`); };
    if (p.plan) add("plan", p.plan);
    if (p.status) add("billing_status", p.status);
    if (p.customerId !== undefined) add("stripe_customer", p.customerId);
    if (p.subscriptionId !== undefined) add("stripe_subscription", p.subscriptionId);
    if (p.renewsAt !== undefined) add("renews_at", p.renewsAt);
    if (!sets.length) return;
    const r = (await c.query(`update organisations set ${sets.join(", ")} where id=$1 returning name, plan, billing_status`, vals)).rows[0];
    if (!r) throw new QueueError("not_found");
    await audit(c, `${r.name} billing: ${r.billing_status}, plan ${r.plan}`);
  });
}
export async function findOrgByStripe(customerId?: string, subscriptionId?: string): Promise<string | null> {
  if (!customerId && !subscriptionId) return null;
  return db(async (c) => (await c.query(
    "select id from organisations where ($1::text is not null and stripe_subscription=$1) or ($2::text is not null and stripe_customer=$2) limit 1",
    [subscriptionId ?? null, customerId ?? null],
  )).rows[0]?.id ?? null);
}
/** True the first time an event id is seen, so a re-delivered webhook is applied once. */
export async function recordBillingEvent(eventId: string): Promise<boolean> {
  return db(async (c) => ((await c.query("insert into billing_events(id) values($1) on conflict do nothing", [eventId])).rowCount ?? 0) > 0);
}
export async function getBillingCustomer(orgId: string): Promise<string | null> {
  return db(async (c) => (await c.query("select stripe_customer from organisations where id=$1", [orgId])).rows[0]?.stripe_customer ?? null);
}
export async function getConnect(orgId: string): Promise<ConnectInfo> {
  return db(async (c) => {
    const r = (await c.query("select stripe_account, connect_ready from organisations where id=$1", [orgId])).rows[0];
    if (!r) throw new QueueError("not_found");
    return { has_account: !!r.stripe_account, ready: !!r.connect_ready };
  });
}
export async function getConnectAccount(orgId: string): Promise<string | null> {
  return db(async (c) => (await c.query("select stripe_account from organisations where id=$1", [orgId])).rows[0]?.stripe_account ?? null);
}
export async function setConnect(orgId: string, p: { accountId?: string; ready?: boolean }) {
  await tx(async (c) => {
    const sets: string[] = []; const vals: unknown[] = [orgId];
    if (p.accountId !== undefined) { vals.push(p.accountId); sets.push(`stripe_account=$${vals.length}`); }
    if (p.ready !== undefined) { vals.push(p.ready); sets.push(`connect_ready=$${vals.length}`); }
    if (!sets.length) return;
    const r = (await c.query(`update organisations set ${sets.join(", ")} where id=$1 returning name, connect_ready`, vals)).rows[0];
    if (!r) throw new QueueError("not_found");
    await audit(c, `${r.name} payouts ${r.connect_ready ? "ready" : "set up in progress"}`);
  });
}
export async function findOrgByAccount(accountId: string): Promise<string | null> {
  return db(async (c) => (await c.query("select id from organisations where stripe_account=$1", [accountId])).rows[0]?.id ?? null);
}
export async function setServiceFee(serviceId: string, fee: number | null) {
  if (fee != null && (!Number.isInteger(fee) || fee < 100 || fee > 10_000_000)) throw new QueueError("invalid_input");
  await db(async (c) => {
    if (!(await c.query("update services set fee=$2 where id=$1", [serviceId, fee])).rowCount) throw new QueueError("not_found");
  });
}
export async function serviceFeeInfo(serviceId: string): Promise<{ fee: number | null; orgId: string; serviceName: string; orgName: string; branchId: string } | null> {
  return db(async (c) => {
    const r = (await c.query("select s.fee, s.name sname, s.branch_id, o.id oid, o.name oname from services s join branches b on b.id=s.branch_id join organisations o on o.id=b.org_id where s.id=$1", [serviceId])).rows[0];
    return r ? { fee: r.fee ?? null, orgId: r.oid, serviceName: r.sname, orgName: r.oname, branchId: r.branch_id } : null;
  });
}
export async function ticketByPayRef(ref: string): Promise<string | null> {
  return db(async (c) => (await c.query("select id from tickets where pay_ref=$1", [ref])).rows[0]?.id ?? null);
}
export async function forgetBillingEvent(eventId: string) {
  await db((c) => c.query("delete from billing_events where id=$1", [eventId]));
}
export async function setQueueLimit(serviceId: string, limit: number | null) {
  if (limit != null && (!Number.isInteger(limit) || limit < 1 || limit > 5000)) throw new QueueError("invalid_input");
  await db(async (c) => {
    if (!(await c.query("update services set max_waiting=$2 where id=$1", [serviceId, limit])).rowCount) throw new QueueError("not_found");
  });
}
export async function setServiceActive(serviceId: string, active: boolean) {
  await db(async (c) => {
    const r = await c.query("update services set hidden=$2 where id=$1", [serviceId, !active]);
    if (!r.rowCount) throw new QueueError("not_found");
  });
}
export async function addCounter(branchId: string, name: string) {
  await db(async (c) => {
    if (!name.trim() || !(await c.query("select 1 from branches where id=$1", [branchId])).rowCount) throw new QueueError("invalid_input");
    await c.query("insert into counters(id,branch_id,name) values($1,$2,$3)", [uid(), branchId, name.trim()]);
  });
}

// ───────────── analytics & platform admin ─────────────
export async function analytics(scope: { orgId?: string; branchId?: string }, days = 7): Promise<Analytics> {
  return db(async (c) => {
    const cutoff = new Date(Date.now() - days * 86400000).toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
    const p = [scope.branchId ?? null, scope.orgId ?? null];
    const [t, s] = await Promise.all([
      c.query(
        `select t.* from tickets t join branches b on b.id=t.branch_id
         where ($1::text is null or b.id=$1) and ($2::text is null or b.org_id=$2) and t.date >= $3`, [...p, cutoff]),
      c.query(
        `select s.* from services s join branches b on b.id=s.branch_id
         where ($1::text is null or b.id=$1) and ($2::text is null or b.org_id=$2)`, p),
    ]);
    return computeAnalytics(
      t.rows.map(toT),
      s.rows.map((x) => ({ id: x.id, branchId: x.branch_id, name: x.name, prefix: x.prefix, avg: x.avg, hidden: x.hidden })),
      days,
    );
  });
}

export async function setOrgStatus(orgId: string, status: OrgStatus) {
  await tx(async (c) => {
    const r = (await c.query("update organisations set status=$2 where id=$1 returning name", [orgId, status])).rows[0];
    if (!r) throw new QueueError("not_found");
    await audit(c, `${r.name} marked ${status}`);
  });
}
export async function setOrgPlan(orgId: string, plan: Plan) {
  await tx(async (c) => {
    const r = (await c.query("update organisations set plan=$2 where id=$1 returning name", [orgId, plan])).rows[0];
    if (!r) throw new QueueError("not_found");
    await audit(c, `${r.name} plan set to ${plan}`);
  });
}
export async function platformStats() {
  const week = await analytics({}, 7);
  return db(async (c) => {
    const r = (await c.query(
      `select (select count(*)::int from organisations where status='approved') organisations,
              (select count(*)::int from organisations where status='pending') pending,
              (select count(*)::int from branches) branches,
              (select count(*)::int from tickets where not sample and date=$1) tickets_today,
              (select count(*)::int from events) events`, [today()])).rows[0];
    return { ...r, tickets_week: week.totals.tickets } as {
      organisations: number; pending: number; branches: number; tickets_today: number; tickets_week: number; events: number;
    };
  });
}
export async function recentAudit(limit = 25) {
  return db(async (c) => {
    const [a, e] = await Promise.all([
      c.query("select at, text from audit order by at desc limit $1", [limit]),
      c.query("select e.at, t.number, e.event from events e left join tickets t on t.id=e.ticket_id order by e.at desc limit $1", [limit]),
    ]);
    return [
      ...a.rows.map((x) => ({ at: iso(x.at), text: x.text as string })),
      ...e.rows.map((x) => ({ at: iso(x.at), text: `${x.number ?? "ticket"} — ${String(x.event).replace(":", " via ")}` })),
    ].sort((x, y) => y.at.localeCompare(x.at)).slice(0, limit);
  });
}
