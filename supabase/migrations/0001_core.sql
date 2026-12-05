-- QueueLess core schema (MVP slice): orgs, branches, services, counters, tickets,
-- atomic queue functions and row level security.
-- Distance uses a haversine function so it runs on any Postgres; swap in PostGIS later.

create extension if not exists pgcrypto;

create type org_status    as enum ('pending', 'approved', 'suspended');
create type member_role   as enum ('org_admin', 'branch_manager', 'staff', 'registration_operator', 'analyst');
create type ticket_status as enum ('waiting', 'notified', 'called', 'serving', 'served', 'skipped', 'no_show', 'cancelled');
create type ticket_source as enum ('remote', 'qr', 'walk_in');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  phone text,
  is_platform_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text not null check (industry in ('healthcare','banking','telecom','government','education')),
  status org_status not null default 'pending',
  created_by uuid references auth.users,
  created_at timestamptz not null default now()
);

create table branches (
  id uuid primary key default gen_random_uuid(),
  organisation_id uuid not null references organisations on delete cascade,
  name text not null,
  country text not null default 'Nigeria',
  state text not null,
  city text not null,
  lga text,
  neighbourhood text,
  street_address text not null,
  postcode text,
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  phone text,
  operating_hours jsonb not null default '{"open":"08:00","close":"17:00","days":[1,2,3,4,5]}',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index branches_state_city_idx on branches (lower(state), lower(city));
create index branches_lga_idx on branches (lower(lga));
create index branches_postcode_idx on branches (postcode);

create table organisation_members (
  organisation_id uuid not null references organisations on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role member_role not null,
  branch_id uuid references branches on delete cascade,
  primary key (organisation_id, user_id)
);
create index org_members_user_idx on organisation_members (user_id);

create table services (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches on delete cascade,
  name text not null,
  prefix text not null default 'A' check (prefix ~ '^[A-Z]$'),
  avg_service_minutes int not null default 10 check (avg_service_minutes between 1 and 240),
  is_active boolean not null default true
);
create index services_branch_idx on services (branch_id);

create table service_counters (
  id uuid primary key default gen_random_uuid(),
  branch_id uuid not null references branches on delete cascade,
  name text not null,
  is_active boolean not null default true
);

create table staff_assignments (
  counter_id uuid not null references service_counters on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  primary key (counter_id, user_id)
);

-- one row per service per day: gives gap-free ticket numbers under concurrency
create table service_daily_counters (
  service_id uuid not null references services on delete cascade,
  queue_date date not null,
  last_seq int not null default 0,
  primary key (service_id, queue_date)
);

create table queue_tickets (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references services,
  branch_id uuid not null references branches,
  customer_id uuid references auth.users,
  walk_in_name text,
  walk_in_phone text,
  queue_date date not null default current_date,
  seq int not null,
  ticket_number text not null,
  status ticket_status not null default 'waiting',
  source ticket_source not null,
  counter_id uuid references service_counters,
  created_at timestamptz not null default now(),
  called_at timestamptz,
  serving_at timestamptz,
  finished_at timestamptz,
  unique (service_id, queue_date, seq)
);
create index tickets_queue_idx on queue_tickets (service_id, queue_date, status, seq);
create index tickets_customer_idx on queue_tickets (customer_id, created_at desc);
-- a customer may hold only one active ticket per service
create unique index one_active_ticket_per_customer_service
  on queue_tickets (customer_id, service_id)
  where customer_id is not null and status in ('waiting','notified','called','serving');

create table queue_events (
  id bigserial primary key,
  ticket_id uuid not null references queue_tickets on delete cascade,
  event text not null,
  actor uuid,
  created_at timestamptz not null default now()
);
create index queue_events_ticket_idx on queue_events (ticket_id, id);

-- ───────────── helpers ─────────────
create function haversine_km(lat1 double precision, lon1 double precision, lat2 double precision, lon2 double precision)
returns double precision language sql immutable as $$
  select 6371 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)))
$$;

