-- QueueLess modules: check-in, feedback, notifications, audit log, analytics, organisation review.
-- Mirrors what the demo store does in src/lib/demo-store.ts.

alter table organisations add column plan text not null default 'pilot' check (plan in ('pilot','starter','growth'));
alter table queue_tickets add column checked_in_at timestamptz;
alter table queue_tickets add column rating smallint check (rating between 1 and 5);
alter table queue_tickets add column comment text check (char_length(comment) <= 500);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  ticket_id uuid references queue_tickets on delete cascade,
  kind text not null check (kind in ('joined','next','called','served','cancelled','info')),
  body text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications (user_id, created_at desc);
alter table notifications enable row level security;
create policy notifications_own on notifications for select using (user_id = auth.uid());

create table audit_logs (
  id bigserial primary key,
  actor uuid,
  action text not null,
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);
alter table audit_logs enable row level security;

create function is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_platform_admin);
$$;
create policy audit_admin on audit_logs for select using (is_platform_admin());

-- Notify the customer when a ticket is created, called, served or cancelled.
create function notify_ticket_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare label text;
begin
  if new.customer_id is null then return new; end if;
  if tg_op = 'INSERT' then
    insert into notifications (user_id, ticket_id, kind, body)
    values (new.customer_id, new.id, 'joined', 'You are in the queue as ' || new.ticket_number || '.');
  elsif new.status is distinct from old.status then
    if new.status = 'called' then
      select name into label from service_counters where id = new.counter_id;
      insert into notifications (user_id, ticket_id, kind, body)
      values (new.customer_id, new.id, 'called', new.ticket_number || ' — it is your turn. Please go to ' || coalesce(label, 'the counter') || ' now.');
    elsif new.status = 'served' then
      insert into notifications (user_id, ticket_id, kind, body)
      values (new.customer_id, new.id, 'served', 'Thank you. ' || new.ticket_number || ' is complete. Tell us how it went.');
    elsif new.status = 'cancelled' then
      insert into notifications (user_id, ticket_id, kind, body)
      values (new.customer_id, new.id, 'cancelled', new.ticket_number || ' was cancelled.');
    end if;
  end if;
  return new;
end $$;
create trigger ticket_notify after insert or update of status on queue_tickets
  for each row execute function notify_ticket_change();

create function mark_notifications_read() returns void
language sql security definer set search_path = public as $$
  update notifications set is_read = true where user_id = auth.uid() and not is_read;
$$;

-- Customer says they have arrived.
create function check_in(p_ticket uuid) returns queue_tickets
language plpgsql security definer set search_path = public as $$
declare t queue_tickets;
begin
  select * into t from queue_tickets where id = p_ticket and customer_id = auth.uid() for update;
  if not found then raise exception 'ticket_not_found'; end if;
  if t.status not in ('waiting','notified','called','serving') then raise exception 'not_waiting'; end if;
  update queue_tickets set checked_in_at = coalesce(checked_in_at, now()) where id = t.id returning * into t;
  perform log_event(t.id, 'checked_in');
  return t;
end $$;

-- Rating after being served.
create function submit_feedback(p_ticket uuid, p_rating int, p_comment text default null) returns queue_tickets
language plpgsql security definer set search_path = public as $$
declare t queue_tickets;
begin
  select * into t from queue_tickets where id = p_ticket and customer_id = auth.uid() for update;
  if not found then raise exception 'ticket_not_found'; end if;
  if t.status <> 'served' or p_rating not between 1 and 5 then raise exception 'invalid_input'; end if;
  update queue_tickets set rating = p_rating, comment = nullif(left(trim(coalesce(p_comment, '')), 500), '')
   where id = t.id returning * into t;
  perform log_event(t.id, 'feedback');
  return t;
end $$;

-- Analytics for a branch (staff-level), an organisation (admins) or the whole platform (platform admin).
create function branch_analytics(p_org uuid default null, p_branch uuid default null, p_days int default 7)
returns table (tickets int, served int, no_show int, cancelled int,
               completion_rate numeric, no_show_rate numeric,
               avg_wait_min numeric, avg_service_min numeric, avg_rating numeric, ratings int)
language plpgsql stable security definer set search_path = public as $$
begin
  if p_branch is not null then
    if not can_operate_branch(p_branch) then raise exception 'not_authorised'; end if;
  elsif p_org is not null then
    if not can_manage_org(p_org) then raise exception 'not_authorised'; end if;
  elsif not is_platform_admin() then
    raise exception 'not_authorised';
  end if;

  return query
  with t as (
    select q.* from queue_tickets q join branches b on b.id = q.branch_id
    where q.queue_date >= current_date - (p_days - 1)
      and (p_branch is null or q.branch_id = p_branch)
      and (p_org is null or b.organisation_id = p_org)
  ), done as (select * from t where status in ('served','no_show','cancelled'))
  select
    (select count(*) from t)::int,
    (select count(*) from t where status = 'served')::int,
    (select count(*) from t where status = 'no_show')::int,
    (select count(*) from t where status = 'cancelled')::int,
    round(100.0 * (select count(*) from done where status = 'served') / nullif((select count(*) from done), 0), 1),
    round(100.0 * (select count(*) from done where status = 'no_show') / nullif((select count(*) from done), 0), 1),
    round((select avg(extract(epoch from called_at - created_at)) / 60 from t where called_at is not null)::numeric, 1),
    round((select avg(extract(epoch from finished_at - serving_at)) / 60 from t where status = 'served' and serving_at is not null)::numeric, 1),
    round((select avg(rating) from t where rating is not null)::numeric, 1),
    (select count(*) from t where rating is not null)::int;
end $$;

-- Platform admin approves or suspends an organisation. Always audited.
create function review_organisation(p_org uuid, p_status org_status) returns organisations
language plpgsql security definer set search_path = public as $$
declare o organisations;
begin
  if not is_platform_admin() then raise exception 'not_authorised'; end if;
  update organisations set status = p_status where id = p_org returning * into o;
  if not found then raise exception 'not_found'; end if;
  insert into audit_logs (actor, action, detail) values (auth.uid(), 'organisation_' || p_status, jsonb_build_object('organisation', p_org, 'name', o.name));
  return o;
end $$;

revoke all on function check_in, submit_feedback, mark_notifications_read, branch_analytics, review_organisation from public;
grant execute on function check_in, submit_feedback, mark_notifications_read, branch_analytics, review_organisation to authenticated;
