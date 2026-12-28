-- Property care: a dealer looks at land for its owner, who may live far away. A one-time check, a visit every few months, or another job.
-- The land owner pays the dealer directly. The dealer pays the platform in credits when a job is given to somebody.
-- "Client" is the land owner, because "owner" already means the owner of the business.

create table public.care_services (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  kind text not null check (kind in ('check', 'care', 'work')),
  name text not null check (length(btrim(name)) between 2 and 80),
  detail text not null default '' check (length(detail) <= 500),
  -- Without a price the visitor reads "price after a talk".
  price_paise bigint check (price_paise between 100 and 100000000000),
  months integer check (months in (1, 3, 6, 12)),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((kind = 'care') = (months is not null)),
  unique (tenant_id, id)
);
create index on public.care_services (tenant_id);

create table public.care_clients (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 80),
  phone text check (phone ~ '^\+[1-9]\d{7,14}$'),
  seen_at timestamptz,
  erased_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (phone is not null or erased_at is not null),
  unique (tenant_id, phone),
  unique (tenant_id, id)
);

-- The land owner has no login. A link opens their page; only its hash is kept, and every link works until the dealer closes them.
create table public.care_links (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  client_id uuid not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, client_id) references public.care_clients (tenant_id, id) on delete restrict
);
create index on public.care_links (tenant_id, client_id);

create table public.care_properties (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  client_id uuid not null,
  label text not null check (length(btrim(label)) between 1 and 160),
  details text not null default '' check (length(details) <= 1000),
  location_id uuid references public.locations (id) on delete restrict,
  lat double precision check (lat between -90 and 90),
  lng double precision check (lng between -180 and 180),
  consent text not null default '' check (length(consent) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((lat is null) = (lng is null)),
  unique (tenant_id, id),
  foreign key (tenant_id, client_id) references public.care_clients (tenant_id, id) on delete restrict
);
create index on public.care_properties (tenant_id, client_id);

create table public.care_papers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  property_id uuid not null,
  kind text not null check (kind in ('ownership', 'permission', 'layout', 'other')),
  path text not null unique,
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, property_id) references public.care_properties (tenant_id, id) on delete restrict,
  foreign key (tenant_id, created_by_membership_id) references public.memberships (tenant_id, id)
);
create index on public.care_papers (tenant_id, property_id);

-- A visit every few months. Each visit becomes a job by itself, a few days before it is due.
create table public.care_plans (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  property_id uuid not null,
  name text not null check (length(btrim(name)) between 2 and 80),
  months integer not null check (months in (1, 3, 6, 12)),
  price_paise bigint check (price_paise between 100 and 100000000000),
  next_on date,
  status text not null default 'requested' check (status in ('requested', 'offered', 'active', 'paused', 'ended')),
  accepted_at timestamptz,
  accepted_by text check (accepted_by in ('client', 'staff')),
  accepted_text text not null default '' check (length(accepted_text) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status in ('requested', 'ended') or (price_paise is not null and next_on is not null)),
  check (status not in ('active', 'paused') or accepted_at is not null),
  unique (tenant_id, id),
  foreign key (tenant_id, property_id) references public.care_properties (tenant_id, id) on delete restrict
);
create index on public.care_plans (tenant_id, property_id);
create index on public.care_plans (next_on) where status = 'active';

create table public.care_jobs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  property_id uuid not null,
  plan_id uuid,
  kind text not null check (kind in ('check', 'care', 'work')),
  name text not null check (length(btrim(name)) between 2 and 80),
  note text not null default '' check (length(note) <= 1000),
  status text not null check (status in ('requested', 'quoted', 'accepted', 'assigned', 'started', 'submitted', 'sent', 'cancelled')),
  agent_membership_id uuid,
  due_on date,
  started_at timestamptz,
  -- Where the agent stood when they said "I am here". Without a known point there is no distance, and the report says so.
  arrived_at timestamptz,
  arrived_lat double precision,
  arrived_lng double precision,
  distance_m integer,
  place_reason text check (length(btrim(place_reason)) between 3 and 300),
  summary text not null default '' check (length(summary) <= 2000),
  back_note text not null default '' check (length(back_note) <= 500),
  cancel_reason text not null default '' check (length(cancel_reason) <= 300),
  submitted_at timestamptz,
  sent_at timestamptz,
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status not in ('assigned', 'started', 'submitted', 'sent') or agent_membership_id is not null),
  check ((plan_id is null) or kind = 'care'),
  unique (tenant_id, id),
  foreign key (tenant_id, property_id) references public.care_properties (tenant_id, id) on delete restrict,
  foreign key (tenant_id, plan_id) references public.care_plans (tenant_id, id) on delete restrict,
  foreign key (tenant_id, agent_membership_id) references public.memberships (tenant_id, id)
);
create index on public.care_jobs (tenant_id, status, due_on);
create index on public.care_jobs (tenant_id, property_id, created_at desc);
create index on public.care_jobs (tenant_id, agent_membership_id);
create unique index care_jobs_plan_day on public.care_jobs (plan_id, due_on);

-- What the land owner pays the dealer. Agents do not see it, so it has its own table.
create table public.care_bills (
  job_id uuid primary key,
  tenant_id uuid not null,
  price_paise bigint not null check (price_paise between 100 and 100000000000),
  words text not null default '' check (length(words) <= 1000),
  accepted_at timestamptz,
  accepted_by text check (accepted_by in ('client', 'staff')),
  accepted_text text not null default '' check (length(accepted_text) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, job_id) references public.care_jobs (tenant_id, id) on delete restrict
);
create index on public.care_bills (tenant_id);

-- Money spent for the land owner on the way. It counts only after they said yes.
create table public.care_costs (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  job_id uuid not null,
  name text not null check (length(btrim(name)) between 2 and 80),
  amount_paise bigint not null check (amount_paise between 100 and 100000000000),
  path text unique,
  status text not null default 'asked' check (status in ('asked', 'yes', 'no')),
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, job_id) references public.care_jobs (tenant_id, id) on delete restrict
);
create index on public.care_costs (tenant_id, job_id);

-- Money the dealer received. A mistake gets a second row with a minus, never a change.
create table public.care_receipts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  job_id uuid not null,
  amount_paise bigint not null check (amount_paise <> 0 and abs(amount_paise) <= 100000000000),
  method text not null check (method in ('upi', 'bank', 'cash', 'other')),
  received_on date not null,
  note text not null default '' check (length(note) <= 200),
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  check (amount_paise > 0 or btrim(note) <> ''),
  foreign key (tenant_id, job_id) references public.care_jobs (tenant_id, id) on delete restrict,
  foreign key (tenant_id, created_by_membership_id) references public.memberships (tenant_id, id)
);
create index on public.care_receipts (tenant_id, job_id);

create table public.care_answers (
  job_id uuid not null,
  tenant_id uuid not null,
  item text not null,
  answer text not null check (answer in ('ok', 'problem', 'unknown')),
  note text not null default '' check (length(note) <= 500),
  created_at timestamptz not null default now(),
  primary key (job_id, item),
  foreign key (tenant_id, job_id) references public.care_jobs (tenant_id, id) on delete restrict
);
create index on public.care_answers (tenant_id);

-- The same places every time, so that this month can be laid beside the last.
create table public.care_photos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  job_id uuid not null,
  property_id uuid not null,
  spot text not null check (spot in ('corner1', 'corner2', 'corner3', 'corner4', 'road', 'problem', 'before', 'after')),
  path text not null unique,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, job_id) references public.care_jobs (tenant_id, id) on delete restrict,
  foreign key (tenant_id, property_id) references public.care_properties (tenant_id, id) on delete restrict
);
create index on public.care_photos (tenant_id, job_id);
create index on public.care_photos (tenant_id, property_id);

