-- Phase 1 foundation. Rules this file relies on:
--   * anon gets nothing on any table; signed-in users get only what is granted at the end of the RLS file
--   * tenant-owned rows point at each other with (tenant_id, id) keys, so a row can never reference another tenant
create extension if not exists pgcrypto with schema extensions;

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

-- New objects start closed. Every grant is written out on purpose.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
alter default privileges revoke execute on functions from public;

create type public.membership_role as enum ('owner', 'manager', 'agent');
create type public.membership_status as enum ('active', 'disabled');
create type public.tenant_status as enum ('onboarding', 'active', 'suspended');
create type public.scenery as enum ('hills', 'plains', 'city', 'photo');
create type public.domain_kind as enum ('preview', 'custom');
create type public.domain_status as enum ('waiting_dns', 'verified', 'live', 'error');
create type public.location_level as enum ('country', 'state', 'district', 'city', 'area');
create type public.location_approval as enum ('approved', 'pending', 'merged');
create type public.land_use as enum ('residential', 'agricultural', 'horticultural', 'commercial', 'industrial', 'mixed');
create type public.facing as enum ('north', 'north_east', 'east', 'south_east', 'south', 'south_west', 'west', 'north_west');
create type public.plot_status as enum ('draft', 'published', 'paused', 'sold', 'archived');
create type public.lead_source as enum ('agent', 'website', 'walk_in', 'phone');
create type public.lead_stage as enum ('new', 'contacted', 'visit_planned', 'visited', 'negotiating', 'won', 'lost');
create type public.visit_status as enum ('requested', 'awaiting_buyer', 'confirmed', 'started', 'checked_in', 'completed', 'cancelled', 'no_show');
create type public.visit_mode as enum ('on_site', 'video');

create function private.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create function private.keep_tenant() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'tenant_id cannot change' using errcode = '42501';
  end if;
  return new;
end $$;

create function private.append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only; add a correcting row', tg_table_name using errcode = '42501';
end $$;

-- ---------------------------------------------------------------- platform
create table public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.platform_settings (
  key text primary key,
  value jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (key, window_start)
);

-- ---------------------------------------------------------------- tenants
create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]([a-z0-9-]{0,40}[a-z0-9])?$'),
  name text not null check (length(btrim(name)) between 1 and 80),
  logo_path text,
  accent text not null default '#a53a20' check (accent ~ '^#[0-9a-f]{6}$'),
  scenery public.scenery not null default 'plains',
  contact_phone text check (contact_phone ~ '^\+[1-9]\d{7,14}$'),
  whatsapp_phone text check (whatsapp_phone ~ '^\+[1-9]\d{7,14}$'),
  contact_email text,
  languages text[] not null default '{hi-Latn}',
  status public.tenant_status not null default 'onboarding',
  billing_exempt boolean not null default false,
  is_sample boolean not null default false,
  last_plot_no integer not null default 100,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tenant_domains (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  hostname text not null unique check (hostname = lower(hostname) and hostname ~ '^[a-z0-9.-]+$'),
  kind public.domain_kind not null default 'custom',
  status public.domain_status not null default 'waiting_dns',
  is_primary boolean not null default false,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index tenant_domains_one_primary on public.tenant_domains (tenant_id) where is_primary;

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  role public.membership_role not null,
  status public.membership_status not null default 'active',
  display_name text not null check (length(btrim(display_name)) between 1 and 80),
  phone text not null check (phone ~ '^\+[1-9]\d{7,14}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, user_id),
  unique (tenant_id, id)
);
create index memberships_user on public.memberships (user_id);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  phone text not null check (phone ~ '^\+[1-9]\d{7,14}$'),
  display_name text not null check (length(btrim(display_name)) between 1 and 80),
  role public.membership_role not null check (role <> 'owner'),
  token_hash text not null unique,
  expires_at timestamptz not null default now() + interval '48 hours',
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index invites_tenant on public.invites (tenant_id, created_at desc);

-- ---------------------------------------------------------------- locations
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  level public.location_level not null,
  parent_id uuid references public.locations (id) on delete restrict,
  name_en text not null check (length(btrim(name_en)) between 1 and 100),
  name_hi text not null default '',
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  center_lat double precision check (center_lat between -90 and 90),
  center_lng double precision check (center_lng between -180 and 180),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  approval public.location_approval not null default 'approved',
  merged_into_id uuid references public.locations (id) on delete restrict,
  requested_by_tenant_id uuid references public.tenants (id) on delete restrict,
  -- Country rows only
  currency text,
  phone_prefix text,
  phone_pattern text,
  time_zone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((level = 'country') = (parent_id is null)),
  check (level <> 'country' or (currency is not null and phone_prefix is not null and phone_pattern is not null and time_zone is not null)),
  check ((approval = 'merged') = (merged_into_id is not null)),
  check (approval <> 'pending' or (level = 'area' and requested_by_tenant_id is not null))
);
create unique index locations_slug on public.locations (parent_id, slug) nulls not distinct where approval = 'approved';
create unique index locations_city_slug on public.locations (slug) where level = 'city' and approval = 'approved';
create unique index locations_pending_slug on public.locations (parent_id, slug, requested_by_tenant_id) where approval = 'pending';
create index locations_parent on public.locations (parent_id, sort_order);