-- is the caller staff-level for this branch? (org_admin / manager anywhere in org, staff for their branch)
create function can_operate_branch(p_branch uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from branches b
    join organisation_members m on m.organisation_id = b.organisation_id
    where b.id = p_branch and m.user_id = auth.uid()
      and m.role in ('org_admin','branch_manager','staff','registration_operator')
      and (m.branch_id is null or m.branch_id = b.id)
  ) or exists (select 1 from profiles where id = auth.uid() and is_platform_admin);
$$;

create function can_manage_org(p_org uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from organisation_members
                 where organisation_id = p_org and user_id = auth.uid() and role = 'org_admin')
      or exists (select 1 from profiles where id = auth.uid() and is_platform_admin);
$$;

create function log_event(p_ticket uuid, p_event text) returns void
language sql security definer set search_path = public as $$
  insert into queue_events (ticket_id, event, actor) values (p_ticket, p_event, auth.uid());
$$;

-- ───────────── queue functions ─────────────
-- Join a queue. Customers join themselves; walk-ins require branch staff.
create function join_queue(p_service uuid, p_source ticket_source default 'remote',
                           p_walk_in_name text default null, p_walk_in_phone text default null)
returns queue_tickets language plpgsql security definer set search_path = public as $$
declare
  s services; b branches; o organisations; t queue_tickets; n int;
begin
  select * into s from services where id = p_service and is_active;
  if not found then raise exception 'service_unavailable'; end if;
  select * into b from branches where id = s.branch_id and is_active;
  if not found then raise exception 'branch_unavailable'; end if;
  select * into o from organisations where id = b.organisation_id and status = 'approved';
  if not found then raise exception 'organisation_unavailable'; end if;

  if p_source = 'walk_in' then
    if not can_operate_branch(b.id) then raise exception 'not_authorised'; end if;
    if coalesce(trim(p_walk_in_name), '') = '' then raise exception 'walk_in_name_required'; end if;
  elsif auth.uid() is null then
    raise exception 'sign_in_required';
  end if;

  insert into service_daily_counters (service_id, queue_date, last_seq)
  values (s.id, current_date, 1)
  on conflict (service_id, queue_date)
  do update set last_seq = service_daily_counters.last_seq + 1
  returning last_seq into n;

  begin
    insert into queue_tickets (service_id, branch_id, customer_id, walk_in_name, walk_in_phone, seq, ticket_number, source)
    values (s.id, b.id,
            case when p_source = 'walk_in' then null else auth.uid() end,
            nullif(trim(p_walk_in_name), ''), nullif(trim(p_walk_in_phone), ''),
            n, s.prefix || '-' || lpad(n::text, 3, '0'), p_source)
    returning * into t;
  exception when unique_violation then
    raise exception 'already_in_queue';
  end;
  perform log_event(t.id, 'joined:' || p_source);
  return t;
end $$;

-- Call the next waiting ticket for a service at a counter. Skips locked rows so two counters never take the same ticket.
create function call_next(p_counter uuid, p_service uuid)
returns queue_tickets language plpgsql security definer set search_path = public as $$
declare
  c service_counters; s services; t queue_tickets;
begin
  select * into c from service_counters where id = p_counter and is_active;
  if not found then raise exception 'counter_unavailable'; end if;
  select * into s from services where id = p_service and branch_id = c.branch_id;
  if not found then raise exception 'service_not_at_branch'; end if;
  if not can_operate_branch(c.branch_id) then raise exception 'not_authorised'; end if;
  if exists (select 1 from queue_tickets where counter_id = c.id and status in ('called','serving')) then
    raise exception 'counter_busy';
  end if;

  select * into t from queue_tickets
   where service_id = s.id and queue_date = current_date and status in ('waiting','notified')
   order by seq limit 1 for update skip locked;
  if not found then raise exception 'queue_empty'; end if;

  update queue_tickets set status = 'called', called_at = now(), counter_id = c.id
   where id = t.id returning * into t;
  perform log_event(t.id, 'called');
  return t;
end $$;

