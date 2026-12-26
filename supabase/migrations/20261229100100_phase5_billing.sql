-- Phase 5: credits, paid listing periods, payments and invoices, sign-up, suspension, support access and abuse reports.

-- ---------------------------------------------------------------- tables
alter table public.tenants
  add column created_by uuid references auth.users (id) on delete restrict,
  add column suspended_at timestamptz,
  -- Shown to the owner.
  add column suspended_reason text check (length(suspended_reason) <= 300);

-- State names and their tax codes, which every invoice needs. Reference data, not the places a tenant works in.
create table public.gst_states (
  code text primary key check (code ~ '^\d{2}$'),
  name_en text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  credits integer not null check (credits between 1 and 500),
  -- Worked out by the database when the owner pressed "pay", so a later price change never alters it.
  unit_price_paise bigint not null check (unit_price_paise > 0),
  taxable_paise bigint not null check (taxable_paise > 0),
  gst_bps integer not null check (gst_bps between 0 and 10000),
  cgst_paise bigint not null default 0 check (cgst_paise >= 0),
  sgst_paise bigint not null default 0 check (sgst_paise >= 0),
  igst_paise bigint not null default 0 check (igst_paise >= 0),
  total_paise bigint not null check (total_paise = taxable_paise + cgst_paise + sgst_paise + igst_paise),
  buyer jsonb not null,
  status text not null default 'created' check (status in ('created', 'paid')),
  order_id text unique check (length(order_id) <= 60),
  provider_payment_id text unique check (length(provider_payment_id) <= 60),
  last_problem text check (length(last_problem) <= 60),
  created_by_membership_id uuid not null,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, created_by_membership_id) references public.memberships (tenant_id, id) on delete restrict
);
create index payments_tenant on public.payments (tenant_id, created_at desc);

-- The balance is the sum of these rows and is stored nowhere else.
create table public.credit_ledger (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  -- opening: listings that were live before credits existed. exempt: a tenant that is not billed. Both are zero-price entries.
  kind text not null check (kind in ('starter', 'purchase', 'listing', 'exempt', 'opening', 'adjust')),
  delta integer not null,
  plot_id uuid,
  payment_id uuid,
  note text not null default '' check (length(note) <= 200),
  actor_user_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id),
  check (case kind when 'starter' then delta > 0 when 'purchase' then delta > 0 and payment_id is not null
    when 'listing' then delta = -1 and plot_id is not null when 'adjust' then delta <> 0 and note <> '' else delta = 0 and plot_id is not null end),
  foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict,
  foreign key (tenant_id, payment_id) references public.payments (tenant_id, id) on delete restrict
);
create index credit_ledger_tenant on public.credit_ledger (tenant_id, created_at desc);
-- Whatever else goes wrong, one payment can add credits once only.
create unique index credit_ledger_once on public.credit_ledger (payment_id) where kind = 'purchase';
create unique index credit_ledger_one_start on public.credit_ledger (tenant_id) where kind = 'starter';

create table public.listing_periods (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  plot_id uuid not null,
  ledger_id uuid not null unique,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  -- Set when other land took this listing's place.
  ended_at timestamptz,
  -- What the credit was spent on, to notice when one property is swapped for another.
  location_id uuid not null references public.locations (id) on delete restrict,
  size_sqm numeric(16,4) not null,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict,
  foreign key (tenant_id, ledger_id) references public.credit_ledger (tenant_id, id) on delete restrict
);
create index listing_periods_plot on public.listing_periods (plot_id, ends_at desc);
create index listing_periods_end on public.listing_periods (ends_at) where ended_at is null;

create table public.billing_details (
  tenant_id uuid primary key references public.tenants (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 160),
  address text not null check (length(btrim(address)) between 5 and 400),
  state_code text not null references public.gst_states (code) on delete restrict,
  gstin text check (gstin ~ '^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' and left(gstin, 2) = state_code),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.invoice_counters (
  -- The financial year. Numbers start again every April.
  year text primary key,
  last_no integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  payment_id uuid not null unique,
  -- The rules allow 16 characters.
  number text not null unique check (length(number) <= 16 and number ~ '^[A-Z0-9/-]+$'),
  issued_on date not null,
  seller jsonb not null,
  buyer jsonb not null,
  sac text not null,
  credits integer not null,
  unit_price_paise bigint not null,
  taxable_paise bigint not null,
  gst_bps integer not null,
  cgst_paise bigint not null,
  sgst_paise bigint not null,
  igst_paise bigint not null,
  total_paise bigint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, payment_id) references public.payments (tenant_id, id) on delete restrict
);
create index invoices_tenant on public.invoices (tenant_id, created_at desc);

-- One row per event the payment company sent. Never the message itself, which holds the payer's phone and email.
create table public.webhook_events (
  event_id text primary key check (length(event_id) <= 100),
  kind text not null check (length(kind) <= 60),
  order_id text,
  provider_payment_id text,
  -- done, already, failed, ignored; or something for a person to look at: unknown_order, wrong_amount, second_payment, refund
  outcome text not null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index webhook_events_recent on public.webhook_events (created_at desc);

create table public.support_grants (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  reason text not null check (length(btrim(reason)) between 3 and 300),
  granted_by_membership_id uuid not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, granted_by_membership_id) references public.memberships (tenant_id, id) on delete restrict
);
create index support_grants_tenant on public.support_grants (tenant_id, created_at desc);