alter table public.tenant_settings add column care_upi text not null default '' check (care_upi ~ '^([A-Za-z0-9._-]{2,100}@[A-Za-z0-9.-]{2,60})?$'),
  add column care_pay_note text not null default '' check (length(care_pay_note) <= 400);
grant update (care_upi, care_pay_note) on public.tenant_settings to authenticated;

-- ---------------------------------------------------------------- who sees what
/* An agent sees a property only while they have a job there. */
create function private.care_agent_on(p_tenant uuid, p_property uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.care_jobs j where j.tenant_id = p_tenant and j.property_id = p_property and j.status in ('assigned', 'started', 'submitted') and j.agent_membership_id = private.my_membership(p_tenant));
$$;
create function private.care_job_seen(p_tenant uuid, p_job uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.care_jobs j where j.id = p_job and j.tenant_id = p_tenant and (private.has_role(p_tenant, 'owner', 'manager') or private.care_agent_on(p_tenant, j.property_id)));
$$;

do $$ declare x text; begin
  foreach x in array array['care_services', 'care_clients', 'care_links', 'care_properties', 'care_papers', 'care_plans', 'care_jobs', 'care_bills', 'care_costs', 'care_receipts', 'care_answers', 'care_photos'] loop
    execute format('alter table public.%I enable row level security', x);
    execute format('revoke all on public.%I from anon, authenticated', x);
    execute format('grant all on public.%I to service_role', x);
    execute format('create trigger a_refuse_suspended before insert or update or delete on public.%I for each row execute function private.refuse_suspended()', x);
    execute format('create trigger keep_tenant before update on public.%I for each row execute function private.keep_tenant()', x);
    if x <> 'care_links' then execute format('grant select on public.%I to authenticated', x); end if;
    if x in ('care_services', 'care_clients', 'care_properties', 'care_plans', 'care_jobs', 'care_bills') then
      execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', x);
    end if;
    if x in ('care_services', 'care_clients', 'care_plans', 'care_bills', 'care_costs', 'care_receipts') then
      execute format('create policy read on public.%I for select to authenticated using (private.has_role(tenant_id, ''owner'', ''manager''))', x);
    end if;
  end loop;
end $$;
create trigger append_only before update or delete on public.care_receipts for each row execute function private.append_only();
create policy read on public.care_properties for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager') or private.care_agent_on(tenant_id, id));
create policy read on public.care_papers for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager') or (kind = 'layout' and private.care_agent_on(tenant_id, property_id)));
create policy read on public.care_jobs for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager') or agent_membership_id = private.my_membership(tenant_id) or (status = 'sent' and private.care_agent_on(tenant_id, property_id)));
create policy read on public.care_photos for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager') or private.care_agent_on(tenant_id, property_id));
create policy read on public.care_answers for select to authenticated using (private.care_job_seen(tenant_id, job_id));

grant insert (tenant_id, kind, name, detail, price_paise, months, is_active), update (name, detail, price_paise, months, is_active) on public.care_services to authenticated;
create policy owner_insert on public.care_services for insert to authenticated with check (private.has_role(tenant_id, 'owner'));
create policy owner_update on public.care_services for update to authenticated using (private.has_role(tenant_id, 'owner')) with check (private.has_role(tenant_id, 'owner'));

-- Files: <tenant>/<property>/photo-…, paper-… or bill-…
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('care', 'care', false, 4194304, '{application/pdf,image/webp}') on conflict (id) do nothing;
create function private.care_file_kind(p_name text) returns text language sql immutable set search_path = '' as $$
  select (regexp_match(p_name, '^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/(photo|paper|bill)-[0-9a-f-]{36}\.(?:pdf|webp)$'))[1];