-- Move a ticket through its lifecycle. Customers may only cancel their own waiting ticket.
create function ticket_action(p_ticket uuid, p_action text)
returns queue_tickets language plpgsql security definer set search_path = public as $$
declare
  t queue_tickets; new_status ticket_status;
begin
  select * into t from queue_tickets where id = p_ticket for update;
  if not found then raise exception 'ticket_not_found'; end if;

  if p_action = 'cancel' and t.customer_id = auth.uid() and t.status in ('waiting','notified') then
    new_status := 'cancelled';
  elsif not can_operate_branch(t.branch_id) then
    raise exception 'not_authorised';
  elsif p_action = 'serving'  and t.status = 'called'                       then new_status := 'serving';
  elsif p_action = 'served'   and t.status = 'serving'                      then new_status := 'served';
  elsif p_action = 'skip'     and t.status in ('called','waiting','notified') then new_status := 'skipped';
  elsif p_action = 'no_show'  and t.status = 'called'                       then new_status := 'no_show';
  elsif p_action = 'recall'   and t.status in ('skipped','no_show')         then new_status := 'waiting';
  elsif p_action = 'cancel'                                                 then new_status := 'cancelled';
  else raise exception 'invalid_transition: % -> %', t.status, p_action;
  end if;

  update queue_tickets set
    status = new_status,
    serving_at = case when new_status = 'serving' then now() else serving_at end,
    finished_at = case when new_status in ('served','skipped','no_show','cancelled') then now() else finished_at end,
    counter_id = case when new_status in ('waiting','skipped','no_show','cancelled') then null else counter_id end
  where id = t.id returning * into t;
  perform log_event(t.id, p_action);
  return t;
end $$;