-- Reports about a tenant go to the platform. The tenant never sees who reported it, or that somebody did.
create table public.abuse_reports (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  plot_code text check (length(plot_code) <= 20),
  kind text not null check (kind in ('fake', 'wrong', 'sold', 'owner_unaware', 'other')),
  message text not null check (length(btrim(message)) between 3 and 1000),
  contact text check (length(contact) <= 120),
  status text not null default 'open' check (status in ('open', 'closed')),
  answer text not null default '' check (length(answer) <= 300),
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index abuse_reports_open on public.abuse_reports (created_at desc) where status = 'open';

do $$
declare t text;
begin
  foreach t in array array['gst_states', 'payments', 'credit_ledger', 'listing_periods', 'billing_details', 'invoice_counters', 'invoices', 'webhook_events', 'support_grants', 'abuse_reports'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    if t <> 'invoice_counters' then execute format('grant select on public.%I to authenticated', t); end if;
  end loop;
  foreach t in array array['gst_states', 'payments', 'listing_periods', 'billing_details', 'invoice_counters', 'webhook_events', 'support_grants', 'abuse_reports'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t);
  end loop;
  foreach t in array array['payments', 'listing_periods', 'billing_details', 'support_grants', 'abuse_reports'] loop
    execute format('create trigger keep_tenant before update on public.%I for each row execute function private.keep_tenant()', t);
  end loop;
  foreach t in array array['credit_ledger', 'invoices'] loop
    execute format('create trigger append_only before update or delete on public.%I for each row execute function private.append_only()', t);
    execute format('create trigger no_truncate before truncate on public.%I for each statement execute function private.append_only()', t);
  end loop;
end $$;

create policy read on public.gst_states for select to authenticated using (true);
create policy read on public.payments for select to authenticated using (private.has_role(tenant_id, 'owner') or (select private.is_platform_admin()));
create policy read on public.credit_ledger for select to authenticated using (private.has_role(tenant_id, 'owner') or (select private.is_platform_admin()));
create policy read on public.billing_details for select to authenticated using (private.has_role(tenant_id, 'owner') or (select private.is_platform_admin()));
create policy read on public.invoices for select to authenticated using (private.has_role(tenant_id, 'owner') or (select private.is_platform_admin()));
create policy read on public.support_grants for select to authenticated using (private.has_role(tenant_id, 'owner') or (select private.is_platform_admin()));
-- Holds the exact point, so never the platform.
create policy read on public.listing_periods for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));
create policy read on public.webhook_events for select to authenticated using ((select private.is_platform_admin()));
create policy read on public.abuse_reports for select to authenticated using ((select private.is_platform_admin()));

-- ---------------------------------------------------------------- platform settings
-- The spec gives these two. The price, the tax rate and the seller's details have no default: buying is closed until the platform admin fills them in.
insert into public.platform_settings (key, value) values ('listing_days', '30'), ('free_credits', '3') on conflict (key) do nothing;

create function private.setting(p_key text) returns jsonb language sql stable security definer set search_path = '' as $$
  select s.value from public.platform_settings s where s.key = p_key;
$$;
-- What anyone may know about the terms.
create function public.platform_terms() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('pricePaise', private.setting('listing_price_paise'), 'days', private.setting('listing_days'), 'freeCredits', private.setting('free_credits'), 'gstBps', private.setting('gst_bps'),
    'seller', private.setting('seller') - 'sac', 'open', coalesce(jsonb_typeof(private.setting('listing_price_paise')) = 'number' and jsonb_typeof(private.setting('gst_bps')) = 'number' and jsonb_typeof(private.setting('seller')) = 'object' and jsonb_typeof(private.setting('invoice_prefix')) = 'string', false));
$$;

