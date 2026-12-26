-- Phase 4: messages that are never sent twice, web push, reminders, privacy requests and reports.
create extension if not exists pg_net;

alter table public.leads
  add column lang text check (lang ~ '^[a-z]{2}(-[A-Z][a-z]{3})?$'),
  -- The buyer asked for no more messages.
  add column messages_stopped_at timestamptz,
  -- The buyer's details were deleted at their request. The row stays so that history still adds up.
  add column erased_at timestamptz;
alter table public.tenant_settings add column buyer_reminders boolean not null default true;
grant update (buyer_reminders) on public.tenant_settings to authenticated;
-- Counts changes of day or time, so a new time is news and the same time is not.
alter table public.visits add column moves integer not null default 0;
-- Links the system sent itself. Several can work at once: when it is unclear whether one arrived, it must keep working.
alter table public.visit_confirmations add column more_hashes text[] not null default '{}';
create index visit_confirmations_more on public.visit_confirmations using gin (more_hashes);

-- Which WhatsApp number speaks for a tenant. Only the platform may set it: the access token is shared, so a tenant could otherwise speak as another.
create table public.tenant_whatsapp (
  tenant_id uuid primary key references public.tenants (id) on delete restrict,
  phone_number_id text not null unique check (phone_number_id ~ '^\d{5,30}$'),
  display_phone text not null check (display_phone ~ '^\+[1-9]\d{7,14}$'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  membership_id uuid not null,
  endpoint text not null check (length(endpoint) <= 1000 and endpoint ~ '^https?://'),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  lang text not null default 'hi-Latn',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, endpoint),
  foreign key (tenant_id, membership_id) references public.memberships (tenant_id, id) on delete restrict
);
create index push_member on public.push_subscriptions (membership_id);

/* Every message starts as a row here. The unique key stops a second row for the same news, "claim_messages" hands a row to one sender only,
   and a row whose answer was lost becomes "unsure" and waits for a person. No name, number or link is stored. */
create table public.message_outbox (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  channel text not null check (channel in ('whatsapp', 'push')),
  kind text not null,
  dedupe_key text not null,
  lead_id uuid,
  visit_id uuid,
  visit_moves integer,
  -- A follow-up's time: the reminder is dropped when it was moved.
  about_at timestamptz,
  alert_id uuid references public.alerts (id) on delete cascade,
  subscription_id uuid references public.push_subscriptions (id) on delete set null,
  status text not null default 'queued' check (status in ('queued', 'sending', 'sent', 'delivered', 'read', 'failed', 'unsure', 'cancelled')),
  attempts integer not null default 0,
  send_after timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz,
  provider_id text,
  error_code text check (length(error_code) <= 100),
  -- A person has looked at a failed or unsure message.
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, channel, dedupe_key),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id) on delete restrict,
  foreign key (tenant_id, visit_id) references public.visits (tenant_id, id) on delete restrict
);
create index outbox_due on public.message_outbox (send_after) where status in ('queued', 'sending');
create index outbox_recent on public.message_outbox (tenant_id, created_at desc) where channel = 'whatsapp';
create index outbox_provider on public.message_outbox (provider_id) where provider_id is not null;

create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  kind text not null check (kind in ('copy', 'correct', 'erase', 'stop')),
  -- Emptied when the details are deleted.
  name text check (length(name) <= 120),
  phone text check (phone ~ '^\+[1-9]\d{7,14}$'),
  message text not null default '' check (length(message) <= 500),
  status text not null default 'open' check (status in ('open', 'done', 'refused')),
  answer text not null default '' check (length(answer) <= 500),
  due_at timestamptz not null default now() + interval '30 days',
  handled_by_membership_id uuid,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, handled_by_membership_id) references public.memberships (tenant_id, id) on delete restrict
);
create unique index privacy_one_open on public.privacy_requests (tenant_id, phone, kind) where status = 'open';