-- Position, people ahead and wait estimate for one ticket.
-- estimate = ahead * average service minutes / active counters (indicative, not a guarantee).
create function get_ticket_status(p_ticket uuid)
returns table (ticket_id uuid, ticket_number text, status ticket_status, queue_position int, ahead int,
               est_wait_minutes int, service_name text, branch_name text, organisation_name text,
               counter_name text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select t.id, t.ticket_number, t.status,
         case when t.status in ('waiting','notified') then a.ahead + 1 end,
         case when t.status in ('waiting','notified') then a.ahead end,
         case when t.status in ('waiting','notified')
              then ceil(a.ahead::numeric * s.avg_service_minutes / greatest(cn.n, 1))::int end,
         s.name, b.name, o.name, c.name, t.created_at
  from queue_tickets t
  join services s on s.id = t.service_id
  join branches b on b.id = t.branch_id
  join organisations o on o.id = b.organisation_id
  left join service_counters c on c.id = t.counter_id
  cross join lateral (select count(*)::int as ahead from queue_tickets x
      where x.service_id = t.service_id and x.queue_date = t.queue_date
        and x.status in ('waiting','notified') and x.seq < t.seq) a
  cross join lateral (select count(*)::int as n from service_counters
      where branch_id = t.branch_id and is_active) cn
  where t.id = p_ticket
    and (t.customer_id = auth.uid() or can_operate_branch(t.branch_id));
$$;

-- Discovery. Any filter may be null. GPS is optional; without it distance is null.
create function nearby_branches(p_lat double precision default null, p_lng double precision default null,
                                p_radius_km double precision default 25,
                                p_state text default null, p_city text default null, p_lga text default null,
                                p_postcode text default null, p_query text default null, p_industry text default null)
returns table (branch_id uuid, branch_name text, organisation_name text, industry text, street_address text,
               city text, state text, lga text, postcode text, distance_km double precision,
               waiting int, est_wait_minutes int, is_open boolean)
language sql stable security definer set search_path = public as $$
  select * from (
    select b.id, b.name, o.name, o.industry, b.street_address, b.city, b.state, b.lga, b.postcode,
           case when p_lat is not null and b.latitude is not null
                then round(haversine_km(p_lat, p_lng, b.latitude, b.longitude)::numeric, 1)::double precision end as d,
           w.n,
           ceil(w.n::numeric * coalesce(av.m, 10) / greatest(cn.n, 1))::int,
           (to_char(now() at time zone 'Africa/Lagos', 'HH24:MI') between b.operating_hours->>'open' and b.operating_hours->>'close')
             and (extract(isodow from now() at time zone 'Africa/Lagos')::int in
                  (select jsonb_array_elements_text(b.operating_hours->'days')::int))
    from branches b
    join organisations o on o.id = b.organisation_id and o.status = 'approved'
    cross join lateral (select count(*)::int n from queue_tickets t
        where t.branch_id = b.id and t.queue_date = current_date and t.status in ('waiting','notified')) w
    cross join lateral (select avg(avg_service_minutes) m from services where branch_id = b.id and is_active) av
    cross join lateral (select count(*)::int n from service_counters where branch_id = b.id and is_active) cn
    where b.is_active
      and (p_state    is null or lower(b.state) = lower(p_state))
      and (p_city     is null or lower(b.city)  = lower(p_city))
      and (p_lga      is null or lower(b.lga)   = lower(p_lga))
      and (p_postcode is null or b.postcode = p_postcode)
      and (p_industry is null or o.industry = p_industry)
      and (p_query    is null or b.name ilike '%' || p_query || '%' or o.name ilike '%' || p_query || '%'
                              or b.neighbourhood ilike '%' || p_query || '%' or b.street_address ilike '%' || p_query || '%')
  ) r(branch_id, branch_name, organisation_name, industry, street_address, city, state, lga, postcode,
      distance_km, waiting, est_wait_minutes, is_open)
  where p_lat is null or distance_km is null or distance_km <= p_radius_km
  order by distance_km nulls last, branch_name;
$$;

-- ───────────── row level security ─────────────
alter table profiles              enable row level security;
alter table organisations         enable row level security;
alter table branches              enable row level security;
alter table organisation_members  enable row level security;
alter table services              enable row level security;
alter table service_counters      enable row level security;
alter table staff_assignments     enable row level security;
alter table service_daily_counters enable row level security;
alter table queue_tickets         enable row level security;
alter table queue_events          enable row level security;

create policy profiles_self on profiles for all using (id = auth.uid()) with check (id = auth.uid() and not is_platform_admin);

create policy org_read   on organisations for select using (status = 'approved' or can_manage_org(id) or created_by = auth.uid());
create policy org_insert on organisations for insert with check (created_by = auth.uid() and status = 'pending');
create policy org_update on organisations for update using (can_manage_org(id)) with check (can_manage_org(id) and status = (select status from organisations o where o.id = organisations.id));

create policy members_read on organisation_members for select using (user_id = auth.uid() or can_manage_org(organisation_id));
create policy members_manage on organisation_members for all using (can_manage_org(organisation_id)) with check (can_manage_org(organisation_id));

create policy branches_read   on branches for select using (is_active or can_manage_org(organisation_id));
create policy branches_manage on branches for all using (can_manage_org(organisation_id)) with check (can_manage_org(organisation_id));

create policy services_read   on services for select using (is_active or can_operate_branch(branch_id));
create policy services_manage on services for all using (can_operate_branch(branch_id)) with check (can_operate_branch(branch_id));

create policy counters_read   on service_counters for select using (can_operate_branch(branch_id));
create policy counters_manage on service_counters for all using (can_operate_branch(branch_id)) with check (can_operate_branch(branch_id));

create policy assignments_read on staff_assignments for select using (user_id = auth.uid());

-- tickets: customer sees their own, staff see their branch. All writes go through the functions above.
create policy tickets_customer on queue_tickets for select using (customer_id = auth.uid());
create policy tickets_staff    on queue_tickets for select using (can_operate_branch(branch_id));
create policy events_staff     on queue_events  for select using (exists (select 1 from queue_tickets t where t.id = ticket_id and can_operate_branch(t.branch_id)));

revoke all on function join_queue, call_next, ticket_action, get_ticket_status, nearby_branches from public;
grant execute on function join_queue, call_next, ticket_action, get_ticket_status to authenticated;
grant execute on function nearby_branches to anon, authenticated;