create function public.save_billing_settings(p_price bigint, p_days integer, p_free integer, p_gst_bps integer, p_prefix text, p_seller jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if p_price not between 100 and 100000000 or p_days not between 1 and 365 or p_free not between 0 and 100 or p_gst_bps not between 0 and 10000 or p_prefix !~ '^[A-Z0-9]{1,4}$'
     or coalesce(length(btrim(p_seller ->> 'name')) not between 1 and 160 or length(btrim(p_seller ->> 'address')) not between 5 and 400 or p_seller ->> 'sac' !~ '^\d{4,8}$'
       or p_seller ->> 'gstin' !~ '^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' or left(p_seller ->> 'gstin', 2) <> p_seller ->> 'stateCode', true)
     or not exists (select 1 from public.gst_states g where g.code = p_seller ->> 'stateCode') then
    raise exception 'bad_value' using errcode = '22023';
  end if;
  insert into public.platform_settings (key, value) values ('listing_price_paise', to_jsonb(p_price)), ('listing_days', to_jsonb(p_days)), ('free_credits', to_jsonb(p_free)), ('gst_bps', to_jsonb(p_gst_bps)),
      ('invoice_prefix', to_jsonb(p_prefix)),
      ('seller', (select jsonb_object_agg(k, btrim(p_seller ->> k)) from unnest(array['name', 'address', 'gstin', 'stateCode', 'sac', 'email', 'phone']) k where p_seller ->> k is not null)
        || jsonb_build_object('state', (select g.name_en from public.gst_states g where g.code = p_seller ->> 'stateCode')))
    on conflict (key) do update set value = excluded.value;
  perform private.audit(null, 'save', 'platform_settings', null, jsonb_build_object('pricePaise', p_price, 'days', p_days, 'free', p_free, 'gstBps', p_gst_bps));
end $$;

-- ---------------------------------------------------------------- spending a credit
create function private.credit_balance(p_tenant uuid) returns integer language sql stable security definer set search_path = '' as $$
  select coalesce(sum(l.delta), 0)::integer from public.credit_ledger l where l.tenant_id = p_tenant;
$$;
-- The period that runs now or was bought ahead, whichever ends last.
create function private.paid_period(p_plot uuid) returns public.listing_periods language sql stable security definer set search_path = '' as $$
  select * from public.listing_periods p where p.plot_id = p_plot and p.ended_at is null and p.ends_at > now() order by p.ends_at desc limit 1;
$$;

/* Area, size and place have all changed: other land under the same number. An exact point that is missing counts as changed, or leaving it out would be a way round. */
create function private.is_other_land(v public.plots, p public.listing_periods) returns boolean language sql stable security definer set search_path = '' as $$
  select v.location_id <> p.location_id and v.size_sqm <> p.size_sqm
    and coalesce((select private.distance_m(l.lat, l.lng, p.lat, p.lng) > 50 from public.plot_locations l where l.plot_id = v.id), true);
$$;

/* Runs inside the publishing transaction, after every other check, so a publish that fails for any reason leaves no entry behind.
   Locking the tenant makes two publishes at the same moment take turns. */
create function private.spend_credit(v public.plots, p_from timestamptz) returns void language plpgsql security definer set search_path = '' as $$
declare v_exempt boolean; v_entry uuid; v_point public.plot_locations; v_days integer := (private.setting('listing_days'))::integer;
begin
  select t.billing_exempt into v_exempt from public.tenants t where t.id = v.tenant_id for update;
  if not v_exempt and private.credit_balance(v.tenant_id) < 1 then raise exception 'no_credits' using errcode = '23514'; end if;
  insert into public.credit_ledger (tenant_id, kind, delta, plot_id, actor_user_id)
    values (v.tenant_id, case when v_exempt then 'exempt' else 'listing' end, case when v_exempt then 0 else -1 end, v.id, (select auth.uid())) returning id into v_entry;
  select * into v_point from public.plot_locations l where l.plot_id = v.id;
  insert into public.listing_periods (tenant_id, plot_id, ledger_id, starts_at, ends_at, location_id, size_sqm, lat, lng)
    values (v.tenant_id, v.id, v_entry, p_from, p_from + make_interval(days => v_days), v.location_id, v.size_sqm, v_point.lat, v_point.lng);
end $$;

-- What is missing, without asking who wants to know. The callers do that.
create function private.plot_gaps(p_plot uuid) returns text[] language sql stable security definer set search_path = '' as $$
  select array_remove(array[
      case when not exists (select 1 from public.plot_checks c where c.plot_id = v.id and c.kind = 'layout_approval' and c.document_path is not null) then 'layout_approval' end,
      case when not exists (select 1 from public.plot_checks c where c.plot_id = v.id and c.kind = 'title' and c.document_path is not null) then 'title' end,
      case when v.land_use is null then 'land_use' end,
      case when v.inside_municipal is null then 'municipal' end,
      case when coalesce(btrim(v.rera_project_number), '') = '' and coalesce(btrim(v.rera_not_needed_reason), '') = '' then 'rera' end], null)
    from public.plots v where v.id = p_plot;
$$;

drop function public.publish_plot(uuid, uuid);
create function public.publish_plot(p_tenant uuid, p_plot uuid, p_other_land boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.plots; v_paid public.listing_periods; v_other boolean;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into v from public.plots where id = p_plot and tenant_id = p_tenant for update;
  if v.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if v.status not in ('draft', 'paused') then raise exception 'plot_wrong_status' using errcode = '23514'; end if;
  if cardinality(public.plot_missing(p_tenant, p_plot)) > 0 then raise exception 'plot_not_ready' using errcode = '23514'; end if;
  if not private.location_usable(v.location_id, p_tenant) then raise exception 'location_not_available' using errcode = '23514'; end if;
  v_paid := private.paid_period(p_plot);
  v_other := v_paid.id is not null and private.is_other_land(v, v_paid);
  -- Asked again in the app: spending a credit must never be a surprise.
  if v_other and not coalesce(p_other_land, false) then raise exception 'other_land' using errcode = '23514'; end if;
  if v_other then update public.listing_periods set ended_at = now() where plot_id = p_plot and ended_at is null and ends_at > now(); end if;
  if v_paid.id is null or v_other then perform private.spend_credit(v, now()); end if;
  update public.plots set status = 'published', published_at = now() where id = p_plot;
  perform private.audit(p_tenant, 'publish', 'plots', p_plot, jsonb_build_object('paid', v_paid.id is null or v_other));
end $$;

-- Adds days to a listing that is about to end, without taking it off the site first.
create function public.renew_listing(p_tenant uuid, p_plot uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v public.plots; v_paid public.listing_periods;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into v from public.plots where id = p_plot and tenant_id = p_tenant for update;
  if v.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  v_paid := private.paid_period(p_plot);
  if v.status <> 'published' or v_paid.id is null then raise exception 'plot_wrong_status' using errcode = '23514'; end if;
  if v_paid.ends_at > now() + interval '7 days' then raise exception 'renew_too_early' using errcode = '23514'; end if;
  perform private.spend_credit(v, v_paid.ends_at);
  perform private.audit(p_tenant, 'renew', 'plots', p_plot);
end $$;

-- What pressing the button will cost. A manager learns whether there is enough, not how much.
create function public.publish_quote(p_tenant uuid, p_plot uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v public.plots; v_paid public.listing_periods; v_exempt boolean;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into v from public.plots where id = p_plot and tenant_id = p_tenant;
  if v.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  v_paid := private.paid_period(p_plot);
  select t.billing_exempt into v_exempt from public.tenants t where t.id = p_tenant;
  return jsonb_build_object('paidUntil', v_paid.ends_at, 'otherLand', v_paid.id is not null and private.is_other_land(v, v_paid), 'exempt', v_exempt, 'enough', v_exempt or private.credit_balance(p_tenant) > 0,
    'days', private.setting('listing_days'), 'renewable', v.status = 'published' and v_paid.ends_at <= now() + interval '7 days');
end $$;

create function public.credits_left(p_tenant uuid) returns integer language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  return private.credit_balance(p_tenant);
end $$;

-- Listings that are already live get a period that costs nothing, starting today.
with entries as (
  insert into public.credit_ledger (tenant_id, kind, delta, plot_id, note) select p.tenant_id, 'opening', 0, p.id, 'Live before credits began' from public.plots p where p.status = 'published' returning id, tenant_id, plot_id
)
insert into public.listing_periods (tenant_id, plot_id, ledger_id, starts_at, ends_at, location_id, size_sqm, lat, lng)
  select e.tenant_id, e.plot_id, e.id, now(), now() + interval '30 days', p.location_id, p.size_sqm, l.lat, l.lng from entries e join public.plots p on p.id = e.plot_id left join public.plot_locations l on l.plot_id = p.id;

/* A listing whose time is up leaves the public site. It is paused, so its papers and details stay as they are and one tap brings it back.
   Plots that end on the same day share one warning. */
create function private.run_listing_periods() returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select p.id, p.tenant_id, private.paid_period(p.id) as paid from public.plots p where p.status = 'published' for update of p skip locked loop
    if (r.paid).id is null then
      update public.plots set status = 'paused' where id = r.id;
      perform private.audit(r.tenant_id, 'expire', 'plots', r.id);
      perform private.alert(r.tenant_id, 'listing_ended', to_char(now() at time zone private.tenant_zone(r.tenant_id), 'YYYY-MM-DD'));
    elsif (r.paid).ends_at < now() + interval '1 day' then
      perform private.alert(r.tenant_id, 'listing_last_day', to_char((r.paid).ends_at at time zone private.tenant_zone(r.tenant_id), 'YYYY-MM-DD'));
    elsif (r.paid).ends_at < now() + interval '5 days' then
      perform private.alert(r.tenant_id, 'listing_ending', to_char((r.paid).ends_at at time zone private.tenant_zone(r.tenant_id), 'YYYY-MM-DD'));
    end if;
  end loop;
  -- Whoever reported something need not be remembered for ever.
  update public.abuse_reports set contact = null where status = 'closed' and closed_at < now() - interval '90 days' and contact is not null;
end $$;
select cron.schedule('listing-periods', '*/5 * * * *', 'select private.run_listing_periods()');

create or replace function private.push_alert() returns trigger language plpgsql security definer set search_path = '' as $$
declare m uuid; v_after timestamptz := now();
begin
  -- Things a clock noticed can wait for morning. Things a person did cannot.
  if new.kind in ('lead_stale', 'claim_expiring', 'claim_lapsed', 'claim_lapsed_mine', 'privacy_due', 'listing_ending', 'listing_last_day', 'listing_ended') then v_after := private.decent_time(new.tenant_id, now()); end if;
  for m in select x.id from public.memberships x where x.tenant_id = new.tenant_id and x.status = 'active'
    and (x.id = new.membership_id or (new.membership_id is null and x.role in ('owner', 'manager'))) loop
    perform private.push_member(new.tenant_id, m, new.kind, new.id::text, v_after, v_after + interval '12 hours', new.lead_id, new.visit_id, null, null, new.id);
  end loop;
  return null;
end $$;

-- ---------------------------------------------------------------- buying credits
create function public.save_billing_details(p_tenant uuid, p_name text, p_address text, p_state text, p_gstin text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  insert into public.billing_details (tenant_id, name, address, state_code, gstin) values (p_tenant, btrim(p_name), btrim(p_address), p_state, nullif(btrim(p_gstin), ''))
    on conflict (tenant_id) do update set name = excluded.name, address = excluded.address, state_code = excluded.state_code, gstin = excluded.gstin;
  perform private.audit(p_tenant, 'save', 'billing_details', null);
end $$;

-- The client says how many. Everything else, the price first of all, comes from here.
create function public.start_payment(p_tenant uuid, p_credits integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_price bigint := (private.setting('listing_price_paise'))::bigint; v_bps integer := (private.setting('gst_bps'))::integer; v_seller jsonb := private.setting('seller');
  b public.billing_details; v_net bigint; v_half bigint := 0; v_whole bigint := 0; v_id uuid;
begin
  perform private.require_role(p_tenant, 'owner');
  if (select t.status from public.tenants t where t.id = p_tenant) = 'suspended' then raise exception 'tenant_suspended' using errcode = '23514'; end if;
  if v_price is null or v_bps is null or v_seller is null or private.setting('invoice_prefix') is null then raise exception 'buying_closed' using errcode = '23514'; end if;
  if p_credits is null or p_credits not between 1 and 500 then raise exception 'bad_value' using errcode = '22023'; end if;
  select * into b from public.billing_details x where x.tenant_id = p_tenant;
  if b.tenant_id is null then raise exception 'billing_details_needed' using errcode = '23514'; end if;
  v_net := v_price * p_credits;
  -- Same state: half to the centre, half to the state. Another state: one integrated tax.
  if b.state_code = v_seller ->> 'stateCode' then v_half := round(v_net * v_bps / 20000.0); else v_whole := round(v_net * v_bps / 10000.0); end if;
  insert into public.payments (tenant_id, credits, unit_price_paise, taxable_paise, gst_bps, cgst_paise, sgst_paise, igst_paise, total_paise, buyer, created_by_membership_id)
    values (p_tenant, p_credits, v_price, v_net, v_bps, v_half, v_half, v_whole, v_net + 2 * v_half + v_whole,
      jsonb_build_object('name', b.name, 'address', b.address, 'stateCode', b.state_code, 'state', (select g.name_en from public.gst_states g where g.code = b.state_code), 'gstin', b.gstin),
      private.my_membership(p_tenant)) returning id into v_id;
  return (select jsonb_build_object('id', p.id, 'totalPaise', p.total_paise) from public.payments p where p.id = v_id);
end $$;

create function public.attach_order(p_payment uuid, p_order text) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.payments set order_id = p_order where id = p_payment and order_id is null and status = 'created';
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
end $$;

/* The only way money becomes credits. Called by our server once the signature on the message has been checked.
   The event may come twice, late, out of order, or as two different events about one payment; the lock on the payment and the unique keys make all of that harmless. */
create function public.payment_event(p_event text, p_kind text, p_order text, p_provider_payment text, p_amount bigint, p_currency text) returns text language plpgsql security definer set search_path = '' as $$
declare p public.payments; v_out text; v_day date; v_year text; v_no integer; v_seller jsonb;
begin
  insert into public.webhook_events (event_id, kind, order_id, provider_payment_id, outcome) values (p_event, p_kind, p_order, p_provider_payment, 'started') on conflict (event_id) do nothing;
  if not found then return 'repeated'; end if;
  select * into p from public.payments x where x.order_id = p_order for update;

  if p_kind like 'refund.%' then
    -- A refund has to be matched with a correcting entry and a credit note by a person.
    v_out := 'refund';
  elsif p_kind = 'payment.failed' then
    v_out := 'failed';
    -- May arrive after the payment that worked.
    update public.payments set last_problem = 'failed' where id = p.id and status = 'created';
  elsif p_kind not in ('payment.captured', 'order.paid') then v_out := 'ignored';
  elsif p.id is null then v_out := 'unknown_order';
  elsif p.status = 'paid' then v_out := case when p.provider_payment_id = p_provider_payment then 'already' else 'second_payment' end;
  elsif p_amount is distinct from p.total_paise or p_currency is distinct from 'INR' or p_provider_payment is null then
    v_out := 'wrong_amount';
    update public.payments set last_problem = v_out where id = p.id;
  else
    v_out := 'done';
    update public.payments set status = 'paid', paid_at = now(), provider_payment_id = p_provider_payment, last_problem = null where id = p.id;
    insert into public.credit_ledger (tenant_id, kind, delta, payment_id) values (p.tenant_id, 'purchase', p.credits, p.id);
    -- The row lock on the year hands out numbers one at a time, and a failure gives the number back, so there are no gaps.
    v_day := (now() at time zone private.tenant_zone(p.tenant_id))::date;
    v_year := to_char(v_day - interval '3 months', 'YY') || '-' || to_char(v_day + interval '9 months', 'YY');
    insert into public.invoice_counters (year, last_no) values (v_year, 1) on conflict (year) do update set last_no = public.invoice_counters.last_no + 1 returning last_no into v_no;
    v_seller := private.setting('seller');
    insert into public.invoices (tenant_id, payment_id, number, issued_on, seller, buyer, sac, credits, unit_price_paise, taxable_paise, gst_bps, cgst_paise, sgst_paise, igst_paise, total_paise)
      values (p.tenant_id, p.id, (private.setting('invoice_prefix') #>> '{}') || '/' || v_year || '/' || lpad(v_no::text, 5, '0'), v_day, v_seller, p.buyer, v_seller ->> 'sac', p.credits, p.unit_price_paise, p.taxable_paise, p.gst_bps, p.cgst_paise, p.sgst_paise, p.igst_paise, p.total_paise);
    perform private.alert(p.tenant_id, 'credits_added', p.id::text, p.created_by_membership_id);
  end if;
  update public.webhook_events set outcome = v_out, handled_at = case when v_out in ('done', 'already', 'failed', 'ignored') then now() end where event_id = p_event;
  return v_out;
end $$;

-- ---------------------------------------------------------------- sign-up
/* Called by our server with the person who has just proved their phone number. They become the owner.
   Free credits go to a person once, however many businesses they open. */
create function public.create_tenant(p_user uuid, p_person text, p_name text, p_slug text, p_accent text, p_contact text, p_lang text, p_base_host text, p_terms text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_phone text; v_id uuid; v_free integer := (private.setting('free_credits'))::integer;
begin
  select '+' || u.phone into v_phone from auth.users u where u.id = p_user and u.phone_confirmed_at is not null for update;
  if v_phone is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if (select count(*) from public.tenants t where t.created_by = p_user) >= 3 then raise exception 'too_many_tenants' using errcode = '23514'; end if;
  if p_slug !~ '^[a-z0-9]([a-z0-9-]{1,40}[a-z0-9])$' or p_slug ~ '--' or p_slug = any (array['www', 'app', 'admin', 'api', 'mail', 'email', 'smtp', 'ftp', 'help', 'support', 'status', 'billing', 'pay', 'blog', 'docs', 'login', 'signup', 'test', 'demo', 'staging', 'cdn', 'static', 'assets', 'ns1', 'ns2']) then
    raise exception 'slug_not_possible' using errcode = '22023';
  end if;
  begin
    insert into public.tenants (slug, name, accent, contact_phone, languages, created_by) values (p_slug, btrim(p_name), p_accent, p_contact, array[p_lang], p_user) returning id into v_id;
    insert into public.tenant_domains (tenant_id, hostname, kind, status, is_primary) values (v_id, p_slug || '.' || p_base_host, 'preview', 'live', true);
  exception when unique_violation then raise exception 'slug_taken' using errcode = '23505'; end;
  insert into public.memberships (tenant_id, user_id, role, display_name, phone) values (v_id, p_user, 'owner', btrim(p_person), v_phone);
  if v_free > 0 and not exists (select 1 from public.credit_ledger l join public.tenants t on t.id = l.tenant_id where l.kind = 'starter' and t.created_by = p_user) then
    insert into public.credit_ledger (tenant_id, kind, delta, actor_user_id) values (v_id, 'starter', v_free, p_user);
  end if;
  insert into public.audit_log (tenant_id, actor_user_id, action, entity, entity_id, detail) values (v_id, p_user, 'signup', 'tenants', v_id, jsonb_build_object('terms', p_terms));
  return v_id;
end $$;

-- The businesses this person belongs to, for the page after sign-up. Works on the platform's own address, where there is no tenant.
create function public.my_tenants() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'host', coalesce((select d.hostname from public.tenant_domains d where d.tenant_id = t.id and d.status = 'live' and d.is_primary),
      (select d.hostname from public.tenant_domains d where d.tenant_id = t.id and d.status = 'live' order by d.kind desc limit 1)), 'role', m.role, 'status', t.status) order by m.created_at desc), '[]')
    from public.memberships m join public.tenants t on t.id = m.tenant_id where m.user_id = (select auth.uid()) and m.status = 'active';
$$;

-- What is left before the website is truly open. Read from the facts, so it cannot be ticked by hand.
create function public.setup_progress(p_tenant uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  return (select jsonb_build_object('areas', exists (select 1 from public.tenant_locations tl join public.locations l on l.id = tl.location_id where tl.tenant_id = p_tenant and l.level = 'area'),
      'brand', t.logo_path is not null, 'details', s.legal_name <> '' and s.address <> '',
      'plot', exists (select 1 from public.plots p where p.tenant_id = p_tenant), 'published', exists (select 1 from public.plots p where p.tenant_id = p_tenant and p.published_at is not null),
      'domain', exists (select 1 from public.tenant_domains d where d.tenant_id = p_tenant and d.kind = 'custom' and d.status = 'live'))
    from public.tenants t join public.tenant_settings s on s.tenant_id = t.id where t.id = p_tenant);
end $$;

-- The first working domain of their own ends the setting-up stage.
create function private.domain_went_live() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'custom' and new.status = 'live' then update public.tenants set status = 'active' where id = new.tenant_id and status = 'onboarding'; end if;
  return null;
end $$;
create trigger went_live after insert or update of status on public.tenant_domains for each row execute function private.domain_went_live();

-- ---------------------------------------------------------------- suspension
/* A suspended tenant can look at everything and take it away, and change nothing. Work the system or a buyer starts goes on.
   Deleting a buyer's details stays possible, because that right does not depend on the tenant's standing. */
create function private.refuse_suspended() returns trigger language plpgsql security definer set search_path = '' as $$
declare r record := case when tg_op = 'DELETE' then old else new end;
begin
  if (select auth.uid()) is not null and coalesce(current_setting('app.erasing', true), '') <> 'on'
     and exists (select 1 from public.tenants t where t.id = r.tenant_id and t.status = 'suspended') then
    raise exception 'tenant_suspended' using errcode = '23514';
  end if;
  return r;
end $$;
do $$
declare t text;
begin
  foreach t in array array['plots', 'plot_locations', 'plot_private', 'plot_checks', 'plot_media', 'leads', 'visits', 'deals', 'deal_receipts', 'commission_payments', 'disputes', 'invites',
      'tenant_domains', 'tenant_locations', 'tenant_rera_registrations', 'visit_slots', 'tenant_rates', 'tenant_settings'] loop
    execute format('create trigger a_refuse_suspended before insert or update or delete on public.%I for each row execute function private.refuse_suspended()', t);
  end loop;
end $$;
alter function public.erase_buyer(uuid, uuid) set schema private;
revoke all on function private.erase_buyer(uuid, uuid) from authenticated;
create function public.erase_buyer(p_tenant uuid, p_request uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare v boolean;
begin
  perform set_config('app.erasing', 'on', true);
  v := private.erase_buyer(p_tenant, p_request);
  perform set_config('app.erasing', '', true);
  return v;
end $$;

create function public.suspend_tenant(p_tenant uuid, p_suspend boolean, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if p_suspend then
    if coalesce(length(btrim(p_reason)), 0) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
    update public.tenants set status = 'suspended', suspended_at = now(), suspended_reason = btrim(p_reason) where id = p_tenant and status <> 'suspended';
  else
    update public.tenants t set suspended_at = null, suspended_reason = null,
      status = case when exists (select 1 from public.tenant_domains d where d.tenant_id = t.id and d.kind = 'custom' and d.status = 'live') then 'active'::public.tenant_status else 'onboarding' end
      where t.id = p_tenant and t.status = 'suspended';
  end if;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  -- The owner sees this line too.
  perform private.audit(p_tenant, case when p_suspend then 'suspend' else 'unsuspend' end, 'tenants', p_tenant, jsonb_build_object('reason', btrim(coalesce(p_reason, ''))));
end $$;

create function public.set_billing_exempt(p_tenant uuid, p_exempt boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  update public.tenants set billing_exempt = p_exempt where id = p_tenant and billing_exempt <> p_exempt;
  if found then perform private.audit(p_tenant, 'exempt', 'tenants', p_tenant, jsonb_build_object('to', p_exempt)); end if;
end $$;

create function public.adjust_credits(p_tenant uuid, p_delta integer, p_note text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  perform 1 from public.tenants t where t.id = p_tenant for update;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if coalesce(length(btrim(p_note)), 0) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
  if p_delta is null or p_delta = 0 or abs(p_delta) > 1000 then raise exception 'bad_value' using errcode = '22023'; end if;
  if private.credit_balance(p_tenant) + p_delta < 0 then raise exception 'not_enough_credits' using errcode = '23514'; end if;
  insert into public.credit_ledger (tenant_id, kind, delta, note, actor_user_id) values (p_tenant, 'adjust', p_delta, btrim(p_note), (select auth.uid()));
  perform private.audit(p_tenant, 'adjust', 'credit_ledger', null, jsonb_build_object('delta', p_delta));
end $$;

-- Written down before the file is made.
create function public.log_export(p_tenant uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  perform private.audit(p_tenant, 'export', 'tenants', p_tenant);
end $$;

-- ---------------------------------------------------------------- support access
create function public.grant_support(p_tenant uuid, p_hours integer, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_role(p_tenant, 'owner');
  if p_hours is null or p_hours not in (1, 24, 72) then raise exception 'bad_value' using errcode = '22023'; end if;
  update public.support_grants set revoked_at = now() where tenant_id = p_tenant and revoked_at is null and expires_at > now();
  insert into public.support_grants (tenant_id, reason, granted_by_membership_id, expires_at) values (p_tenant, btrim(p_reason), private.my_membership(p_tenant), now() + make_interval(hours => p_hours)) returning id into v_id;
  perform private.audit(p_tenant, 'grant', 'support_grants', v_id, jsonb_build_object('hours', p_hours));
end $$;
create function public.revoke_support(p_tenant uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  update public.support_grants set revoked_at = now() where tenant_id = p_tenant and revoked_at is null and expires_at > now();
  if found then perform private.audit(p_tenant, 'revoke', 'support_grants', null); end if;
end $$;

/* What support may look at while the owner allows it: how things are set up and where they are stuck.
   Even then no buyer or seller name, no phone number and no exact place. Every look is written where the owner can read it. */
create function public.support_view(p_tenant uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.support_grants;
begin
  perform private.require_platform_admin();
  select * into g from public.support_grants x where x.tenant_id = p_tenant and x.revoked_at is null and x.expires_at > now() order by x.expires_at desc limit 1;
  if g.id is null then raise exception 'no_support_access' using errcode = '42501'; end if;
  perform private.audit(p_tenant, 'view', 'support_grants', g.id);
  return jsonb_build_object('until', g.expires_at, 'reason', g.reason,
    'plots', (select coalesce(jsonb_agg(jsonb_build_object('code', p.code, 'status', p.status, 'missing', private.plot_gaps(p.id), 'paidUntil', (private.paid_period(p.id)).ends_at, 'photos', (select count(*) from public.plot_media m where m.plot_id = p.id and m.kind = 'photo')) order by p.code), '[]') from (select * from public.plots x where x.tenant_id = p_tenant order by x.updated_at desc limit 200) p),
    'leads', (select coalesce(jsonb_object_agg(s.stage, s.n), '{}') from (select l.stage, count(*) n from public.leads l where l.tenant_id = p_tenant group by l.stage) s),
    'visits', (select coalesce(jsonb_object_agg(s.status, s.n), '{}') from (select x.status, count(*) n from public.visits x where x.tenant_id = p_tenant group by x.status) s),
    'team', (select coalesce(jsonb_object_agg(s.role, s.n), '{}') from (select m.role, count(*) n from public.memberships m where m.tenant_id = p_tenant and m.status = 'active' group by m.role) s),
    'messages', (select coalesce(jsonb_agg(jsonb_build_object('kind', o.kind, 'channel', o.channel, 'status', o.status, 'error', o.error_code, 'at', o.created_at) order by o.created_at desc), '[]')
      from (select * from public.message_outbox x where x.tenant_id = p_tenant and x.status in ('failed', 'unsure') order by x.created_at desc limit 50) o),
    'setup', jsonb_build_object('slots', (select count(*) from public.visit_slots s where s.tenant_id = p_tenant), 'areas', (select count(*) from public.tenant_locations tl where tl.tenant_id = p_tenant), 'whatsapp', exists (select 1 from public.tenant_whatsapp w where w.tenant_id = p_tenant and w.is_active)));
end $$;

-- ---------------------------------------------------------------- abuse reports
create function public.report_abuse(p_tenant uuid, p_host text, p_plot text, p_kind text, p_message text, p_contact text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.tenant_domains d where d.tenant_id = p_tenant and d.hostname = p_host and d.status = 'live') then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into public.abuse_reports (tenant_id, plot_code, kind, message, contact)
    values (p_tenant, (select p.code from public.plots p where p.tenant_id = p_tenant and p.code = p_plot), p_kind, btrim(p_message), nullif(btrim(p_contact), ''));
end $$;
create function public.close_report(p_report uuid, p_answer text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if coalesce(length(btrim(p_answer)), 0) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
  update public.abuse_reports set status = 'closed', closed_at = now(), answer = btrim(p_answer) where id = p_report and status = 'open';
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.audit(null, 'close', 'abuse_reports', p_report);
end $$;
create function public.settle_event(p_event text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  update public.webhook_events set handled_at = now() where event_id = p_event and handled_at is null;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.audit(null, 'settle', 'webhook_events', null, jsonb_build_object('event', p_event));
end $$;

-- ---------------------------------------------------------------- what the platform sees
-- Counts and billing. No name, number or place that belongs to a tenant's work.
create function public.admin_tenants() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug, 'status', t.status, 'reason', t.suspended_reason, 'exempt', t.billing_exempt, 'sample', t.is_sample, 'since', t.created_at,
      'host', (select d.hostname from public.tenant_domains d where d.tenant_id = t.id and d.status = 'live' order by d.is_primary desc, d.kind desc limit 1),
      'live', (select count(*) from public.plots p where p.tenant_id = t.id and p.status = 'published'), 'plots', (select count(*) from public.plots p where p.tenant_id = t.id),
      'leads', (select count(*) from public.leads l where l.tenant_id = t.id), 'team', (select count(*) from public.memberships m where m.tenant_id = t.id and m.status = 'active'),
      'credits', private.credit_balance(t.id), 'paidPaise', (select coalesce(sum(p.total_paise), 0) from public.payments p where p.tenant_id = t.id and p.status = 'paid'),
      'reports', (select count(*) from public.abuse_reports a where a.tenant_id = t.id and a.status = 'open'),
      'supportUntil', (select max(g.expires_at) from public.support_grants g where g.tenant_id = t.id and g.revoked_at is null and g.expires_at > now())) order by t.created_at desc), '[]') from public.tenants t);
end $$;

-- ---------------------------------------------------------------- who may call what
grant execute on function public.platform_terms() to authenticated;
grant execute on function public.publish_plot(uuid, uuid, boolean), public.renew_listing(uuid, uuid), public.publish_quote(uuid, uuid), public.credits_left(uuid), public.save_billing_details(uuid, text, text, text, text), public.start_payment(uuid, integer),
  public.erase_buyer(uuid, uuid), public.my_tenants(), public.setup_progress(uuid), public.log_export(uuid), public.grant_support(uuid, integer, text), public.revoke_support(uuid),
  public.save_billing_settings(bigint, integer, integer, integer, text, jsonb), public.suspend_tenant(uuid, boolean, text), public.set_billing_exempt(uuid, boolean), public.adjust_credits(uuid, integer, text),
  public.support_view(uuid), public.close_report(uuid, text), public.settle_event(text), public.admin_tenants() to authenticated;
grant execute on all functions in schema public, private to service_role;