$$;
create function private.care_file_used(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.care_photos where path = p_name) or exists (select 1 from public.care_papers where path = p_name) or exists (select 1 from public.care_costs where path = p_name);
$$;
create function private.care_file_office(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.care_file_kind(p_name) is not null and private.has_role(private.path_tenant(p_name), 'owner', 'manager')
    and exists (select 1 from public.care_properties p where p.id = private.path_plot(p_name) and p.tenant_id = private.path_tenant(p_name));
$$;
create function private.care_file_agent(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.care_file_kind(p_name) = 'photo' and private.care_agent_on(private.path_tenant(p_name), private.path_plot(p_name));
$$;
create policy care_read on storage.objects for select to authenticated using (bucket_id = 'care' and (private.care_file_office(name) or private.care_file_agent(name)
  or exists (select 1 from public.care_papers x where x.path = name and x.kind = 'layout' and private.care_agent_on(x.tenant_id, x.property_id))));
create policy care_insert on storage.objects for insert to authenticated with check (bucket_id = 'care' and (private.care_file_office(name) or private.care_file_agent(name)));
-- Only a file that nothing points to any more.
create policy care_delete on storage.objects for delete to authenticated using (bucket_id = 'care' and not private.care_file_used(name) and (private.care_file_office(name) or private.care_file_agent(name)));

create function private.care_file_ok(p_path text, p_tenant uuid, p_property uuid, p_kind text) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if private.care_file_kind(p_path) is distinct from p_kind or private.path_tenant(p_path) is distinct from p_tenant or private.path_plot(p_path) is distinct from p_property
     or not exists (select 1 from storage.objects o where o.bucket_id = 'care' and o.name = p_path) then raise exception 'bad_value' using errcode = '22023'; end if;
end $$;

-- ---------------------------------------------------------------- helpers
create function private.care_job_for(p_tenant uuid, p_job uuid, variadic p_status text[]) returns public.care_jobs language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs;
begin
  perform private.require_role(p_tenant, 'owner', 'manager', 'agent');
  select * into j from public.care_jobs x where x.id = p_job and x.tenant_id = p_tenant for update;
  if j.id is null or not (private.has_role(p_tenant, 'owner', 'manager') or j.agent_membership_id = private.my_membership(p_tenant)) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not j.status = any (p_status) then raise exception 'care_wrong_step' using errcode = '23514'; end if;
  return j;
end $$;
create function private.care_office_job(p_tenant uuid, p_job uuid, variadic p_status text[]) returns public.care_jobs language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  return private.care_job_for(p_tenant, p_job, variadic p_status);
end $$;
create function private.care_property_for(p_tenant uuid, p_property uuid) returns public.care_properties language plpgsql security definer set search_path = '' as $$
declare p public.care_properties;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into p from public.care_properties x where x.id = p_property and x.tenant_id = p_tenant for update;
  if p.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  return p;
end $$;
create function private.care_client_id(p_tenant uuid, p_name text, p_phone text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  insert into public.care_clients (tenant_id, name, phone) values (p_tenant, btrim(p_name), p_phone) on conflict (tenant_id, phone) do nothing returning id into v;
  if v is null then select c.id into v from public.care_clients c where c.tenant_id = p_tenant and c.phone = p_phone; end if;
  return v;
end $$;
create function private.care_area_ok(p_tenant uuid, p_area uuid) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if p_area is not null and not exists (select 1 from public.tenant_locations tl where tl.tenant_id = p_tenant and tl.location_id = p_area) then raise exception 'location_not_available' using errcode = '22023'; end if;
end $$;
create function private.care_credits(p_kind text) returns integer language sql stable security definer set search_path = '' as $$
  select coalesce((private.setting('care_credits') ->> p_kind)::integer, 1);
$$;
/* What must be answered in a report. lib/domain/care.ts holds the same list, and a test keeps the two equal. */
create function private.care_items(p_kind text) returns text[] language sql immutable set search_path = '' as $$
  select case p_kind when 'check' then array['same_plot', 'road', 'occupied', 'boundary', 'size', 'layout', 'around', 'risks'] when 'care' then array['occupied', 'boundary', 'road', 'around', 'risks'] else array[]::text[] end;
$$;

-- ---------------------------------------------------------------- credits
alter table public.credit_ledger add column care_job_id uuid;
alter table public.credit_ledger add foreign key (tenant_id, care_job_id) references public.care_jobs (tenant_id, id) on delete restrict;
create unique index credit_ledger_care_once on public.credit_ledger (care_job_id);
alter table public.credit_ledger drop constraint credit_ledger_kind_check, drop constraint credit_ledger_check;
alter table public.credit_ledger add constraint credit_ledger_kind_check check (kind in ('starter', 'purchase', 'transfer', 'listing', 'exempt', 'opening', 'adjust', 'care')),
  add constraint credit_ledger_check check (case kind when 'starter' then delta > 0 when 'purchase' then delta > 0 and payment_id is not null when 'transfer' then delta > 0 and transfer_id is not null
    when 'listing' then delta = -1 and plot_id is not null when 'adjust' then delta <> 0 and note <> '' when 'care' then delta <= 0 and care_job_id is not null else delta = 0 and plot_id is not null end);

create function private.spend_care(j public.care_jobs) returns void language plpgsql security definer set search_path = '' as $$
declare v_exempt boolean; n integer := private.care_credits(j.kind);
begin
  if n = 0 then return; end if;
  -- The lock makes two jobs given at the same moment take turns with the balance.
  select t.billing_exempt into v_exempt from public.tenants t where t.id = j.tenant_id for update;
  if not v_exempt and private.credit_balance(j.tenant_id) < n then raise exception 'care_no_credits' using errcode = '23514'; end if;
  insert into public.credit_ledger (tenant_id, kind, delta, care_job_id, actor_user_id) values (j.tenant_id, 'care', case when v_exempt then 0 else -n end, j.id, (select auth.uid()));
end $$;

create function public.save_care_credits(p_check integer, p_care integer, p_work integer) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if coalesce(least(p_check, p_care, p_work) < 0 or greatest(p_check, p_care, p_work) > 50, true) or num_nulls(p_check, p_care, p_work) > 0 then raise exception 'bad_value' using errcode = '22023'; end if;
  insert into public.platform_settings (key, value) values ('care_credits', jsonb_build_object('check', p_check, 'care', p_care, 'work', p_work)) on conflict (key) do update set value = excluded.value;
  perform private.audit(null, 'save', 'care_credits', null, jsonb_build_object('check', p_check, 'care', p_care, 'work', p_work));
end $$;
create or replace function public.platform_terms() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('pricePaise', private.setting('listing_price_paise'), 'days', private.setting('listing_days'), 'freeCredits', private.setting('free_credits'), 'gstBps', private.setting('gst_bps'),
    'care', jsonb_build_object('check', private.care_credits('check'), 'care', private.care_credits('care'), 'work', private.care_credits('work')),
    'seller', private.setting('seller') - 'sac', 'open', coalesce(jsonb_typeof(private.setting('listing_price_paise')) = 'number' and jsonb_typeof(private.setting('gst_bps')) = 'number' and jsonb_typeof(private.setting('seller')) = 'object' and jsonb_typeof(private.setting('invoice_prefix')) = 'string', false));
$$;

-- ---------------------------------------------------------------- asking for it on the website
create function public.request_care(p_tenant uuid, p_host text, p_service uuid, p_name text, p_phone text, p_area uuid, p_label text, p_note text, p_consent text) returns void language plpgsql security definer set search_path = '' as $$
declare s public.care_services; v_property uuid; v_id uuid;
begin
  if not exists (select 1 from public.tenant_domains d join public.tenants t on t.id = d.tenant_id where d.tenant_id = p_tenant and d.hostname = p_host and d.status = 'live' and t.status <> 'suspended')
     or not exists (select 1 from public.tenant_settings x where x.tenant_id = p_tenant and 'property-care' = any (x.site_pages)) then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into s from public.care_services x where x.id = p_service and x.tenant_id = p_tenant and x.is_active;
  if s.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.care_area_ok(p_tenant, p_area);
  -- A number nobody has proven opens nothing: the page link comes from the dealer, after a talk.
  insert into public.care_properties (tenant_id, client_id, label, details, location_id, consent) values (p_tenant, private.care_client_id(p_tenant, p_name, p_phone), btrim(p_label), btrim(coalesce(p_note, '')), p_area, p_consent) returning id into v_property;
  if s.kind = 'care' then
    insert into public.care_plans (tenant_id, property_id, name, months, price_paise) values (p_tenant, v_property, s.name, s.months, s.price_paise) returning id into v_id;
  else
    insert into public.care_jobs (tenant_id, property_id, kind, name, status) values (p_tenant, v_property, s.kind, s.name, 'requested') returning id into v_id;
  end if;
  perform private.alert(p_tenant, 'care_request', v_id::text);
end $$;

-- ---------------------------------------------------------------- the office
create function public.add_care_property(p_tenant uuid, p_name text, p_phone text, p_area uuid, p_label text, p_details text, p_lat double precision, p_lng double precision) returns uuid language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  perform private.care_area_ok(p_tenant, p_area);
  insert into public.care_properties (tenant_id, client_id, label, details, location_id, lat, lng) values (p_tenant, private.care_client_id(p_tenant, p_name, p_phone), btrim(p_label), btrim(p_details), p_area, p_lat, p_lng) returning id into v;
  perform private.audit(p_tenant, 'add', 'care_properties', v);
  return v;
end $$;
create function public.save_care_property(p_tenant uuid, p_property uuid, p_area uuid, p_label text, p_details text, p_lat double precision, p_lng double precision) returns void language plpgsql security definer set search_path = '' as $$
declare p public.care_properties := private.care_property_for(p_tenant, p_property);
begin
  perform private.care_area_ok(p_tenant, p_area);
  update public.care_properties set label = btrim(p_label), details = btrim(p_details), location_id = p_area, lat = p_lat, lng = p_lng where id = p.id;
  perform private.audit(p_tenant, 'save', 'care_properties', p.id);
end $$;
create function public.add_care_paper(p_tenant uuid, p_property uuid, p_kind text, p_path text) returns void language plpgsql security definer set search_path = '' as $$
declare p public.care_properties := private.care_property_for(p_tenant, p_property);
begin
  perform private.care_file_ok(p_path, p_tenant, p.id, 'paper');
  insert into public.care_papers (tenant_id, property_id, kind, path, created_by_membership_id) values (p_tenant, p.id, p_kind, p_path, private.my_membership(p_tenant));
  perform private.audit(p_tenant, 'add', 'care_papers', p.id, jsonb_build_object('kind', p_kind));
end $$;

create function private.set_care_price(p_tenant uuid, p_job uuid, p_price bigint, p_words text) returns void language sql security definer set search_path = '' as $$
  insert into public.care_bills (tenant_id, job_id, price_paise, words) values (p_tenant, p_job, p_price, btrim(coalesce(p_words, '')))
    on conflict (job_id) do update set price_paise = excluded.price_paise, words = excluded.words, accepted_at = null, accepted_by = null, accepted_text = '';
$$;
create function public.new_care_job(p_tenant uuid, p_property uuid, p_kind text, p_name text, p_note text, p_price bigint, p_words text) returns uuid language plpgsql security definer set search_path = '' as $$
declare p public.care_properties := private.care_property_for(p_tenant, p_property); v uuid;
begin
  if p_kind not in ('check', 'work') then raise exception 'bad_value' using errcode = '22023'; end if;
  insert into public.care_jobs (tenant_id, property_id, kind, name, note, status) values (p_tenant, p.id, p_kind, btrim(p_name), btrim(coalesce(p_note, '')), 'quoted') returning id into v;
  perform private.set_care_price(p_tenant, v, p_price, p_words);
  return v;
end $$;
create function public.quote_care_job(p_tenant uuid, p_job uuid, p_price bigint, p_words text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_office_job(p_tenant, p_job, 'requested', 'quoted');
begin
  perform private.set_care_price(p_tenant, j.id, p_price, p_words);
  update public.care_jobs set status = 'quoted' where id = j.id;
end $$;
/* The land owner said yes on the phone. Before anybody goes there, a signed permission is needed then. */
create function public.accept_care_job(p_tenant uuid, p_job uuid, p_said text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_office_job(p_tenant, p_job, 'quoted');
begin
  if length(btrim(coalesce(p_said, ''))) < 3 then raise exception 'reason_needed' using errcode = '23514'; end if;
  update public.care_bills set accepted_at = now(), accepted_by = 'staff', accepted_text = btrim(p_said) where job_id = j.id;
  update public.care_jobs set status = 'accepted' where id = j.id;
  perform private.audit(p_tenant, 'accept', 'care_jobs', j.id, jsonb_build_object('said', btrim(p_said)));
end $$;

create function private.care_may_go(j public.care_jobs) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.care_papers x where x.property_id = j.property_id and x.kind = 'ownership') then raise exception 'care_needs_ownership' using errcode = '23514'; end if;
  if not exists (select 1 from public.care_papers x where x.property_id = j.property_id and x.kind = 'permission')
     and not exists (select 1 from public.care_bills b where b.job_id = j.id and b.accepted_by = 'client') then raise exception 'care_needs_permission' using errcode = '23514'; end if;
end $$;
/* Giving a job to somebody is the start of the work, and the moment the credits go. Changing the person later costs nothing. */
create function public.assign_care_job(p_tenant uuid, p_job uuid, p_member uuid, p_due date) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_office_job(p_tenant, p_job, 'accepted', 'assigned');
begin
  if not exists (select 1 from public.memberships m where m.id = p_member and m.tenant_id = p_tenant and m.status = 'active') then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_due is null or p_due < private.local_now(p_tenant)::date then raise exception 'care_date_wrong' using errcode = '23514'; end if;
  perform private.care_may_go(j);
  if j.status = 'accepted' then perform private.spend_care(j); end if;
  update public.care_jobs set status = 'assigned', agent_membership_id = p_member, due_on = p_due where id = j.id;
  if j.agent_membership_id is distinct from p_member and p_member <> private.my_membership(p_tenant) then perform private.alert(p_tenant, 'care_assigned', j.id || ':' || p_member || ':' || extract(epoch from now()), p_member); end if;
  perform private.audit(p_tenant, 'assign', 'care_jobs', j.id);
end $$;
create function public.cancel_care_job(p_tenant uuid, p_job uuid, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_office_job(p_tenant, p_job, 'requested', 'quoted', 'accepted', 'assigned', 'started', 'submitted');
begin
  if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_needed' using errcode = '23514'; end if;
  update public.care_jobs set status = 'cancelled', cancel_reason = btrim(p_reason) where id = j.id;
  perform private.audit(p_tenant, 'cancel', 'care_jobs', j.id);
end $$;

-- ---------------------------------------------------------------- on the land
create function public.start_care_job(p_tenant uuid, p_job uuid) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_job_for(p_tenant, p_job, 'assigned');
begin
  if j.agent_membership_id is distinct from private.my_membership(p_tenant) then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.care_jobs set status = 'started', started_at = now() where id = j.id;
end $$;
create function public.care_arrive(p_tenant uuid, p_job uuid, p_lat double precision, p_lng double precision, p_accuracy real) returns jsonb language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_job_for(p_tenant, p_job, 'started'); p public.care_properties; v_distance double precision; v_why text;
begin
  if j.agent_membership_id is distinct from private.my_membership(p_tenant) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null or p_accuracy is null or p_accuracy < 0 or abs(p_lat) > 90 or abs(p_lng) > 180 then raise exception 'bad_value' using errcode = '22023'; end if;
  select * into p from public.care_properties x where x.id = j.property_id;
  v_distance := private.distance_m(p_lat, p_lng, p.lat, p.lng);
  v_why := case when p_accuracy > 50 then 'weak_gps' when v_distance > 100 then 'too_far' end;
  if v_why is null then
    update public.care_jobs set arrived_at = coalesce(arrived_at, now()), arrived_lat = p_lat, arrived_lng = p_lng, distance_m = round(v_distance), place_reason = null where id = j.id;
  end if;
  return jsonb_build_object('ok', v_why is null, 'why', v_why, 'distance', round(v_distance), 'accuracy', round(p_accuracy));
end $$;
/* The phone finds no place. The office may go on with a reason, which the land owner reads in the report. */
create function public.care_place_reason(p_tenant uuid, p_job uuid, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_office_job(p_tenant, p_job, 'started');
begin
  if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_needed' using errcode = '23514'; end if;
  if j.arrived_at is not null then raise exception 'care_wrong_step' using errcode = '23514'; end if;
  update public.care_jobs set arrived_at = now(), place_reason = btrim(p_reason) where id = j.id;
  perform private.audit(p_tenant, 'place_reason', 'care_jobs', j.id, jsonb_build_object('reason', btrim(p_reason)));
end $$;
create function private.care_on_site(p_tenant uuid, p_job uuid) returns public.care_jobs language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_job_for(p_tenant, p_job, 'started', 'submitted');
begin
  -- After handing in, only the office may still correct it.
  if j.status = 'submitted' and not private.has_role(p_tenant, 'owner', 'manager') then raise exception 'care_wrong_step' using errcode = '23514'; end if;
  if j.arrived_at is null then raise exception 'care_not_there' using errcode = '23514'; end if;
  return j;
end $$;
create function public.save_care_report(p_tenant uuid, p_job uuid, p_answers jsonb, p_summary text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_on_site(p_tenant, p_job); a record;
begin
  for a in select * from jsonb_to_recordset(p_answers) as x(item text, answer text, note text) loop
    if not a.item = any (private.care_items(j.kind)) then raise exception 'bad_value' using errcode = '22023'; end if;
    insert into public.care_answers (tenant_id, job_id, item, answer, note) values (p_tenant, j.id, a.item, a.answer, btrim(coalesce(a.note, '')))
      on conflict (job_id, item) do update set answer = excluded.answer, note = excluded.note;
  end loop;
  update public.care_jobs set summary = btrim(coalesce(p_summary, '')) where id = j.id;
end $$;
create function public.add_care_photo(p_tenant uuid, p_job uuid, p_spot text, p_path text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_on_site(p_tenant, p_job);
begin
  perform private.care_file_ok(p_path, p_tenant, j.property_id, 'photo');
  if (select count(*) from public.care_photos x where x.job_id = j.id) >= 20 then raise exception 'too_many_photos' using errcode = '23514'; end if;
  insert into public.care_photos (tenant_id, job_id, property_id, spot, path) values (p_tenant, j.id, j.property_id, p_spot, p_path);
end $$;
create function public.remove_care_photo(p_tenant uuid, p_job uuid, p_photo uuid) returns text language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_on_site(p_tenant, p_job); v text;
begin
  delete from public.care_photos x where x.id = p_photo and x.job_id = j.id returning x.path into v;
  return v;
end $$;
create function public.submit_care_job(p_tenant uuid, p_job uuid) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_job_for(p_tenant, p_job, 'started');
begin
  if j.arrived_at is null then raise exception 'care_not_there' using errcode = '23514'; end if;
  if exists (select 1 from unnest(private.care_items(j.kind)) i where not exists (select 1 from public.care_answers a where a.job_id = j.id and a.item = i))
     or exists (select 1 from public.care_answers a where a.job_id = j.id and a.answer <> 'ok' and a.note = '')
     or (j.kind = 'work' and length(j.summary) < 3) then raise exception 'care_answers_missing' using errcode = '23514'; end if;
  if exists (select 1 from unnest(case when j.kind = 'work' then array['after'] else array['corner1', 'corner2', 'corner3', 'corner4'] end) s where not exists (select 1 from public.care_photos f where f.job_id = j.id and f.spot = s)) then
    raise exception 'care_photos_missing' using errcode = '23514'; end if;
  update public.care_jobs set status = 'submitted', submitted_at = now(), back_note = '' where id = j.id;
  perform private.alert(p_tenant, 'care_submitted', j.id || ':' || extract(epoch from now()));
end $$;
create function public.return_care_job(p_tenant uuid, p_job uuid, p_note text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_office_job(p_tenant, p_job, 'submitted');
begin
  if length(btrim(coalesce(p_note, ''))) < 3 then raise exception 'reason_needed' using errcode = '23514'; end if;
  update public.care_jobs set status = 'started', back_note = btrim(p_note) where id = j.id;
  perform private.alert(p_tenant, 'care_back', j.id || ':' || extract(epoch from now()), j.agent_membership_id);
end $$;
/* From here on the report never changes: every function that writes to it asks for an earlier step. */
create function public.send_care_report(p_tenant uuid, p_job uuid) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_office_job(p_tenant, p_job, 'submitted');
begin
  update public.care_jobs set status = 'sent', sent_at = now() where id = j.id;
  update public.care_properties set lat = j.arrived_lat, lng = j.arrived_lng where id = j.property_id and lat is null and j.arrived_lat is not null;
  perform private.audit(p_tenant, 'send', 'care_jobs', j.id);
end $$;

-- ---------------------------------------------------------------- money between land owner and dealer
create function public.add_care_cost(p_tenant uuid, p_job uuid, p_name text, p_amount bigint, p_path text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_office_job(p_tenant, p_job, 'accepted', 'assigned', 'started', 'submitted', 'sent');
begin
  if p_path is not null then perform private.care_file_ok(p_path, p_tenant, j.property_id, 'bill'); end if;
  insert into public.care_costs (tenant_id, job_id, name, amount_paise, path) values (p_tenant, j.id, btrim(p_name), p_amount, p_path);
end $$;
create function public.remove_care_cost(p_tenant uuid, p_cost uuid) returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  delete from public.care_costs c where c.id = p_cost and c.tenant_id = p_tenant and c.status <> 'yes' returning coalesce(c.path, '') into v;
  if v is null then raise exception 'care_wrong_step' using errcode = '23514'; end if;
  return v;
end $$;
create function public.add_care_receipt(p_tenant uuid, p_job uuid, p_amount bigint, p_method text, p_on date, p_note text) returns void language plpgsql security definer set search_path = '' as $$
declare j public.care_jobs := private.care_office_job(p_tenant, p_job, 'accepted', 'assigned', 'started', 'submitted', 'sent', 'cancelled');
begin
  if p_on > private.local_now(p_tenant)::date then raise exception 'care_date_wrong' using errcode = '23514'; end if;
  if p_amount + (select coalesce(sum(r.amount_paise), 0) from public.care_receipts r where r.job_id = j.id) < 0 then raise exception 'bad_value' using errcode = '22023'; end if;
  insert into public.care_receipts (tenant_id, job_id, amount_paise, method, received_on, note, created_by_membership_id) values (p_tenant, j.id, p_amount, p_method, p_on, btrim(coalesce(p_note, '')), private.my_membership(p_tenant));
end $$;
create function private.care_due(p_job uuid) returns bigint language sql stable security definer set search_path = '' as $$
  select case when j.status in ('requested', 'quoted') then 0 else
      case when j.status = 'cancelled' then 0 else coalesce((select b.price_paise from public.care_bills b where b.job_id = j.id and b.accepted_at is not null), 0) end
      + (select coalesce(sum(c.amount_paise), 0) from public.care_costs c where c.job_id = j.id and c.status = 'yes') - (select coalesce(sum(r.amount_paise), 0) from public.care_receipts r where r.job_id = j.id) end
  from public.care_jobs j where j.id = p_job;
$$;
create function public.care_dues(p_tenant uuid) returns table (job_id uuid, due_paise bigint) language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  return query select j.id, private.care_due(j.id) from public.care_jobs j where j.tenant_id = p_tenant and j.status not in ('requested', 'quoted');
end $$;

-- ---------------------------------------------------------------- a visit every few months
create function public.save_care_plan(p_tenant uuid, p_property uuid, p_plan uuid, p_name text, p_months integer, p_price bigint, p_next date) returns void language plpgsql security definer set search_path = '' as $$
declare p public.care_properties := private.care_property_for(p_tenant, p_property); v public.care_plans; v_same boolean;
begin
  if p_next is null or p_next < private.local_now(p_tenant)::date then raise exception 'care_date_wrong' using errcode = '23514'; end if;
  if p_price is null then raise exception 'bad_value' using errcode = '22023'; end if;
  if p_plan is null then
    insert into public.care_plans (tenant_id, property_id, name, months, price_paise, next_on, status) values (p_tenant, p.id, btrim(p_name), p_months, p_price, p_next, 'offered');
    return;
  end if;
  select * into v from public.care_plans x where x.id = p_plan and x.property_id = p.id and x.status <> 'ended' for update;
  if v.id is null then raise exception 'care_wrong_step' using errcode = '23514'; end if;
  -- A new day keeps the yes. A new price or rhythm needs a new one.
  v_same := v.accepted_at is not null and v.months = p_months and v.price_paise = p_price;
  update public.care_plans set name = btrim(p_name), months = p_months, price_paise = p_price, next_on = p_next, status = case when v_same then v.status else 'offered' end,
    accepted_at = case when v_same then v.accepted_at end, accepted_by = case when v_same then v.accepted_by end, accepted_text = case when v_same then v.accepted_text else '' end where id = v.id;
end $$;
create function public.move_care_plan(p_tenant uuid, p_plan uuid, p_to text, p_said text) returns void language plpgsql security definer set search_path = '' as $$
declare v public.care_plans;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into v from public.care_plans x where x.id = p_plan and x.tenant_id = p_tenant for update;
  if v.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not ((v.status, p_to) in (('offered', 'active'), ('active', 'paused'), ('paused', 'active')) or (p_to = 'ended' and v.status <> 'ended')) then raise exception 'care_wrong_step' using errcode = '23514'; end if;
  if v.status = 'offered' and p_to = 'active' then
    if length(btrim(coalesce(p_said, ''))) < 3 then raise exception 'reason_needed' using errcode = '23514'; end if;
    update public.care_plans set status = 'active', accepted_at = now(), accepted_by = 'staff', accepted_text = btrim(p_said) where id = v.id;
  else
    update public.care_plans set status = p_to, next_on = case when p_to = 'active' then greatest(next_on, private.local_now(p_tenant)::date) else next_on end where id = v.id;
  end if;
  perform private.make_care_jobs(v.id);
  perform private.audit(p_tenant, p_to, 'care_plans', v.id);
end $$;
/* Every hour, and for one plan as soon as it starts. A visit that was not made does not grow a second one behind it. */
create function private.make_care_jobs(p_plan uuid default null) returns void language plpgsql security definer set search_path = '' as $$
declare v public.care_plans; v_job uuid;
begin
  for v in select p.* from public.care_plans p join public.tenants t on t.id = p.tenant_id where p.status = 'active' and (p_plan is null or p.id = p_plan) and t.status <> 'suspended' and p.next_on <= private.local_now(p.tenant_id)::date + 5
      and not exists (select 1 from public.care_jobs j where j.plan_id = p.id and j.status not in ('sent', 'cancelled')) for update of p skip locked loop
    insert into public.care_jobs (tenant_id, property_id, plan_id, kind, name, status, due_on) values (v.tenant_id, v.property_id, v.id, 'care', v.name, 'accepted', v.next_on) on conflict (plan_id, due_on) do nothing returning id into v_job;
    if v_job is not null then
      insert into public.care_bills (tenant_id, job_id, price_paise, accepted_at, accepted_by, accepted_text) values (v.tenant_id, v_job, v.price_paise, v.accepted_at, v.accepted_by, v.accepted_text);
      perform private.alert(v.tenant_id, 'care_due', v_job::text);
    end if;
    -- After a long gap the next one lies ahead, not in the past.
    update public.care_plans set next_on = greatest(v.next_on, private.local_now(v.tenant_id)::date - 1) + make_interval(months => v.months) where id = v.id;
  end loop;
  if p_plan is not null then return; end if;
  perform private.alert(j.tenant_id, 'care_late', j.id || ':' || j.due_on) from public.care_jobs j where j.status in ('accepted', 'assigned', 'started') and j.due_on < private.local_now(j.tenant_id)::date;
end $$;
select cron.schedule('make-care-jobs', '10 * * * *', 'select private.make_care_jobs()');

-- ---------------------------------------------------------------- the land owner's page
create function public.issue_care_link(p_tenant uuid, p_client uuid, p_hash text) returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select c.phone into v from public.care_clients c where c.id = p_client and c.tenant_id = p_tenant and c.erased_at is null;
  if v is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into public.care_links (tenant_id, client_id, token_hash) values (p_tenant, p_client, p_hash);
  perform private.audit(p_tenant, 'issue_link', 'care_clients', p_client);
  return v;
end $$;
create function public.close_care_links(p_tenant uuid, p_client uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  update public.care_links set revoked_at = now() where client_id = p_client and tenant_id = p_tenant and revoked_at is null;
  perform private.audit(p_tenant, 'close_links', 'care_clients', p_client);
end $$;
create function private.care_client_by(p_tenant uuid, p_token text) returns uuid language sql stable security definer set search_path = '' as $$
  select l.client_id from public.care_links l where l.tenant_id = p_tenant and l.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and l.revoked_at is null;
$$;
create function public.care_client_page(p_tenant uuid, p_token text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_client uuid := private.care_client_by(p_tenant, p_token);
begin
  if v_client is null then return null; end if;
  update public.care_clients set seen_at = now() where id = v_client;
  update public.care_jobs j set seen_at = now() from public.care_properties p where p.id = j.property_id and p.client_id = v_client and j.status = 'sent' and j.seen_at is null;
  return jsonb_build_object('name', (select c.name from public.care_clients c where c.id = v_client), 'zone', private.tenant_zone(p_tenant),
    'pay', (select jsonb_build_object('upi', s.care_upi, 'note', s.care_pay_note) from public.tenant_settings s where s.tenant_id = p_tenant),
    'properties', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'label', p.label, 'area', (select jsonb_build_object('name_en', l.name_en, 'name_hi', l.name_hi) from public.locations l where l.id = p.location_id),
      'plans', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'months', x.months, 'pricePaise', x.price_paise, 'next', x.next_on, 'status', x.status) order by x.created_at desc), '[]') from public.care_plans x where x.property_id = p.id and x.status <> 'ended'),
      'jobs', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'kind', j.kind, 'name', j.name, 'status', j.status, 'due', j.due_on, 'reason', j.cancel_reason, 'created', j.created_at,
          'pricePaise', b.price_paise, 'words', coalesce(b.words, ''), 'duePaise', private.care_due(j.id), 'paidPaise', (select coalesce(sum(r.amount_paise), 0) from public.care_receipts r where r.job_id = j.id),
          'costs', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'pricePaise', c.amount_paise, 'status', c.status, 'bill', c.path is not null) order by c.created_at), '[]') from public.care_costs c where c.job_id = j.id),
          -- Nothing of the report before the dealer has sent it.
          'report', case when j.status = 'sent' then jsonb_build_object('by', (select m.display_name from public.memberships m where m.id = j.agent_membership_id), 'arrived', j.arrived_at, 'distance', j.distance_m, 'placeReason', j.place_reason, 'sent', j.sent_at, 'summary', j.summary,
            'answers', (select coalesce(jsonb_agg(jsonb_build_object('item', a.item, 'answer', a.answer, 'note', a.note)), '[]') from public.care_answers a where a.job_id = j.id),
            'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'spot', f.spot, 'at', f.created_at) order by f.spot, f.created_at), '[]') from public.care_photos f where f.job_id = j.id)) end) order by j.created_at desc), '[]')
        from public.care_jobs j left join public.care_bills b on b.job_id = j.id where j.property_id = p.id)) order by p.created_at), '[]')
      from public.care_properties p where p.client_id = v_client));
