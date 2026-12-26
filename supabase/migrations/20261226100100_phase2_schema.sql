-- Phase 2: publishing rules, leads, visits, deals and commission.
create extension if not exists pg_cron;

alter table public.tenant_settings
  add column max_leads_per_agent_day integer not null default 30 check (max_leads_per_agent_day between 1 and 500);

alter table public.plots
  add column rera_project_number text check (length(rera_project_number) <= 100),
  add column rera_not_needed_reason text check (length(rera_not_needed_reason) <= 300),
  add column published_at timestamptz;

alter table public.leads
  add column phone_last3 text not null default '' check (phone_last3 ~ '^\d{0,3}$'),
  add column note text not null default '' check (length(note) <= 1000),
  add column assigned_at timestamptz,
  add column last_activity_at timestamptz not null default now(),
  -- Set when a claim ran out. The lead is then the company's, and an agent may bring it again.
  add column lapsed_at timestamptz,
  add column linked_lead_id uuid,
  add foreign key (tenant_id, linked_lead_id) references public.leads (tenant_id, id) on delete restrict;
comment on column public.leads.brought_by_membership_id is 'Who brought the buyer. Null for company leads. Changes only when a lapsed lead is brought again.';

alter table public.visits
  add column started_at timestamptz,
  add column completed_at timestamptz,
  add column cancel_reason text check (length(cancel_reason) <= 300),
  add column created_by_membership_id uuid,
  add foreign key (tenant_id, created_by_membership_id) references public.memberships (tenant_id, id) on delete restrict;
create index visits_slot on public.visits (slot_id, visit_date);

alter table public.visit_plots
  add column seen_before boolean not null default false,
  add column checked_in_at timestamptz,
  add column override_reason text check (length(override_reason) <= 300);

-- snapshot: facts fixed by the database when the link was made. shown_text: the exact words on screen when the buyer agreed.
alter table public.visit_confirmations
  alter column shown_text drop not null,
  add column snapshot jsonb not null default '{}',
  add column revoked_at timestamptz,
  add column issuer_device text,
  add column opened_device text,
  add column flagged boolean not null default false;

alter table public.visit_locations
  drop constraint visit_locations_kind_check,
  add constraint visit_locations_kind_check check (kind in ('check_in', 'refused', 'live')),
  add column plot_id uuid,
  add column distance_m real,
  add foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict;

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  kind text not null,
  -- Null means the owner and managers.
  membership_id uuid,
  lead_id uuid,
  visit_id uuid,
  actor_membership_id uuid,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, dedupe_key),
  foreign key (tenant_id, membership_id) references public.memberships (tenant_id, id) on delete restrict,
  foreign key (tenant_id, actor_membership_id) references public.memberships (tenant_id, id) on delete restrict,
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id) on delete restrict,
  foreign key (tenant_id, visit_id) references public.visits (tenant_id, id) on delete restrict
);
create index alerts_open on public.alerts (tenant_id, created_at desc) where read_at is null;

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  lead_id uuid not null,
  visit_id uuid,
  kind text not null,
  wording_version text not null,
  wording text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id) on delete restrict,
  foreign key (tenant_id, visit_id) references public.visits (tenant_id, id) on delete restrict
);

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  plot_id uuid not null,
  lead_id uuid not null,
  price_paise bigint not null check (price_paise > 0),
  status text not null default 'active' check (status in ('active', 'cancelled')),
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict,
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id) on delete restrict,
  foreign key (tenant_id, created_by_membership_id) references public.memberships (tenant_id, id) on delete restrict
);
create unique index deals_one_active_per_plot on public.deals (plot_id) where status = 'active';

-- Apart from deals because managers see deals but not rates. Copied at creation, so later settings never change an old deal.
create table public.deal_terms (
  deal_id uuid primary key,
  tenant_id uuid not null,
  buyer_brokerage_bps integer not null check (buyer_brokerage_bps between 0 and 10000),
  seller_brokerage_bps integer not null check (seller_brokerage_bps between 0 and 10000),
  buyer_due_paise bigint not null check (buyer_due_paise >= 0),
  seller_due_paise bigint not null check (seller_due_paise >= 0),
  agent_share_kind text not null check (agent_share_kind in ('own', 'company', 'none')),
  agent_share_bps integer check (agent_share_bps between 0 and 10000),
  agent_change_reason text check (length(agent_change_reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, deal_id) references public.deals (tenant_id, id) on delete restrict
);

create table public.deal_receipts (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  deal_id uuid not null,
  side text not null check (side in ('buyer', 'seller')),
  -- Negative rows correct a mistake.
  amount_paise bigint not null check (amount_paise <> 0),
  received_on date not null,
  recorded_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, deal_id) references public.deals (tenant_id, id) on delete restrict,
  foreign key (tenant_id, recorded_by_membership_id) references public.memberships (tenant_id, id) on delete restrict
);
create index deal_receipts_deal on public.deal_receipts (deal_id);