create table public.location_redirects (
  id uuid primary key default gen_random_uuid(),
  city_slug text not null,
  area_slug text not null default '',
  to_location_id uuid not null references public.locations (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (city_slug, area_slug)
);

create table public.land_units (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete restrict,
  code text not null check (code ~ '^[a-z0-9_]+$'),
  name_en text not null,
  name_hi text not null default '',
  sqm_factor numeric(20, 10) not null check (sqm_factor > 0),
  is_default boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (location_id, code)
);
create unique index land_units_one_default on public.land_units (location_id) where is_default;

create table public.state_rules (
  id uuid primary key default gen_random_uuid(),
  location_id uuid not null references public.locations (id) on delete restrict,
  rule_type text not null check (rule_type in ('buyer_limit', 'notice', 'stamp_duty')),
  buyer_scope text not null default 'any' check (buyer_scope in ('any', 'outside_state')),
  land_uses public.land_use[] not null default '{}',
  municipal text not null default 'any' check (municipal in ('any', 'inside', 'outside')),
  max_sqm numeric(14, 4) check (max_sqm > 0),
  wording text not null check (length(btrim(wording)) > 0),
  wording_en text not null default '',
  wording_hi text not null default '',
  source_url text check (source_url ~ '^https?://'),
  effective_from date,
  effective_to date,
  last_checked date,
  internal_note text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tenant_locations (
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  location_id uuid not null references public.locations (id) on delete restrict,
  is_default boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, location_id)
);
create unique index tenant_locations_one_default on public.tenant_locations (tenant_id) where is_default;
create index tenant_locations_location on public.tenant_locations (location_id);

create table public.membership_locations (
  tenant_id uuid not null,
  membership_id uuid not null,
  location_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (membership_id, location_id),
  foreign key (tenant_id, membership_id) references public.memberships (tenant_id, id) on delete cascade,
  foreign key (tenant_id, location_id) references public.tenant_locations (tenant_id, location_id) on update cascade on delete cascade
);

-- ---------------------------------------------------------------- tenant settings
create table public.tenant_settings (
  tenant_id uuid primary key references public.tenants (id) on delete restrict,
  lead_claim_days integer not null default 60 check (lead_claim_days between 1 and 365),
  home_title_template text not null default '[Plots in {city} | ]{brand}',
  area_title_template text not null default '[Plots in {area}][, {city}] | {brand}',
  headline_template text not null default '[{city} mein ]apna plot, dekh kar lijiye',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Separate from tenant_settings because only the owner may read rates.
create table public.tenant_rates (
  tenant_id uuid primary key references public.tenants (id) on delete restrict,
  buyer_brokerage_bps integer not null default 100 check (buyer_brokerage_bps between 0 and 10000),
  seller_brokerage_bps integer not null default 100 check (seller_brokerage_bps between 0 and 10000),
  agent_share_own_bps integer not null default 5000 check (agent_share_own_bps between 0 and 10000),
  -- No default on purpose: the owner must decide it.
  agent_share_company_bps integer check (agent_share_company_bps between 0 and 10000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tenant_rera_registrations (
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  state_id uuid not null references public.locations (id) on delete restrict,
  number text not null check (length(btrim(number)) > 0),
  valid_until date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (tenant_id, state_id)
);

-- ---------------------------------------------------------------- plots
create table public.plots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  code text not null,
  location_id uuid not null references public.locations (id) on delete restrict,
  size_entered numeric(14, 4) not null check (size_entered > 0),
  size_unit_id uuid not null references public.land_units (id) on delete restrict,
  size_sqm numeric(16, 4) not null check (size_sqm > 0),
  rate_paise bigint not null check (rate_paise > 0),
  price_paise bigint not null check (price_paise > 0),
  road_width_m numeric(6, 2) check (road_width_m > 0),
  front_m numeric(8, 2) check (front_m > 0),
  depth_m numeric(8, 2) check (depth_m > 0),
  facing public.facing,
  land_use public.land_use,
  inside_municipal boolean,
  description text not null default '' check (length(description) <= 4000),
  approx_lat double precision check (approx_lat between -90 and 90),
  approx_lng double precision check (approx_lng between -180 and 180),
  status public.plot_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, code),
  unique (tenant_id, id)
);
create index plots_location on public.plots (location_id);

create table public.plot_locations (
  plot_id uuid primary key,
  tenant_id uuid not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict
);

create table public.plot_private (
  plot_id uuid primary key,
  tenant_id uuid not null,
  seller_name text,
  seller_phone text check (seller_phone ~ '^\+[1-9]\d{7,14}$'),
  seller_agreement_signed boolean not null default false,
  seller_agreement_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict
);

create table public.plot_checks (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  plot_id uuid not null,
  kind text not null check (kind in ('layout_approval', 'title', 'land_use', 'rera')),
  reference text not null default '',
  document_path text,
  checked_by uuid not null references auth.users (id),
  checked_on date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (plot_id, kind),
  foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict
);

create table public.plot_media (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  plot_id uuid not null,
  kind text not null check (kind in ('photo', 'video')),
  path text not null,
  alt text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict
);

-- ---------------------------------------------------------------- leads (behaviour arrives in Phase 2)
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 120),
  source public.lead_source not null,
  -- Who brought the buyer. Null for company leads. Never changes.
  brought_by_membership_id uuid,
  -- Who works the lead now. Null until the owner assigns a company lead.
  owner_membership_id uuid,
  claim_expires_at timestamptz,
  stage public.lead_stage not null default 'new',
  next_follow_up_at timestamptz,
  interest_location_id uuid references public.locations (id) on delete restrict,
  interest_plot_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, brought_by_membership_id) references public.memberships (tenant_id, id) on delete restrict,
  foreign key (tenant_id, owner_membership_id) references public.memberships (tenant_id, id) on delete restrict,
  foreign key (tenant_id, interest_plot_id) references public.plots (tenant_id, id) on delete restrict
);
create index leads_owner on public.leads (tenant_id, owner_membership_id);