end $$;
create function public.care_client_answer(p_tenant uuid, p_token text, p_what text, p_id uuid, p_yes boolean, p_price bigint, p_text text) returns void language plpgsql security definer set search_path = '' as $$
declare v_client uuid := private.care_client_by(p_tenant, p_token); v_job uuid; n integer;
begin
  if v_client is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if (select t.status from public.tenants t where t.id = p_tenant) = 'suspended' then raise exception 'tenant_suspended' using errcode = '23514'; end if;
  -- The price they read must still be the price.
  if p_what = 'job' then
    select j.id into v_job from public.care_jobs j join public.care_properties p on p.id = j.property_id join public.care_bills b on b.job_id = j.id where j.id = p_id and p.client_id = v_client and j.status = 'quoted' and b.price_paise = p_price for update of j;
    if v_job is null then raise exception 'care_changed' using errcode = '23514'; end if;
    if p_yes then update public.care_bills set accepted_at = now(), accepted_by = 'client', accepted_text = p_text where job_id = v_job; end if;
    update public.care_jobs set status = case when p_yes then 'accepted' else 'cancelled' end, cancel_reason = case when p_yes then '' else '—' end where id = v_job;
  elsif p_what = 'plan' then
    update public.care_plans x set status = case when p_yes then 'active' else 'ended' end, accepted_at = case when p_yes then now() end, accepted_by = case when p_yes then 'client' end, accepted_text = case when p_yes then p_text else '' end,
      next_on = greatest(x.next_on, private.local_now(p_tenant)::date) from public.care_properties p where p.id = x.property_id and p.client_id = v_client and x.id = p_id and x.status = 'offered' and x.price_paise = p_price;
    get diagnostics n = row_count; if n = 0 then raise exception 'care_changed' using errcode = '23514'; end if;
  elsif p_what = 'stop' then
    update public.care_plans x set status = 'ended' from public.care_properties p where p.id = x.property_id and p.client_id = v_client and x.id = p_id and x.status in ('active', 'paused');
    get diagnostics n = row_count; if n = 0 then raise exception 'care_changed' using errcode = '23514'; end if;
  elsif p_what = 'cost' then
    update public.care_costs c set status = case when p_yes then 'yes' else 'no' end, answered_at = now() from public.care_jobs j, public.care_properties p where j.id = c.job_id and p.id = j.property_id and p.client_id = v_client and c.id = p_id and c.status = 'asked' and c.amount_paise = p_price;
    get diagnostics n = row_count; if n = 0 then raise exception 'care_changed' using errcode = '23514'; end if;
  else raise exception 'bad_value' using errcode = '22023'; end if;
  if p_what = 'plan' then perform private.make_care_jobs(p_id); end if;
  perform private.alert(p_tenant, case when p_yes then 'care_yes' else 'care_no' end, p_what || ':' || p_id || ':' || extract(epoch from now()));
