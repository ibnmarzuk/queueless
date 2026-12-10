// Idempotent schema for the Neon (plain Postgres) backend. Applied once per server instance by pg-store.ts.
export const SCHEMA = `
create table if not exists organisations (
  id text primary key, name text not null, industry text not null,
  status text not null default 'pending', plan text not null default 'pilot',
  created_at timestamptz not null default now()
);
create table if not exists branches (
  id text primary key, org_id text not null references organisations(id) on delete cascade,
  name text not null, state text not null, city text not null, lga text, neighbourhood text,
  street text not null, postcode text, lat double precision, lng double precision,
  open_at text not null default '08:00', close_at text not null default '17:00',
  days int[] not null default '{1,2,3,4,5}'
);
create index if not exists branches_org on branches(org_id);
create table if not exists services (
  id text primary key, branch_id text not null references branches(id) on delete cascade,
  name text not null, prefix text not null, avg int not null default 10, hidden boolean not null default false,
  unique (branch_id, prefix)
);
create table if not exists counters (
  id text primary key, branch_id text not null references branches(id) on delete cascade, name text not null
);
create table if not exists tickets (
  id text primary key, service_id text not null references services(id) on delete cascade,
  branch_id text not null references branches(id) on delete cascade,
  customer_id text, walk_in_name text, date text not null, seq int not null, number text not null,
  status text not null, source text not null, counter_id text,
  created_at timestamptz not null default now(), called_at timestamptz, serving_at timestamptz,
  finished_at timestamptz, checked_in_at timestamptz, rating int, comment text, sample boolean not null default false,
  unique (service_id, date, seq)
);
create index if not exists tickets_queue on tickets(service_id, date, status, seq);
create index if not exists tickets_branch_date on tickets(branch_id, date);
create index if not exists tickets_customer on tickets(customer_id, created_at desc);
create unique index if not exists tickets_one_active
  on tickets(customer_id, service_id)
  where customer_id is not null and status in ('waiting','notified','called','serving');
create table if not exists service_seqs (
  service_id text not null, date text not null, seq int not null default 0, primary key (service_id, date)
);
create table if not exists events (
  id bigserial primary key, ticket_id text not null, event text not null, at timestamptz not null default now()
);
create table if not exists notifications (
  id text primary key, customer_id text not null, ticket_id text not null, kind text not null,
  text text not null, at timestamptz not null default now(), read boolean not null default false
);
create index if not exists notifications_customer on notifications(customer_id, at desc);
create table if not exists audit (
  id bigserial primary key, at timestamptz not null default now(), text text not null
);
create table if not exists users (
  id text primary key, email text not null, name text not null,
  role text not null check (role in ('staff','org','admin')),
  org_id text references organisations(id) on delete cascade,
  branch_id text references branches(id) on delete set null,
  password_hash text not null, must_change boolean not null default true, active boolean not null default true,
  failed int not null default 0, locked_until timestamptz, created_at timestamptz not null default now()
);
create unique index if not exists users_email on users(lower(email));
create table if not exists push_subscriptions (
  endpoint text primary key, customer_id text not null, p256dh text not null, auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_customer on push_subscriptions(customer_id);
create table if not exists support_requests (
  id text primary key, message text not null, contact text, ticket_ref text,
  created_at timestamptz not null default now(), resolved boolean not null default false
);
alter table organisations add column if not exists billing_status text not null default 'free';
alter table organisations add column if not exists stripe_customer text;
alter table organisations add column if not exists stripe_subscription text;
alter table organisations add column if not exists renews_at timestamptz;
create table if not exists billing_events (id text primary key, at timestamptz not null default now());
alter table organisations add column if not exists stripe_account text;
alter table organisations add column if not exists connect_ready boolean not null default false;
alter table services add column if not exists fee int;
alter table tickets add column if not exists paid_amount int;
alter table tickets add column if not exists pay_ref text;
create unique index if not exists tickets_pay_ref on tickets(pay_ref) where pay_ref is not null;
alter table services add column if not exists max_waiting int;
alter table services add column if not exists priority_lane boolean not null default false;
alter table tickets add column if not exists priority text;
`;