do $$
declare t text;
begin
  foreach t in array array['tenant_whatsapp', 'push_subscriptions', 'message_outbox', 'privacy_requests'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t);
    execute format('create trigger keep_tenant before update on public.%I for each row execute function private.keep_tenant()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;
create policy read on public.tenant_whatsapp for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager', 'agent') or (select private.is_platform_admin()));
create policy read on public.push_subscriptions for select to authenticated using (membership_id = private.my_membership(tenant_id));
create policy read on public.message_outbox for select to authenticated using (channel = 'whatsapp' and (private.has_role(tenant_id, 'owner', 'manager')
  or exists (select 1 from public.visits v where v.id = visit_id and v.agent_membership_id = private.my_membership(tenant_id))));
create policy read on public.privacy_requests for select to authenticated using (private.has_role(tenant_id, 'owner'));

-- ---------------------------------------------------------------- helpers
-- Nobody's phone rings between 9 at night and 8 in the morning for something that can wait.
create function private.decent_time(p_tenant uuid, p_at timestamptz) returns timestamptz language plpgsql stable security definer set search_path = '' as $$
declare v_zone text := private.tenant_zone(p_tenant); v timestamp := p_at at time zone v_zone;
begin
  if extract(hour from v) < 8 then return (v::date + time '08:00') at time zone v_zone; end if;
  if extract(hour from v) >= 21 then return (v::date + 1 + time '08:00') at time zone v_zone; end if;
  return p_at;
end $$;

create function private.visit_start(p_visit public.visits) returns timestamptz language sql stable security definer set search_path = '' as $$
  select (p_visit.visit_date + s.starts_at) at time zone private.tenant_zone(p_visit.tenant_id) from public.visit_slots s where s.id = p_visit.slot_id;
$$;

create function private.message_buyer(p_visit public.visits, p_kind text, p_key text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if not exists (select 1 from public.tenant_whatsapp w where w.tenant_id = p_visit.tenant_id and w.is_active)
     or exists (select 1 from public.leads l where l.id = p_visit.lead_id and (l.messages_stopped_at is not null or l.erased_at is not null)) then return null; end if;
  -- A message the buyer did not just ask staff for needs their recorded consent.
  if p_kind <> 'visit_confirm' and not exists (select 1 from public.consents c where c.lead_id = p_visit.lead_id and c.kind = 'visit_contact') then return null; end if;
  insert into public.message_outbox (tenant_id, channel, kind, dedupe_key, lead_id, visit_id, visit_moves, expires_at)
    values (p_visit.tenant_id, 'whatsapp', p_kind, p_kind || ':' || p_key, p_visit.lead_id, p_visit.id, p_visit.moves, greatest(private.visit_start(p_visit), now() + interval '1 hour'))
    on conflict (tenant_id, channel, dedupe_key) do nothing returning id into v_id;
  return v_id;
end $$;

create function private.push_member(p_tenant uuid, p_member uuid, p_kind text, p_key text, p_after timestamptz, p_expires timestamptz, p_lead uuid default null, p_visit uuid default null, p_moves integer default null, p_about timestamptz default null, p_alert uuid default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.message_outbox (tenant_id, channel, kind, dedupe_key, lead_id, visit_id, visit_moves, about_at, alert_id, subscription_id, send_after, expires_at)
    select p_tenant, 'push', p_kind, p_kind || ':' || p_key || ':' || s.id, p_lead, p_visit, p_moves, p_about, p_alert, s.id, p_after, p_expires
    from public.push_subscriptions s where s.membership_id = p_member and s.tenant_id = p_tenant
    on conflict (tenant_id, channel, dedupe_key) do nothing;
$$;

-- ---------------------------------------------------------------- what starts a message
create function private.push_alert() returns trigger language plpgsql security definer set search_path = '' as $$
declare m uuid; v_after timestamptz := now();
begin
  -- Things a clock noticed can wait for morning. Things a person did cannot.
  if new.kind in ('lead_stale', 'claim_expiring', 'claim_lapsed', 'claim_lapsed_mine', 'privacy_due') then v_after := private.decent_time(new.tenant_id, now()); end if;
  for m in select x.id from public.memberships x where x.tenant_id = new.tenant_id and x.status = 'active'
    and (x.id = new.membership_id or (new.membership_id is null and x.role in ('owner', 'manager'))) loop
    perform private.push_member(new.tenant_id, m, new.kind, new.id::text, v_after, v_after + interval '12 hours', new.lead_id, new.visit_id, null, null, new.id);
  end loop;
  return null;
end $$;
create trigger push after insert on public.alerts for each row execute function private.push_alert();

create function private.count_moves() returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.visit_date, new.slot_id) is distinct from (old.visit_date, old.slot_id) then new.moves := old.moves + 1; end if;
  return new;
end $$;
create trigger count_moves before update on public.visits for each row execute function private.count_moves();

create function private.message_visit() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'confirmed' and (old.status <> 'confirmed' or new.moves <> old.moves) then perform private.message_buyer(new, 'visit_booked', new.id || ':' || new.moves);
  elsif new.status = 'cancelled' and old.status = 'confirmed' then perform private.message_buyer(new, 'visit_cancelled', new.id::text); end if;
  return null;
end $$;
create trigger message_visit after update on public.visits for each row execute function private.message_visit();

-- Runs every five minutes. Running it twice, late or side by side changes nothing: the keys are the same.
create function private.queue_reminders() returns void language plpgsql security definer set search_path = '' as $$
declare v record; x public.visits; v_now timestamp; v_start timestamptz;
begin
  for v in select t.id, private.local_now(t.id) as local, s.buyer_reminders from public.tenants t join public.tenant_settings s on s.tenant_id = t.id where t.status <> 'suspended' loop
    v_now := v.local;
    for x in select * from public.visits z where z.tenant_id = v.id and z.status = 'confirmed' and z.visit_date between v_now::date and v_now::date + 1 loop
      v_start := private.visit_start(x);
      if v.buyer_reminders and v_start > now()
         -- Whoever just got the booking message needs no reminder yet.
         and not exists (select 1 from public.message_outbox o where o.visit_id = x.id and o.kind = 'visit_booked' and o.visit_moves = x.moves and o.created_at > now() - interval '3 hours') then
        if x.visit_date = v_now::date + 1 and extract(hour from v_now) between 17 and 20 then perform private.message_buyer(x, 'visit_reminder', 'day:' || x.id || ':' || x.moves);
        elsif v_start <= now() + interval '2 hours' and extract(hour from v_now) >= 7 then perform private.message_buyer(x, 'visit_reminder', 'soon:' || x.id || ':' || x.moves); end if;
      end if;
      if x.agent_membership_id is not null and v_start between now() and now() + interval '1 hour' then
        perform private.push_member(x.tenant_id, x.agent_membership_id, 'visit_soon', x.id || ':' || x.moves, now(), v_start, x.lead_id, x.id, x.moves);
      end if;
    end loop;
  end loop;
  perform private.push_member(l.tenant_id, l.owner_membership_id, 'follow_up_due', l.id || ':' || extract(epoch from l.next_follow_up_at), private.decent_time(l.tenant_id, now()), private.decent_time(l.tenant_id, now()) + interval '12 hours', l.id, null, null, l.next_follow_up_at)
    from public.leads l where l.next_follow_up_at between now() - interval '1 hour' and now() and l.owner_membership_id is not null and l.stage not in ('won', 'lost');
  perform private.alert(r.tenant_id, 'privacy_due', r.id || ':' || m.id, m.id)
    from public.privacy_requests r join public.memberships m on m.tenant_id = r.tenant_id and m.role = 'owner' and m.status = 'active' where r.status = 'open' and r.due_at < now() + interval '5 days';
end $$;

-- ---------------------------------------------------------------- sending: server only
-- Why a waiting message should no longer go out, or null.
create function private.message_unwanted(m public.message_outbox) returns text language plpgsql stable security definer set search_path = '' as $$
declare l public.leads; v public.visits;
begin
  if m.expires_at <= now() then return 'too_late'; end if;
  select * into l from public.leads where id = m.lead_id;
  select * into v from public.visits where id = m.visit_id;
  if m.channel = 'whatsapp' then
    if l.id is null or l.erased_at is not null then return 'erased'; end if;
    if l.messages_stopped_at is not null then return 'stopped'; end if;
    if not exists (select 1 from public.tenant_whatsapp w where w.tenant_id = m.tenant_id and w.is_active) then return 'switched_off'; end if;
    if m.kind = 'visit_reminder' and not exists (select 1 from public.tenant_settings s where s.tenant_id = m.tenant_id and s.buyer_reminders) then return 'switched_off'; end if;
    if (m.kind = 'visit_confirm' and v.status <> 'awaiting_buyer') or (m.kind in ('visit_booked', 'visit_reminder') and v.status <> 'confirmed') or (m.kind = 'visit_cancelled' and v.status <> 'cancelled')
       or v.moves <> m.visit_moves then return 'changed'; end if;
    return null;
  end if;
  if not exists (select 1 from public.push_subscriptions s join public.memberships x on x.id = s.membership_id and x.status = 'active' where s.id = m.subscription_id) then return 'gone'; end if;
  if m.alert_id is not null and exists (select 1 from public.alerts a where a.id = m.alert_id and a.read_at is not null) then return 'seen'; end if;
  if m.kind = 'visit_soon' and (v.status <> 'confirmed' or v.moves <> m.visit_moves) then return 'changed'; end if;
  if m.kind = 'follow_up_due' and (l.next_follow_up_at is distinct from m.about_at or l.stage in ('won', 'lost')
     or not exists (select 1 from public.push_subscriptions s where s.id = m.subscription_id and s.membership_id = l.owner_membership_id)) then return 'changed'; end if;
  return null;
end $$;

/* Hands out due messages, each to one caller only: the row is marked "sending" before anyone sees it.
   A sender that never came back leaves "sending" behind; after ten minutes that is "unsure", never "queued". */
create function public.claim_messages(p_channels text[], p_limit integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare m public.message_outbox; v_why text; v_out jsonb := '[]';
begin
  for m in update public.message_outbox set status = 'unsure', error_code = 'no_answer' where status = 'sending' and claimed_at < now() - interval '10 minutes' returning * loop
    perform private.message_trouble(m);
  end loop;
  update public.message_outbox set status = 'cancelled', error_code = 'too_late' where status = 'queued' and expires_at <= now();
  for m in select * from public.message_outbox o where o.status = 'queued' and o.send_after <= now() and o.channel = any(p_channels) order by o.send_after limit least(p_limit, 100) for update skip locked loop
    v_why := private.message_unwanted(m);
    if v_why is not null then
      update public.message_outbox set status = 'cancelled', error_code = v_why where id = m.id;
      continue;
    end if;
    update public.message_outbox set status = 'sending', claimed_at = now(), attempts = attempts + 1, error_code = null where id = m.id;
    v_out := v_out || jsonb_build_array((select jsonb_build_object('id', m.id, 'channel', m.channel, 'kind', m.kind, 'lead', l.name, 'leadId', l.id, 'visitId', v.id, 'tenant', t.name,
      'host', (select d.hostname from public.tenant_domains d where d.tenant_id = t.id and d.status = 'live' order by d.is_primary desc, d.kind = 'custom' desc limit 1),
      'date', v.visit_date, 'from', to_char(s.starts_at, 'HH24:MI'), 'to', to_char(s.ends_at, 'HH24:MI'))
      || case m.channel when 'whatsapp' then jsonb_build_object('lang', coalesce(l.lang, 'hi-Latn'), 'phone', c.phone, 'tenantPhone', t.contact_phone, 'from_id', w.phone_number_id)
         else jsonb_build_object('lang', p.lang, 'subscription', p.id, 'endpoint', p.endpoint, 'p256dh', p.p256dh, 'auth', p.auth, 'tag', coalesce(m.alert_id::text, m.kind || coalesce(m.visit_id, m.lead_id, m.id)),
           'actor', (select x.display_name from public.alerts a join public.memberships x on x.id = a.actor_membership_id where a.id = m.alert_id)) end
      from public.tenants t left join public.leads l on l.id = m.lead_id left join public.lead_contacts c on c.lead_id = l.id left join public.visits v on v.id = m.visit_id
        left join public.visit_slots s on s.id = v.slot_id left join public.tenant_whatsapp w on w.tenant_id = t.id left join public.push_subscriptions p on p.id = m.subscription_id
      where t.id = m.tenant_id));
  end loop;
  return v_out;
end $$;

-- The owner and the agent hear about a buyer's message that did not go through or may not have.
create function private.message_trouble(m public.message_outbox) returns void language plpgsql security definer set search_path = '' as $$
begin
  if m.channel <> 'whatsapp' then return; end if;
  perform private.alert(m.tenant_id, 'message_problem', m.id::text, null, m.lead_id, m.visit_id);
  perform private.alert(m.tenant_id, 'message_problem_mine', m.id::text, v.agent_membership_id, m.lead_id, m.visit_id) from public.visits v where v.id = m.visit_id and v.agent_membership_id is not null;
end $$;

-- The sender makes the link at the last moment, so its secret is never stored, not even while the message waits.
create function public.message_link(p_message uuid, p_token_hash text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.visit_confirmations c set more_hashes = more_hashes || p_token_hash where c.id = (
    select k.id from public.visit_confirmations k join public.message_outbox o on o.visit_id = k.visit_id
    where o.id = p_message and o.status = 'sending' and k.revoked_at is null and (o.kind = 'visit_confirm' or k.confirmed_at is not null) order by k.created_at desc limit 1);
  return found;
end $$;

-- p_outcome: accepted, retry (certainly not sent), refused (certainly not sent, no point trying again), unsure (nobody knows).
create function public.finish_message(p_message uuid, p_outcome text, p_provider_id text, p_error text) returns void language plpgsql security definer set search_path = '' as $$
declare m public.message_outbox;
begin
  select * into m from public.message_outbox where id = p_message for update;
  if p_outcome = 'accepted' then
    -- The delivery report can arrive before the answer; do not step back.
    update public.message_outbox set provider_id = p_provider_id, status = case when status in ('sending', 'unsure') then 'sent' else status end, error_code = case when status in ('sending', 'unsure') then null else error_code end where id = p_message;
    return;
  end if;
  if m.status <> 'sending' then return; end if;
  if p_outcome = 'retry' and m.attempts < 5 then
    update public.message_outbox set status = 'queued', send_after = now() + make_interval(mins => (2 ^ m.attempts)::integer), error_code = left(p_error, 100) where id = p_message;
    return;
  end if;
  update public.message_outbox set status = case when p_outcome = 'unsure' then 'unsure' else 'failed' end, error_code = left(p_error, 100) where id = p_message returning * into m;
  perform private.message_trouble(m);
end $$;

create function public.forget_push(p_subscription uuid) returns void language sql security definer set search_path = '' as $$ delete from public.push_subscriptions where id = p_subscription; $$;

-- Delivery reports. They only ever move a message forward, and they settle an "unsure" one.
create function public.message_status(p_from_id text, p_message uuid, p_provider_id text, p_status text, p_error text) returns void language plpgsql security definer set search_path = '' as $$
declare m public.message_outbox;
begin
  select o.* into m from public.message_outbox o join public.tenant_whatsapp w on w.tenant_id = o.tenant_id and w.phone_number_id = p_from_id
    where o.channel = 'whatsapp' and (o.id = p_message or (p_message is null and o.provider_id = p_provider_id)) for update of o;
  if m.id is null or m.status in ('queued', 'cancelled') then return; end if;
  if p_status = 'failed' then
    if m.status in ('delivered', 'read', 'failed') then return; end if;
    update public.message_outbox set status = 'failed', provider_id = coalesce(provider_id, p_provider_id), error_code = left(p_error, 100), handled_at = null where id = m.id returning * into m;
    perform private.message_trouble(m);
  elsif p_status in ('sent', 'delivered', 'read') and array_position(array['sending', 'unsure', 'failed', 'sent', 'delivered', 'read'], m.status) < array_position(array['sending', 'unsure', 'failed', 'sent', 'delivered', 'read'], p_status) then
    update public.message_outbox set status = p_status, provider_id = coalesce(provider_id, p_provider_id), error_code = null where id = m.id;
  end if;
end $$;

-- A buyer wrote back. The words are not kept; the team is asked to call. "Stop" ends all messages, "start" allows them again.
create function public.buyer_wrote(p_from_id text, p_phone text, p_wish text) returns void language plpgsql security definer set search_path = '' as $$
declare v_tenant uuid; l public.leads;
begin
  select w.tenant_id into v_tenant from public.tenant_whatsapp w where w.phone_number_id = p_from_id;
  select x.* into l from public.lead_contacts c join public.leads x on x.id = c.lead_id where c.tenant_id = v_tenant and c.phone = p_phone;
  if l.id is null then return; end if;
  if p_wish = 'stop' then
    update public.leads set messages_stopped_at = coalesce(messages_stopped_at, now()) where id = l.id;
    insert into public.lead_events (tenant_id, lead_id, kind) values (v_tenant, l.id, 'messages_stopped');
  elsif p_wish = 'start' then
    update public.leads set messages_stopped_at = null where id = l.id;
    insert into public.lead_events (tenant_id, lead_id, kind) values (v_tenant, l.id, 'messages_started');
  end if;
  perform private.alert(v_tenant, case when p_wish = 'stop' then 'buyer_stopped' else 'buyer_wrote' end, l.id || ':' || (private.local_now(v_tenant))::date, l.owner_membership_id, l.id);
end $$;

create function public.remember_lang(p_tenant uuid, p_token text, p_lang text) returns void language sql security definer set search_path = '' as $$
  update public.leads l set lang = p_lang from public.visits v where l.id = v.lead_id and v.id = (private.confirmation(p_tenant, p_token)).visit_id and l.erased_at is null;
$$;

-- ---------------------------------------------------------------- links the system sent open the same visit
create or replace function private.confirmation(p_tenant uuid, p_token text) returns public.visit_confirmations language sql security definer set search_path = '' as $$
  select c.* from public.visit_confirmations c, (select encode(extensions.digest(p_token, 'sha256'), 'hex') as h) x where c.tenant_id = p_tenant and (c.token_hash = x.h or c.more_hashes @> array[x.h]) limit 1;
$$;
create or replace function private.managed_visit(p_tenant uuid, p_token text) returns public.visits language sql security definer set search_path = '' as $$
  select v.* from private.confirmation(p_tenant, p_token) c join public.visits v on v.id = c.visit_id join public.leads l on l.id = v.lead_id
  where l.erased_at is null and c.confirmed_at is not null and v.visit_date >= (private.local_now(p_tenant))::date - 30;
$$;

-- ---------------------------------------------------------------- staff
/* Sends the "please confirm" link by WhatsApp. The secret made here is thrown away: the sender makes the real one. */
create function public.send_visit_link(p_tenant uuid, p_visit uuid, p_device text) returns text language plpgsql security definer set search_path = '' as $$
declare v public.visits; v_id uuid; l public.leads;
begin
  v := private.visit_for(p_tenant, p_visit);
  select * into l from public.leads where id = v.lead_id;
  if l.messages_stopped_at is not null then return 'stopped'; end if;
  if not exists (select 1 from public.tenant_whatsapp w where w.tenant_id = p_tenant and w.is_active) then return 'off'; end if;
  if exists (select 1 from public.message_outbox o where o.visit_id = p_visit and o.kind = 'visit_confirm' and o.visit_moves = v.moves and o.handled_at is null and o.status <> 'cancelled') then return 'already'; end if;
  perform public.issue_visit_link(p_tenant, p_visit, encode(extensions.gen_random_bytes(32), 'hex'), p_device);
  select * into v from public.visits where id = p_visit;
  v_id := private.message_buyer(v, 'visit_confirm', v.id || ':' || v.moves || ':' || (select count(*) from public.message_outbox o where o.visit_id = p_visit and o.kind = 'visit_confirm'));
  return case when v_id is null then 'off' else 'queued' end;
end $$;

-- A person decides about a failed or unsure message: send it once more, or leave it. Two taps make one new message.
create function public.settle_message(p_tenant uuid, p_message uuid, p_again boolean) returns void language plpgsql security definer set search_path = '' as $$
declare m public.message_outbox;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into m from public.message_outbox where id = p_message and tenant_id = p_tenant and channel = 'whatsapp' for update;
  if m.id is null or m.status not in ('failed', 'unsure') or m.handled_at is not null then return; end if;
  if p_again and private.message_unwanted(m) is not null then raise exception 'message_not_needed' using errcode = '23514'; end if;
  update public.message_outbox set handled_at = now() where id = m.id;
  if p_again then
    insert into public.message_outbox (tenant_id, channel, kind, dedupe_key, lead_id, visit_id, visit_moves, expires_at)
      values (m.tenant_id, m.channel, m.kind, 'again:' || m.id, m.lead_id, m.visit_id, m.visit_moves, m.expires_at) on conflict do nothing;
  end if;
  perform private.audit(p_tenant, case when p_again then 'send_again' else 'leave' end, 'message_outbox', m.id);
end $$;

create function public.set_whatsapp(p_tenant uuid, p_from_id text, p_display text, p_active boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into public.tenant_whatsapp (tenant_id, phone_number_id, display_phone, is_active) values (p_tenant, p_from_id, p_display, p_active)
    on conflict (tenant_id) do update set phone_number_id = excluded.phone_number_id, display_phone = excluded.display_phone, is_active = excluded.is_active;
  perform private.audit(p_tenant, 'set', 'tenant_whatsapp', p_tenant);
end $$;

create function public.save_push(p_tenant uuid, p_endpoint text, p_p256dh text, p_auth text, p_lang text) returns void language plpgsql security definer set search_path = '' as $$
declare v_me uuid := private.my_membership(p_tenant);
begin
  perform private.require_role(p_tenant, 'owner', 'manager', 'agent');
  -- One phone, one person: whoever logged in last on it gets its notifications.
  delete from public.push_subscriptions where tenant_id = p_tenant and endpoint = p_endpoint and membership_id <> v_me;
  insert into public.push_subscriptions (tenant_id, membership_id, endpoint, p256dh, auth, lang) values (p_tenant, v_me, p_endpoint, p_p256dh, p_auth, p_lang)
    on conflict (tenant_id, endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang;
  delete from public.push_subscriptions s where s.membership_id = v_me and s.id not in (select k.id from public.push_subscriptions k where k.membership_id = v_me order by k.updated_at desc limit 5);
end $$;

create function public.drop_push(p_tenant uuid, p_endpoint text) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.push_subscriptions where tenant_id = p_tenant and endpoint = p_endpoint and membership_id = private.my_membership(p_tenant);
end $$;

-- ---------------------------------------------------------------- privacy requests
create function public.ask_privacy(p_tenant uuid, p_host text, p_kind text, p_name text, p_phone text, p_message text) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  -- Works while bookings are closed too: the right to ask does not depend on them.
  if not exists (select 1 from public.tenant_domains d where d.tenant_id = p_tenant and d.hostname = p_host and d.status = 'live') then raise exception 'not_allowed' using errcode = '42501'; end if;
  -- The answer never says whether this number is known here.
  insert into public.privacy_requests (tenant_id, kind, name, phone, message) values (p_tenant, p_kind, p_name, p_phone, coalesce(p_message, '')) on conflict do nothing returning id into v_id;
  if v_id is null then return; end if;
  perform private.alert(p_tenant, 'privacy_request', v_id || ':' || m.id, m.id) from public.memberships m where m.tenant_id = p_tenant and m.role = 'owner' and m.status = 'active';
end $$;

create function private.request_for(p_tenant uuid, p_request uuid) returns public.privacy_requests language plpgsql security definer set search_path = '' as $$
declare r public.privacy_requests;
begin
  perform private.require_role(p_tenant, 'owner');
  select * into r from public.privacy_requests where id = p_request and tenant_id = p_tenant for update;
  if r.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  if r.status <> 'open' then raise exception 'request_closed' using errcode = '23514'; end if;
  return r;
end $$;

create function private.lead_by_phone(p_tenant uuid, p_phone text) returns uuid language sql stable security definer set search_path = '' as $$ select lead_id from public.lead_contacts where tenant_id = p_tenant and phone = p_phone; $$;

-- Everything held about one buyer, for the owner to hand over after calling the number back. Null when the number is not known.
create function public.export_buyer(p_tenant uuid, p_request uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare r public.privacy_requests := private.request_for(p_tenant, p_request); v_lead uuid := private.lead_by_phone(p_tenant, r.phone);
begin
  if v_lead is null then return null; end if;
  perform private.audit(p_tenant, 'export', 'leads', v_lead);
  return (select jsonb_build_object('name', l.name, 'phone', r.phone, 'source', l.source, 'since', l.created_at, 'note', l.note, 'livesOutsideState', l.lives_outside_state, 'messagesStopped', l.messages_stopped_at,
    'interest', (select a.name_en from public.locations a where a.id = l.interest_location_id),
    'visits', (select coalesce(jsonb_agg(jsonb_build_object('date', v.visit_date, 'from', to_char(s.starts_at, 'HH24:MI'), 'status', v.status,
        'plots', (select string_agg(upper(p.code), ', ' order by vp.position) from public.visit_plots vp join public.plots p on p.id = vp.plot_id where vp.visit_id = v.id),
        'agreed', (select string_agg(c.shown_text, E'\n') from public.visit_confirmations c where c.visit_id = v.id and c.confirmed_at is not null)) order by v.visit_date), '[]')
      from public.visits v join public.visit_slots s on s.id = v.slot_id where v.lead_id = l.id),
    'deals', (select coalesce(jsonb_agg(jsonb_build_object('plot', upper(p.code), 'pricePaise', d.price_paise, 'date', d.created_at, 'status', d.status)), '[]') from public.deals d join public.plots p on p.id = d.plot_id where d.lead_id = l.id),
    'consents', (select coalesce(jsonb_agg(jsonb_build_object('date', c.created_at, 'wording', c.wording) order by c.created_at), '[]') from public.consents c where c.lead_id = l.id))
    from public.leads l where l.id = v_lead);
end $$;

/* Removes who the buyer was and keeps what happened. Refused while money or a dispute is open, because the details are still needed.
   Returns false when the number is not known here. */
create function public.erase_buyer(p_tenant uuid, p_request uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare r public.privacy_requests := private.request_for(p_tenant, p_request); v_lead uuid; v public.visits;
begin
  perform pg_advisory_xact_lock(hashtextextended('lead:' || p_tenant || ':' || r.phone, 0));
  v_lead := private.lead_by_phone(p_tenant, r.phone);
  if v_lead is not null then
    perform 1 from public.leads where id = v_lead for update;
    if exists (select 1 from public.disputes d where d.lead_id = v_lead and d.resolved_at is null)
       or exists (select 1 from public.deals d left join public.commissions c on c.deal_id = d.id left join public.deal_terms t on t.deal_id = d.id where d.lead_id = v_lead and d.status = 'active'
         and (coalesce(c.status, 'paid') not in ('paid', 'cancelled') or t.buyer_due_paise + t.seller_due_paise > (select coalesce(sum(x.amount_paise), 0) from public.deal_receipts x where x.deal_id = d.id))) then
      raise exception 'buyer_has_open_money' using errcode = '23514';
    end if;
    if exists (select 1 from public.visits x where x.lead_id = v_lead and x.status in ('started', 'checked_in')) then raise exception 'visit_running' using errcode = '23514'; end if;
    -- First, so that cancelling the visits below sends the buyer nothing.
    update public.leads set name = '—', note = '', phone_last3 = '', lives_outside_state = null, lang = null, next_follow_up_at = null, claim_expires_at = null, erased_at = now(),
      stage = case when stage = 'won' then stage else 'lost'::public.lead_stage end where id = v_lead;
    for v in select * from public.visits x where x.lead_id = v_lead and x.status in ('requested', 'awaiting_buyer', 'confirmed') loop perform private.move_visit(v, 'cancelled'); end loop;
    update public.visit_confirmations c set revoked_at = coalesce(c.revoked_at, now()), opened_device = null, issuer_device = null, more_hashes = '{}' from public.visits x where x.id = c.visit_id and x.lead_id = v_lead;
    update public.disputes set reason = '———', resolution = case when resolution is not null then '—' end where lead_id = v_lead;
    update public.message_outbox set status = 'cancelled', error_code = 'erased' where lead_id = v_lead and status = 'queued';
    delete from public.lead_contacts where lead_id = v_lead;
    perform private.lead_event(p_tenant, v_lead, 'erased');
  end if;
  update public.privacy_requests set phone = null, name = null, message = '' where tenant_id = p_tenant and phone = r.phone and id <> p_request and status <> 'open';
  update public.privacy_requests set status = 'done', handled_at = now(), handled_by_membership_id = private.my_membership(p_tenant), phone = null, name = null, message = '' where id = p_request;
  perform private.audit(p_tenant, 'erase', 'leads', v_lead);
  return v_lead is not null;
end $$;

create function public.close_privacy(p_tenant uuid, p_request uuid, p_status text, p_answer text) returns void language plpgsql security definer set search_path = '' as $$
declare r public.privacy_requests := private.request_for(p_tenant, p_request);
begin
  if p_status = 'refused' and length(btrim(coalesce(p_answer, ''))) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
  -- Deleting is its own action, so "done" cannot be claimed without it.
  if p_status = 'done' and r.kind = 'erase' then raise exception 'erase_first' using errcode = '23514'; end if;
  if p_status = 'done' and r.kind = 'stop' then update public.leads set messages_stopped_at = coalesce(messages_stopped_at, now()) where id = private.lead_by_phone(p_tenant, r.phone); end if;
  update public.privacy_requests set status = p_status, answer = coalesce(p_answer, ''), handled_at = now(), handled_by_membership_id = private.my_membership(p_tenant) where id = p_request;
  perform private.audit(p_tenant, 'privacy_' || p_status, 'privacy_requests', p_request);
end $$;

-- ---------------------------------------------------------------- reports
/* p_place is a city or an area of this tenant, or null for everything. A lead counts where the buyer wanted land, a visit and a deal where the plot is.
   "Of these" follows the leads that came in during the period, so the three numbers are about the same people. */
create function public.report(p_tenant uuid, p_days integer, p_place uuid default null) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_from timestamptz := now() - make_interval(days => p_days); v_owner boolean; v_day date;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  if p_days not between 1 and 731 then raise exception 'bad_value' using errcode = '22023'; end if;
  v_owner := private.has_role(p_tenant, 'owner');
  v_day := (private.local_now(p_tenant))::date - p_days;
  return (
    with area as (select a.id, a.name_en, a.name_hi, c.id as city_id, c.name_en as city_en, c.name_hi as city_hi from public.locations a join public.locations c on c.id = a.parent_id
        where a.level = 'area' and (p_place is null or a.id = p_place or c.id = p_place)),
      lead as (select l.*, l.interest_location_id as area_id from public.leads l join area on area.id = l.interest_location_id where l.tenant_id = p_tenant and l.created_at >= v_from),
      went as (select distinct v.id, v.status, v.agent_membership_id, p.location_id as area_id from public.visits v join public.visit_plots vp on vp.visit_id = v.id join public.plots p on p.id = vp.plot_id join area on area.id = p.location_id
        where v.tenant_id = p_tenant and v.visit_date > v_day and v.visit_date <= v_day + p_days),
      sale as (select d.id, d.price_paise, d.lead_id, p.location_id as area_id from public.deals d join public.plots p on p.id = d.plot_id join area on area.id = p.location_id where d.tenant_id = p_tenant and d.status = 'active' and d.created_at >= v_from),
      live as (select p.id, p.location_id as area_id from public.plots p join area on area.id = p.location_id where p.tenant_id = p_tenant and p.status = 'published')
    select jsonb_build_object(
      'leads', (select count(*) from lead),
      'leadsVisited', (select count(*) from lead where exists (select 1 from public.visits v where v.lead_id = lead.id and v.status = 'completed')),
      'leadsBought', (select count(*) from lead where exists (select 1 from public.deals d where d.lead_id = lead.id and d.status = 'active')),
      'sources', (select coalesce(jsonb_object_agg(source, n), '{}') from (select source, count(*) as n from lead group by source) x),
      'visits', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(distinct id) as n from went group by status) x),
      'live', (select count(*) from live), 'deals', (select count(*) from sale), 'soldPaise', (select coalesce(sum(price_paise), 0) from sale),
      -- Brokerage is the owner's business only.
      'receivedPaise', case when v_owner then (select coalesce(sum(r.amount_paise), 0) from public.deal_receipts r join public.deals d on d.id = r.deal_id join public.plots p on p.id = d.plot_id join area on area.id = p.location_id
        where r.tenant_id = p_tenant and r.received_on > v_day) end,
      'areas', (select coalesce(jsonb_agg(to_jsonb(x) order by x.leads desc, x.name_en), '[]') from (
        select area.*, (select count(*) from lead where area_id = area.id) as leads, (select count(*) from went where area_id = area.id and status = 'completed') as visits,
          (select count(*) from sale where area_id = area.id) as deals, (select count(*) from live where area_id = area.id) as live from area) x where x.leads + x.visits + x.deals + x.live > 0),
      'agents', (select coalesce(jsonb_agg(to_jsonb(x) order by x.visits desc, x.name), '[]') from (
        select m.id, m.display_name as name, (select count(*) from lead where owner_membership_id = m.id) as leads, (select count(distinct id) from went where agent_membership_id = m.id and status = 'completed') as visits,
          (select count(distinct id) from went where agent_membership_id = m.id and status = 'no_show') as no_shows from public.memberships m where m.tenant_id = p_tenant and m.role = 'agent') x where x.leads + x.visits + x.no_shows > 0)));
end $$;

-- ---------------------------------------------------------------- clockwork
/* Wakes the app's sender, once a minute and only when something is waiting. Without the two vault secrets it does nothing.
   The call itself may be lost or doubled; claim_messages makes that harmless. */
create function private.call_sender() returns void language plpgsql security definer set search_path = '' as $$
declare v_url text; v_secret text;
begin
  if not exists (select 1 from public.message_outbox where (status = 'queued' and send_after <= now()) or (status = 'sending' and claimed_at < now() - interval '10 minutes')) then return; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'sender_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'sender_secret';
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(url := v_url, body := '{}'::jsonb, headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_secret), timeout_milliseconds := 55000);
end $$;
create function private.delete_old_messages() returns void language sql security definer set search_path = '' as $$
  delete from public.message_outbox where created_at < now() - interval '180 days' and status not in ('queued', 'sending');
$$;
select cron.schedule('queue-reminders', '*/5 * * * *', 'select private.queue_reminders()');
select cron.schedule('call-sender', '* * * * *', 'select private.call_sender()');
select cron.schedule('delete-old-messages', '40 20 * * *', 'select private.delete_old_messages()');

-- ---------------------------------------------------------------- grants
revoke execute on all functions in schema private from public, anon;
revoke execute on all functions in schema public from public;
grant execute on function public.set_whatsapp(uuid, text, text, boolean), public.send_visit_link(uuid, uuid, text), public.settle_message(uuid, uuid, boolean), public.save_push(uuid, text, text, text, text), public.drop_push(uuid, text),
  public.export_buyer(uuid, uuid), public.erase_buyer(uuid, uuid), public.close_privacy(uuid, uuid, text, text), public.report(uuid, integer, uuid) to authenticated;
grant execute on all functions in schema public, private to service_role;