end $$;
/* "I want to sell it" goes where every other offer from the website goes. */
create function public.care_client_sell(p_tenant uuid, p_token text, p_property uuid, p_consent text) returns void language plpgsql security definer set search_path = '' as $$
declare v_client uuid := private.care_client_by(p_tenant, p_token); c public.care_clients; p public.care_properties; v uuid;
begin
  select * into c from public.care_clients x where x.id = v_client;
  select * into p from public.care_properties x where x.id = p_property and x.client_id = v_client;
  if p.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if exists (select 1 from public.enquiries e where e.tenant_id = p_tenant and e.phone = c.phone and e.kind = 'property' and e.status = 'open' and e.message = p.label) then return; end if;
  insert into public.enquiries (tenant_id, kind, name, phone, location_id, message, consent) values (p_tenant, 'property', c.name, c.phone, p.location_id, p.label, p_consent) returning id into v;
  perform private.alert(p_tenant, 'enquiry', v::text);
end $$;
create function public.care_client_file(p_tenant uuid, p_token text, p_file uuid) returns text language sql stable security definer set search_path = '' as $$
  select f.path from public.care_photos f join public.care_jobs j on j.id = f.job_id join public.care_properties p on p.id = f.property_id where f.id = p_file and j.status = 'sent' and p.client_id = private.care_client_by(p_tenant, p_token)
  union all select c.path from public.care_costs c join public.care_jobs j on j.id = c.job_id join public.care_properties p on p.id = j.property_id where c.id = p_file and p.client_id = private.care_client_by(p_tenant, p_token) limit 1;