create table public.commissions (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  deal_id uuid not null unique,
  membership_id uuid not null,
  -- Null until the owner sets a missing company-lead share.
  total_paise bigint check (total_paise >= 0),
  payable_paise bigint not null default 0 check (payable_paise >= 0),
  paid_paise bigint not null default 0 check (paid_paise >= 0),
  status text not null default 'waiting' check (status in ('rate_needed', 'waiting', 'payable', 'part_paid', 'paid', 'cancelled')),
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, deal_id) references public.deals (tenant_id, id) on delete restrict,
  foreign key (tenant_id, membership_id) references public.memberships (tenant_id, id) on delete restrict
);
create index commissions_member on public.commissions (tenant_id, membership_id);

create table public.commission_payments (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  commission_id uuid not null,
  amount_paise bigint not null check (amount_paise > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, commission_id) references public.commissions (tenant_id, id) on delete restrict
);

create table public.disputes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  lead_id uuid not null,
  reason text not null check (length(btrim(reason)) between 3 and 500),
  resolution text check (length(resolution) <= 500),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id) on delete restrict
);

do $$
declare t text;
begin
  foreach t in array array['alerts', 'deals', 'deal_terms', 'commissions', 'disputes'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t);
    execute format('create trigger keep_tenant before update on public.%I for each row execute function private.keep_tenant()', t);
  end loop;
  foreach t in array array['consents', 'deal_receipts', 'commission_payments'] loop
    execute format('create trigger append_only before update or delete on public.%I for each row execute function private.append_only()', t);
    execute format('create trigger no_truncate before truncate on public.%I for each statement execute function private.append_only()', t);
  end loop;
  foreach t in array array['alerts', 'consents', 'deals', 'deal_terms', 'deal_receipts', 'commissions', 'commission_payments', 'disputes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
end $$;

create policy read on public.alerts for select to authenticated using (
  (membership_id is null and private.has_role(tenant_id, 'owner', 'manager')) or membership_id = private.my_membership(tenant_id));
create policy read on public.consents for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));
create policy read on public.deals for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));
create policy read on public.deal_terms for select to authenticated using (private.has_role(tenant_id, 'owner'));
create policy read on public.deal_receipts for select to authenticated using (private.has_role(tenant_id, 'owner'));
create policy read on public.commissions for select to authenticated using (private.has_role(tenant_id, 'owner') or membership_id = private.my_membership(tenant_id));
create policy read on public.commission_payments for select to authenticated using (
  exists (select 1 from public.commissions c where c.id = commission_id and c.tenant_id = commission_payments.tenant_id));
create policy read on public.disputes for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));

grant insert (rera_project_number, rera_not_needed_reason), update (rera_project_number, rera_not_needed_reason) on public.plots to authenticated;
grant update (max_leads_per_agent_day) on public.tenant_settings to authenticated;
grant select (revoked_at, flagged) on public.visit_confirmations to authenticated;

grant insert (tenant_id, starts_at, ends_at, capacity), update (starts_at, ends_at, capacity, is_active) on public.visit_slots to authenticated;
create policy staff_insert on public.visit_slots for insert to authenticated with check (private.has_role(tenant_id, 'owner', 'manager'));
create policy staff_update on public.visit_slots for update to authenticated using (private.has_role(tenant_id, 'owner', 'manager')) with check (private.has_role(tenant_id, 'owner', 'manager'));

grant delete on public.plot_media to authenticated;
grant insert (tenant_id, plot_id, kind, path, alt, sort_order) on public.plot_media to authenticated;
create policy staff_insert on public.plot_media for insert to authenticated with check (private.has_role(tenant_id, 'owner', 'manager') and path like tenant_id || '/' || plot_id || '/%');
create policy staff_delete on public.plot_media for delete to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));

-- ---------------------------------------------------------------- files: private buckets, first folder is the tenant
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('plot-media', 'plot-media', false, 4194304, '{image/webp}'),
  ('plot-documents', 'plot-documents', false, 4194304, '{application/pdf,image/webp}')
on conflict (id) do nothing;

create function private.path_tenant(p_name text) returns uuid language sql immutable set search_path = '' as $$
  select case when p_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[^/]+$' then split_part(p_name, '/', 1)::uuid end;
$$;
grant execute on function private.path_tenant(text) to authenticated;

create policy media_read on storage.objects for select to authenticated using (bucket_id = 'plot-media' and private.is_member(private.path_tenant(name)));
create policy media_insert on storage.objects for insert to authenticated with check (bucket_id = 'plot-media' and private.has_role(private.path_tenant(name), 'owner', 'manager'));
create policy media_delete on storage.objects for delete to authenticated using (bucket_id = 'plot-media' and private.has_role(private.path_tenant(name), 'owner', 'manager'));
create policy documents_read on storage.objects for select to authenticated using (bucket_id = 'plot-documents' and private.has_role(private.path_tenant(name), 'owner', 'manager'));
create policy documents_insert on storage.objects for insert to authenticated with check (bucket_id = 'plot-documents' and private.has_role(private.path_tenant(name), 'owner'));