-- Phone numbers live apart from the lead: RLS hides rows, not columns.
create table public.lead_contacts (
  lead_id uuid primary key,
  tenant_id uuid not null,
  phone text not null check (phone ~ '^\+[1-9]\d{7,14}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, phone),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id) on delete restrict
);

create table public.lead_events (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  lead_id uuid not null,
  kind text not null,
  actor_membership_id uuid,
  -- Never put a name or phone number here: these rows cannot be deleted.
  detail jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id) on delete restrict,
  foreign key (tenant_id, actor_membership_id) references public.memberships (tenant_id, id) on delete restrict
);
create index lead_events_lead on public.lead_events (lead_id, created_at);

-- ---------------------------------------------------------------- visits (behaviour arrives in Phase 2)
create table public.visit_slots (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  starts_at time not null,
  ends_at time not null check (ends_at > starts_at),
  capacity integer not null check (capacity between 1 and 100),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id)
);

create table public.visits (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  lead_id uuid not null,
  agent_membership_id uuid,
  slot_id uuid not null,
  visit_date date not null,
  mode public.visit_mode not null default 'on_site',
  status public.visit_status not null default 'requested',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id) on delete restrict,
  foreign key (tenant_id, agent_membership_id) references public.memberships (tenant_id, id) on delete restrict,
  foreign key (tenant_id, slot_id) references public.visit_slots (tenant_id, id) on delete restrict
);
create index visits_agent_day on public.visits (tenant_id, agent_membership_id, visit_date);

create table public.visit_plots (
  tenant_id uuid not null,
  visit_id uuid not null,
  plot_id uuid not null,
  position smallint not null check (position between 1 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (visit_id, plot_id),
  unique (visit_id, position),
  foreign key (tenant_id, visit_id) references public.visits (tenant_id, id) on delete restrict,
  foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict
);
create index visit_plots_plot on public.visit_plots (plot_id);

create table public.visit_confirmations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  visit_id uuid not null,
  token_hash text not null unique,
  shown_text text not null,
  expires_at timestamptz not null,
  opened_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, visit_id) references public.visits (tenant_id, id) on delete restrict
);

create table public.visit_locations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  visit_id uuid not null,
  membership_id uuid not null,
  kind text not null check (kind in ('check_in', 'live')),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy_m real not null check (accuracy_m >= 0),
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, visit_id) references public.visits (tenant_id, id) on delete restrict,
  foreign key (tenant_id, membership_id) references public.memberships (tenant_id, id) on delete restrict
);
create index visit_locations_visit on public.visit_locations (visit_id, recorded_at);

-- ---------------------------------------------------------------- audit
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants (id) on delete restrict,
  actor_user_id uuid references auth.users (id),
  action text not null,
  entity text not null,
  entity_id uuid,
  -- Never put a name or phone number here: these rows cannot be deleted.
  detail jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index audit_log_tenant on public.audit_log (tenant_id, created_at desc);

create trigger append_only before update or delete on public.lead_events for each row execute function private.append_only();
create trigger append_only before update or delete on public.audit_log for each row execute function private.append_only();
create trigger no_truncate before truncate on public.lead_events for each statement execute function private.append_only();
create trigger no_truncate before truncate on public.audit_log for each statement execute function private.append_only();

do $$
declare t text;
begin
  for t in
    select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'updated_at' and c.table_name not in ('lead_events', 'audit_log')
  loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t);
  end loop;
  for t in
    select c.table_name from information_schema.columns c
    where c.table_schema = 'public' and c.column_name = 'tenant_id' and c.table_name not in ('lead_events', 'audit_log')
  loop
    execute format('create trigger keep_tenant before update on public.%I for each row execute function private.keep_tenant()', t);
  end loop;
end $$;