$$;

-- ---------------------------------------------------------------- the right to a copy and to deletion
create or replace function public.export_buyer(p_tenant uuid, p_request uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb := private.export_buyer(p_tenant, p_request); v_phone text; v_sent jsonb; v_care jsonb;
begin
  select q.phone into v_phone from public.privacy_requests q where q.id = p_request and q.tenant_id = p_tenant;
  select jsonb_agg(jsonb_build_object('kind', e.kind, 'name', e.name, 'propertyType', e.property_type, 'area', (select l.name_en from public.locations l where l.id = e.location_id),
    'amountPaise', e.amount_paise, 'job', e.job_title, 'message', e.message, 'agreed', e.consent, 'date', e.created_at) order by e.created_at) into v_sent from public.enquiries e where e.tenant_id = p_tenant and e.phone = v_phone;
  select jsonb_agg(jsonb_build_object('name', c.name, 'property', p.label, 'details', p.details, 'agreed', p.consent, 'papers', (select coalesce(jsonb_agg(x.kind), '[]') from public.care_papers x where x.property_id = p.id),
    'visitsAndWork', (select coalesce(jsonb_agg(jsonb_build_object('name', j.name, 'status', j.status, 'date', j.created_at, 'report', j.summary) order by j.created_at), '[]') from public.care_jobs j where j.property_id = p.id)) order by p.created_at)
    into v_care from public.care_clients c join public.care_properties p on p.client_id = c.id where c.tenant_id = p_tenant and c.phone = v_phone;
  if v_sent is not null then v := coalesce(v, jsonb_build_object('phone', v_phone)) || jsonb_build_object('sentFromWebsite', v_sent); end if;
  if v_care is not null then v := coalesce(v, jsonb_build_object('phone', v_phone)) || jsonb_build_object('propertyCare', v_care); end if;
  return v;
end $$;
create or replace function public.erase_buyer(p_tenant uuid, p_request uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare v boolean; v_phone text; n integer; v_client uuid;
begin
  -- Read before the request itself is emptied. private.erase_buyer checks who is asking.
  select q.phone into v_phone from public.privacy_requests q where q.id = p_request and q.tenant_id = p_tenant;
  perform set_config('app.erasing', 'on', true);
  v := private.erase_buyer(p_tenant, p_request);
  delete from public.enquiries e where e.tenant_id = p_tenant and e.phone = v_phone;
  get diagnostics n = row_count;
  select c.id into v_client from public.care_clients c where c.tenant_id = p_tenant and c.phone = v_phone for update;
  if v_client is not null then
    if exists (select 1 from public.care_jobs j join public.care_properties p on p.id = j.property_id where p.client_id = v_client and (j.status in ('assigned', 'started', 'submitted') or private.care_due(j.id) <> 0)) then raise exception 'care_open' using errcode = '23514'; end if;
    update public.care_plans x set status = 'ended', accepted_text = '' from public.care_properties p where p.id = x.property_id and p.client_id = v_client;
    update public.care_jobs j set status = case when j.status = 'sent' then 'sent' else 'cancelled' end, note = '', summary = '', back_note = '', cancel_reason = '', place_reason = case when j.place_reason is not null then '———' end, arrived_lat = null, arrived_lng = null from public.care_properties p where p.id = j.property_id and p.client_id = v_client;
    update public.care_bills b set accepted_text = '', words = '' from public.care_jobs j join public.care_properties p on p.id = j.property_id where j.id = b.job_id and p.client_id = v_client;
    update public.care_costs c set path = null from public.care_jobs j join public.care_properties p on p.id = j.property_id where j.id = c.job_id and p.client_id = v_client;
    update public.care_answers a set note = '' from public.care_jobs j join public.care_properties p on p.id = j.property_id where j.id = a.job_id and p.client_id = v_client;
    delete from public.care_photos f using public.care_properties p where p.id = f.property_id and p.client_id = v_client;
    delete from public.care_papers f using public.care_properties p where p.id = f.property_id and p.client_id = v_client;
    update public.care_properties set label = '—', details = '', lat = null, lng = null, consent = '' where client_id = v_client;
    update public.care_links set revoked_at = coalesce(revoked_at, now()) where client_id = v_client;
    update public.care_clients set name = '—', phone = null, erased_at = now() where id = v_client;
    n := n + 1;
  end if;
  perform set_config('app.erasing', '', true);
  return v or n > 0;
end $$;
/* The files of a person about to be erased, so the app can remove them from storage afterwards. */
create function public.care_files_of(p_tenant uuid, p_request uuid) returns setof text language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  return query select o.name from storage.objects o join public.care_properties p on p.id = private.path_plot(o.name) join public.care_clients c on c.id = p.client_id join public.privacy_requests q on q.phone = c.phone and q.tenant_id = c.tenant_id
    where o.bucket_id = 'care' and q.id = p_request and q.tenant_id = p_tenant;
end $$;

-- ---------------------------------------------------------------- the page in the website's menu
alter table public.tenant_settings drop constraint tenant_settings_site_pages_check;
alter table public.tenant_settings alter column site_pages set default array['about', 'find', 'careers', 'projects', 'post-property', 'property-care', 'post-requirement', 'area-converter', 'emi-calculator', 'testimonials'];
update public.tenant_settings set site_pages = site_pages || array['property-care'];
alter table public.tenant_settings add constraint tenant_settings_site_pages_check
  check (site_pages <@ array['about', 'find', 'careers', 'projects', 'post-property', 'property-care', 'post-requirement', 'area-converter', 'emi-calculator', 'testimonials'] and cardinality(site_pages) <= 10);
CREATE OR REPLACE FUNCTION public.public_site(p_tenant uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'about', s.about, 'legalName', s.legal_name, 'address', s.address, 'email', t.contact_email, 'whatsapp', t.whatsapp_phone, 'hasLogo', t.logo_path is not null, 'hasIcon', t.icon_path is not null, 'slides', case when t.scenery = 'photo' then cardinality(t.hero_paths) else 0 end,
    'pages', to_jsonb(s.site_pages), 'social', s.social,
    'testimonials', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'place', i.place, 'body', i.body) order by i.created_at desc), '[]') from public.site_items i where i.tenant_id = p_tenant and i.kind = 'testimonial'),
    'jobs', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'place', i.place, 'body', i.body) order by i.created_at desc), '[]') from public.site_items i where i.tenant_id = p_tenant and i.kind = 'job'),
    'units', (select coalesce(jsonb_agg(jsonb_build_object('name_en', u.name_en, 'name_hi', u.name_hi, 'factor', u.sqm_factor) order by u.is_default desc, u.sqm_factor, u.name_en), '[]') from public.units_for_location(coalesce(
      (select tl.location_id from public.tenant_locations tl join public.locations c on c.id = tl.location_id where tl.tenant_id = p_tenant and c.level = 'city' order by tl.is_default desc, tl.sort_order limit 1),
      (select c.id from public.locations c where c.level = 'country' and c.is_active order by c.created_at limit 1))) u),
    'scene', jsonb_build_object('home', jsonb_build_object('land', t.hero_land, 'weather', t.hero_weather), 'head', case when t.head_land is not null then jsonb_build_object('land', t.head_land, 'weather', t.head_weather) end),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'name', c.name, 'detail', c.detail, 'pricePaise', c.price_paise, 'months', c.months) order by array_position(array['check', 'care', 'work'], c.kind), c.price_paise nulls last, c.created_at), '[]') from public.care_services c where c.tenant_id = p_tenant and c.is_active),
    'heroModel', t.hero_model, 'heroPlots', to_jsonb(t.hero_plots), 'assetVersion', extract(epoch from t.updated_at)::bigint, 'areaTitle', s.area_title_template,
    'rera', (select coalesce(jsonb_agg(jsonb_build_object('number', r.number, 'name_en', l.name_en, 'name_hi', l.name_hi) order by l.name_en), '[]')
      from public.tenant_rera_registrations r join public.locations l on l.id = r.state_id
      where r.tenant_id = p_tenant and (r.valid_until is null or r.valid_until >= (private.local_now(p_tenant))::date)),
    'cities', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name_en', c.name_en, 'name_hi', c.name_hi, 'slug', c.slug, 'isDefault', tl.is_default,
        'unit', (select jsonb_build_object('name_en', u.name_en, 'name_hi', u.name_hi, 'factor', u.sqm_factor) from public.units_for_location(c.id) u where u.is_default limit 1),
        'areas', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name_en', a.name_en, 'name_hi', a.name_hi, 'slug', a.slug) order by ta.sort_order, a.name_en), '[]')
          from public.tenant_locations ta join public.locations a on a.id = ta.location_id where ta.tenant_id = p_tenant and a.parent_id = c.id and private.location_usable(a.id, p_tenant)))
        order by tl.is_default desc, tl.sort_order, c.name_en), '[]')
      from public.tenant_locations tl join public.locations c on c.id = tl.location_id where tl.tenant_id = p_tenant and c.level = 'city' and private.location_usable(c.id, p_tenant)))
  from public.tenants t join public.tenant_settings s on s.tenant_id = t.id where t.id = p_tenant;
$function$;

-- The platform sees how many reports went out, nothing more.
CREATE OR REPLACE FUNCTION public.admin_tenants()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform private.require_platform_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug, 'status', t.status, 'reason', t.suspended_reason, 'exempt', t.billing_exempt, 'sample', t.is_sample, 'since', t.created_at,
      'host', (select d.hostname from public.tenant_domains d where d.tenant_id = t.id and d.status = 'live' order by d.is_primary desc, d.kind desc limit 1),
      'live', (select count(*) from public.plots p where p.tenant_id = t.id and p.status = 'published'), 'plots', (select count(*) from public.plots p where p.tenant_id = t.id),
      'leads', (select count(*) from public.leads l where l.tenant_id = t.id), 'team', (select count(*) from public.memberships m where m.tenant_id = t.id and m.status = 'active'),
      'credits', private.credit_balance(t.id), 'care', (select count(*) from public.care_jobs c where c.tenant_id = t.id and c.status = 'sent'), 'paidPaise', (select coalesce(sum(p.total_paise), 0) from public.payments p where p.tenant_id = t.id and p.status = 'paid'),
      'reports', (select count(*) from public.abuse_reports a where a.tenant_id = t.id and a.status = 'open'),
      'supportUntil', (select max(g.expires_at) from public.support_grants g where g.tenant_id = t.id and g.revoked_at is null and g.expires_at > now())) order by t.created_at desc), '[]') from public.tenants t);
end $function$;

CREATE OR REPLACE FUNCTION private.push_alert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m uuid; v_after timestamptz := now();
begin
  -- Things a clock noticed can wait for morning. Things a person did cannot.
  if new.kind in ('lead_stale', 'claim_expiring', 'claim_lapsed', 'claim_lapsed_mine', 'privacy_due', 'listing_ending', 'listing_last_day', 'listing_ended', 'care_due', 'care_late') then v_after := private.decent_time(new.tenant_id, now()); end if;
  for m in select x.id from public.memberships x where x.tenant_id = new.tenant_id and x.status = 'active'
    and (x.id = new.membership_id or (new.membership_id is null and x.role in ('owner', 'manager'))) loop
    perform private.push_member(new.tenant_id, m, new.kind, new.id::text, v_after, v_after + interval '12 hours', new.lead_id, new.visit_id, null, null, new.id);
  end loop;
  return null;
end $function$;

revoke execute on all functions in schema private from public, anon;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'private' and p.proname in ('care_job_for', 'care_office_job', 'care_property_for', 'care_client_id', 'care_area_ok', 'care_credits', 'care_items', 'spend_care', 'set_care_price', 'care_may_go', 'care_on_site', 'care_due', 'make_care_jobs', 'care_client_by', 'care_file_ok', 'care_file_used', 'care_agent_on', 'care_job_seen', 'care_file_kind', 'care_file_office', 'care_file_agent'))
       or (n.nspname = 'public' and p.proname in ('save_care_credits', 'request_care', 'add_care_property', 'save_care_property', 'add_care_paper', 'new_care_job', 'quote_care_job', 'accept_care_job', 'assign_care_job', 'cancel_care_job', 'start_care_job', 'care_arrive', 'care_place_reason', 'save_care_report', 'add_care_photo',
         'remove_care_photo', 'submit_care_job', 'return_care_job', 'send_care_report', 'add_care_cost', 'remove_care_cost', 'add_care_receipt', 'care_dues', 'save_care_plan', 'move_care_plan', 'issue_care_link', 'close_care_links', 'care_client_page', 'care_client_answer', 'care_client_sell', 'care_client_file', 'care_files_of')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('request_care') or f.proname like 'care\_client\_%' and f.nspname = 'public' then execute format('grant execute on function %s to service_role', f.sig);
    -- The rules on rows and files ask these.
    elsif f.nspname = 'public' or f.proname in ('care_agent_on', 'care_job_seen', 'care_file_kind', 'care_file_office', 'care_file_agent', 'care_file_used') then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
