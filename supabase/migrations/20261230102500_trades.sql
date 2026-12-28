-- Not only dealers: small developers with their own projects, and people who build, design and advise. What they do is a row, never a word in the code.
create table public.trades (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60 and slug <> 'all'),
  name_en text not null check (length(btrim(name_en)) between 2 and 60),
  name_hi text not null default '' check (length(name_hi) <= 60),
  sort_order integer not null default 100 check (sort_order between 0 and 9999),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.trades (slug, name_en, name_hi, sort_order) values
  ('building-contractor', 'Building contractor', 'भवन ठेकेदार', 10), ('interior-designer', 'Interior designer', 'इंटीरियर डिज़ाइनर', 20), ('vastu-consultant', 'Vastu consultant', 'वास्तु सलाहकार', 30),
  ('architect', 'Architect', 'आर्किटेक्ट', 40), ('civil-engineer', 'Civil and structural engineer', 'सिविल और स्ट्रक्चरल इंजीनियर', 50), ('land-surveyor', 'Land surveyor', 'ज़मीन सर्वेयर', 60),
  ('electrician', 'Electrician', 'इलेक्ट्रीशियन', 70), ('plumber', 'Plumber', 'प्लंबर', 80), ('carpenter', 'Carpenter and modular kitchen', 'बढ़ई और मॉड्यूलर किचन', 90), ('painter', 'Painter', 'पेंटर', 100),
  ('tiles-and-flooring', 'Tiles and flooring', 'टाइल और फ़र्श', 110), ('waterproofing', 'Waterproofing', 'वॉटरप्रूफ़िंग', 120), ('borewell', 'Borewell', 'बोरवेल', 130), ('gardener', 'Gardener and landscaping', 'माली और लैंडस्केपिंग', 140), ('solar', 'Solar panels', 'सोलर पैनल', 150);

-- A dealer sells for others, a developer sells what they build. Empty means this business sells no property.
alter table public.tenants add column property_role text default 'dealer' check (property_role in ('dealer', 'developer'));

create table public.tenant_trades (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  trade_id uuid not null references public.trades (id) on delete restrict,
  -- What the business wants. Visitors see it only while there is paid time as well.
  shown boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, trade_id)
);
create table public.offerings (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  trade_id uuid not null,
  name text not null check (length(btrim(name)) between 2 and 80),
  detail text not null default '' check (length(detail) <= 500),
  price_paise bigint check (price_paise between 1 and 100000000000),
  price_unit text not null default 'job' check (price_unit in ('job', 'sqft', 'day', 'visit', 'room', 'month', 'item')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, trade_id) references public.tenant_trades (tenant_id, trade_id) on delete restrict,
  unique (tenant_id, id)
);
create index on public.offerings (tenant_id, trade_id);
create function private.good_work_photos(p_tenant uuid, p_photos text[]) returns boolean language sql immutable set search_path = '' as $$
  select cardinality(p_photos) between 1 and 6 and not exists (select 1 from unnest(p_photos) x where x is null or x !~ ('^' || p_tenant || '/[0-9a-f-]{36}\.webp$'));
$$;
-- Work that was done. Shown only on the owner's word that it is their own.
create table public.works (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  trade_id uuid not null,
  title text not null check (length(btrim(title)) between 2 and 80),
  detail text not null default '' check (length(detail) <= 1000),
  place text not null default '' check (length(place) <= 80),
  done_year integer check (done_year between 1950 and 2200),
  photos text[] not null,
  permitted_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tenant_id, trade_id) references public.tenant_trades (tenant_id, trade_id) on delete restrict,
  check (private.good_work_photos(tenant_id, photos)),
  unique (tenant_id, id)
);
create index on public.works (tenant_id, created_at desc);

alter table public.credit_ledger add column trade_id uuid references public.trades (id) on delete restrict, drop constraint credit_ledger_kind_check, drop constraint credit_ledger_check;
alter table public.credit_ledger add constraint credit_ledger_kind_check check (kind in ('starter', 'purchase', 'transfer', 'listing', 'exempt', 'opening', 'adjust', 'care', 'trade')),
  add constraint credit_ledger_check check (case kind when 'starter' then delta > 0 when 'purchase' then delta > 0 and payment_id is not null when 'transfer' then delta > 0 and transfer_id is not null
    when 'listing' then delta = -1 and plot_id is not null when 'adjust' then delta <> 0 and note <> '' when 'care' then delta <= 0 and care_job_id is not null when 'trade' then delta <= 0 and trade_id is not null else delta = 0 and plot_id is not null end);
-- The time a trade was paid for, like listing_periods for a property.
create table public.trade_periods (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  trade_id uuid not null,
  ledger_id uuid not null unique,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  created_at timestamptz not null default now(),
  foreign key (tenant_id, trade_id) references public.tenant_trades (tenant_id, trade_id) on delete restrict,
  foreign key (tenant_id, ledger_id) references public.credit_ledger (tenant_id, id) on delete restrict
);
create index on public.trade_periods (tenant_id, trade_id, ends_at desc);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('works', 'works', false, 4194304, '{image/webp}') on conflict (id) do nothing;
create function private.works_office(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select case when p_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f-]{36}\.webp$' then private.has_role(split_part(p_name, '/', 1)::uuid, 'owner', 'manager') else false end;
$$;
create policy works_read on storage.objects for select to authenticated using (bucket_id = 'works' and private.works_office(name));
create policy works_insert on storage.objects for insert to authenticated with check (bucket_id = 'works' and private.works_office(name));
create policy works_delete on storage.objects for delete to authenticated using (bucket_id = 'works' and private.works_office(name));

do $$ declare t text; begin
  foreach t in array array['tenant_trades', 'offerings', 'works', 'trade_periods'] loop
    execute format('create trigger a_refuse_suspended before insert or update or delete on public.%I for each row execute function private.refuse_suspended()', t);
    execute format('create trigger keep_tenant before update on public.%I for each row execute function private.keep_tenant()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('create policy office_read on public.%I for select to authenticated using (private.has_role(tenant_id, ''owner'', ''manager''))', t);
    if t <> 'trade_periods' then execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t); end if;
  end loop;
end $$;
grant insert (tenant_id, trade_id, name, detail, price_paise, price_unit, is_active), update (name, detail, price_paise, price_unit, is_active), delete on public.offerings to authenticated;
create policy office_insert on public.offerings for insert to authenticated with check (private.has_role(tenant_id, 'owner', 'manager'));
create policy office_update on public.offerings for update to authenticated using (private.has_role(tenant_id, 'owner', 'manager')) with check (private.has_role(tenant_id, 'owner', 'manager'));
create policy office_delete on public.offerings for delete to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));
grant insert (tenant_id, trade_id, title, detail, place, done_year, photos, permitted_at), delete on public.works to authenticated;
create policy office_insert on public.works for insert to authenticated with check (private.has_role(tenant_id, 'owner', 'manager'));
create policy office_delete on public.works for delete to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));
-- The list of trades is the same for everybody. Only the platform admin changes it.
create trigger touch before update on public.trades for each row execute function private.touch_updated_at();
alter table public.trades enable row level security;
revoke all on public.trades from public, anon, authenticated;
grant select on public.trades to authenticated;
grant all on public.trades to service_role;
create policy read on public.trades for select to authenticated using (true);

create function public.save_trade(p_trade uuid, p_slug text, p_name_en text, p_name_hi text, p_sort integer, p_active boolean) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform private.require_platform_admin();
  -- The slug stays: it is part of addresses people have kept.
  if p_trade is null then insert into public.trades (slug, name_en, name_hi, sort_order, is_active) values (p_slug, btrim(p_name_en), btrim(coalesce(p_name_hi, '')), p_sort, p_active) returning id into v;
  else update public.trades set name_en = btrim(p_name_en), name_hi = btrim(coalesce(p_name_hi, '')), sort_order = p_sort, is_active = p_active where id = p_trade returning id into v; end if;
  if v is null then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.audit(null, 'save', 'trades', v);
end $$;
create function private.trade_credits() returns integer language sql stable security definer set search_path = '' as $$ select coalesce((private.setting('trade_credits'))::integer, 1); $$;
create function public.save_trade_credits(p_credits integer) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if p_credits is null or p_credits not between 0 and 50 then raise exception 'bad_value' using errcode = '22023'; end if;
  insert into public.platform_settings (key, value) values ('trade_credits', to_jsonb(p_credits)) on conflict (key) do update set value = excluded.value;
  perform private.audit(null, 'save', 'trade_credits', null, jsonb_build_object('credits', p_credits));
end $$;

-------------------------------------------------------- what a business does

create function private.set_business(p_tenant uuid, p_role text, p_trades uuid[]) returns void language plpgsql security definer set search_path = '' as $$
declare v_new uuid[] := array(select distinct x from unnest(coalesce(p_trades, '{}')) x where x is not null);
begin
  if p_role is not null and p_role not in ('dealer', 'developer') then raise exception 'bad_value' using errcode = '22023'; end if;
  if p_role is null and cardinality(v_new) = 0 then raise exception 'nothing_offered' using errcode = '23514'; end if;
  if cardinality(v_new) > 8 then raise exception 'too_many_trades' using errcode = '23514'; end if;
  if p_role is null and exists (select 1 from public.plots p where p.tenant_id = p_tenant and p.status = 'published') then raise exception 'property_live' using errcode = '23514'; end if;
  if exists (select 1 from unnest(v_new) x where not exists (select 1 from public.trades d where d.id = x and (d.is_active or exists (select 1 from public.tenant_trades o where o.tenant_id = p_tenant and o.trade_id = x)))) then raise exception 'bad_value' using errcode = '22023'; end if;
  -- What was paid for or written about stays on record, so such a trade is hidden and not removed.
  if exists (select 1 from public.tenant_trades o where o.tenant_id = p_tenant and o.trade_id <> all (v_new) and (exists (select 1 from public.offerings f where f.tenant_id = p_tenant and f.trade_id = o.trade_id)
      or exists (select 1 from public.works w where w.tenant_id = p_tenant and w.trade_id = o.trade_id) or exists (select 1 from public.trade_periods e where e.tenant_id = p_tenant and e.trade_id = o.trade_id))) then raise exception 'trade_in_use' using errcode = '23514'; end if;
  update public.tenants set property_role = p_role where id = p_tenant;
  delete from public.tenant_trades o where o.tenant_id = p_tenant and o.trade_id <> all (v_new);
  insert into public.tenant_trades (tenant_id, trade_id) select p_tenant, x from unnest(v_new) x on conflict do nothing;
end $$;
create function public.save_business(p_tenant uuid, p_role text, p_trades uuid[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  perform private.set_business(p_tenant, p_role, p_trades);
  perform private.audit(p_tenant, 'save', 'business', p_tenant, jsonb_build_object('role', p_role, 'trades', cardinality(p_trades)));
end $$;

-- Whoever sells no property publishes none, whichever way they ask.
create function private.sells_property() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'published' and old.status is distinct from 'published' and exists (select 1 from public.tenants t where t.id = new.tenant_id and t.property_role is null) then raise exception 'not_allowed' using errcode = '42501'; end if;
  return new;
end $$;
create trigger sells_property before update of status on public.plots for each row execute function private.sells_property();

-------------------------------------------------------- paid time

create function private.trade_paid_until(p_tenant uuid, p_trade uuid) returns timestamptz language sql stable security definer set search_path = '' as $$
  select max(e.ends_at) from public.trade_periods e where e.tenant_id = p_tenant and e.trade_id = p_trade and e.ends_at > now();
$$;
create function private.trade_live(p_tenant uuid, p_trade uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tenant_trades o join public.trades d on d.id = o.trade_id where o.tenant_id = p_tenant and o.trade_id = p_trade and o.shown and d.is_active)
    and exists (select 1 from public.offerings f where f.tenant_id = p_tenant and f.trade_id = p_trade and f.is_active) and private.trade_paid_until(p_tenant, p_trade) is not null;
$$;
/* Inside the transaction that puts the trade on the website. The lock on the tenant makes two of them take turns. */
create function private.spend_trade(p_tenant uuid, p_trade uuid, p_from timestamptz) returns void language plpgsql security definer set search_path = '' as $$
declare v_exempt boolean; v_entry uuid; n integer := private.trade_credits();
begin
  select t.billing_exempt into v_exempt from public.tenants t where t.id = p_tenant for update;
  if not v_exempt and private.credit_balance(p_tenant) < n then raise exception 'trade_no_credits' using errcode = '23514'; end if;
  insert into public.credit_ledger (tenant_id, kind, delta, trade_id, actor_user_id) values (p_tenant, 'trade', case when v_exempt then 0 else -n end, p_trade, (select auth.uid())) returning id into v_entry;
  insert into public.trade_periods (tenant_id, trade_id, ledger_id, starts_at, ends_at) values (p_tenant, p_trade, v_entry, p_from, p_from + make_interval(days => (private.setting('listing_days'))::integer));
end $$;
create function private.own_trade(p_tenant uuid, p_trade uuid) returns public.tenant_trades language plpgsql security definer set search_path = '' as $$
declare v public.tenant_trades;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  perform 1 from public.tenants t where t.id = p_tenant for update;
  select * into v from public.tenant_trades o where o.tenant_id = p_tenant and o.trade_id = p_trade for update;
  if v.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  return v;
end $$;
/* Time that is already paid costs nothing again. */
create function public.publish_trade(p_tenant uuid, p_trade uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v public.tenant_trades := private.own_trade(p_tenant, p_trade);
begin
  if not exists (select 1 from public.trades d where d.id = p_trade and d.is_active) then raise exception 'bad_value' using errcode = '22023'; end if;
  if not exists (select 1 from public.offerings f where f.tenant_id = p_tenant and f.trade_id = p_trade and f.is_active) then raise exception 'trade_needs_service' using errcode = '23514'; end if;
  if not exists (select 1 from public.tenant_locations l where l.tenant_id = p_tenant) then raise exception 'trade_needs_area' using errcode = '23514'; end if;
  if private.trade_paid_until(p_tenant, p_trade) is null then perform private.spend_trade(p_tenant, p_trade, now()); end if;
  update public.tenant_trades set shown = true where id = v.id;
  perform private.audit(p_tenant, 'publish', 'tenant_trades', v.id);
end $$;
create function public.hide_trade(p_tenant uuid, p_trade uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v public.tenant_trades := private.own_trade(p_tenant, p_trade);
begin
  update public.tenant_trades set shown = false where id = v.id;
  perform private.audit(p_tenant, 'hide', 'tenant_trades', v.id);
end $$;
create function public.renew_trade(p_tenant uuid, p_trade uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v public.tenant_trades := private.own_trade(p_tenant, p_trade); v_until timestamptz := private.trade_paid_until(p_tenant, p_trade);
begin
  if v_until is null then raise exception 'plot_wrong_status' using errcode = '23514'; end if;
  if v_until > now() + interval '7 days' then raise exception 'renew_too_early' using errcode = '23514'; end if;
  perform private.spend_trade(p_tenant, p_trade, v_until);
  perform private.audit(p_tenant, 'renew', 'tenant_trades', v.id);
end $$;
/* What the buttons will cost. A manager learns whether there is enough, not how much. */
create function public.trade_quote(p_tenant uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_exempt boolean;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select t.billing_exempt into v_exempt from public.tenants t where t.id = p_tenant;
  return jsonb_build_object('credits', private.trade_credits(), 'days', private.setting('listing_days'), 'exempt', v_exempt, 'enough', v_exempt or private.credit_balance(p_tenant) >= private.trade_credits(),
    'trades', (select coalesce(jsonb_agg(jsonb_build_object('id', o.trade_id, 'live', private.trade_live(p_tenant, o.trade_id), 'paidUntil', private.trade_paid_until(p_tenant, o.trade_id))), '[]') from public.tenant_trades o where o.tenant_id = p_tenant));
end $$;
create function private.run_trade_periods() returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select o.id, o.tenant_id, private.trade_paid_until(o.tenant_id, o.trade_id) as until, private.tenant_zone(o.tenant_id) as zone from public.tenant_trades o where o.shown for update of o skip locked loop
    if r.until is null then
      update public.tenant_trades set shown = false where id = r.id;
      perform private.audit(r.tenant_id, 'expire', 'tenant_trades', r.id);
      perform private.alert(r.tenant_id, 'trade_ended', to_char(now() at time zone r.zone, 'YYYY-MM-DD'));
    elsif r.until < now() + interval '1 day' then perform private.alert(r.tenant_id, 'trade_last_day', to_char(r.until at time zone r.zone, 'YYYY-MM-DD'));
    elsif r.until < now() + interval '5 days' then perform private.alert(r.tenant_id, 'trade_ending', to_char(r.until at time zone r.zone, 'YYYY-MM-DD'));
    end if;
  end loop;
end $$;
select cron.schedule('trade-periods', '*/5 * * * *', 'select private.run_trade_periods()');

-------------------------------------------------------- on the business's own website

alter table public.tenant_settings drop constraint tenant_settings_site_pages_check;
update public.tenant_settings set site_pages = site_pages || array['services', 'works'];
alter table public.tenant_settings add constraint tenant_settings_site_pages_check check (site_pages <@ array['about', 'find', 'services', 'works', 'careers', 'projects', 'post-property', 'property-care', 'post-requirement', 'area-converter', 'emi-calculator', 'testimonials'] and cardinality(site_pages) <= 12),
  alter column site_pages set default array['about', 'find', 'services', 'works', 'careers', 'projects', 'post-property', 'property-care', 'post-requirement', 'area-converter', 'emi-calculator', 'testimonials'];

create function private.public_trades(p_tenant uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'slug', d.slug, 'name_en', d.name_en, 'name_hi', d.name_hi,
      'offerings', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'name', f.name, 'detail', f.detail, 'pricePaise', f.price_paise, 'per', f.price_unit) order by f.created_at), '[]')
        from (select * from public.offerings f where f.tenant_id = p_tenant and f.trade_id = d.id and f.is_active order by f.created_at limit 60) f)) order by d.sort_order, d.name_en), '[]')
  from public.tenant_trades o join public.trades d on d.id = o.trade_id where o.tenant_id = p_tenant and private.trade_live(p_tenant, d.id);
$$;
create function private.public_works(p_tenant uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'title', w.title, 'detail', w.detail, 'place', w.place, 'year', w.done_year, 'photos', cardinality(w.photos), 'trade', w.trade_id) order by w.created_at desc), '[]')
  from (select * from public.works w where w.tenant_id = p_tenant and private.trade_live(p_tenant, w.trade_id) order by w.created_at desc limit 60) w;
$$;
create function public.public_work_photo(p_tenant uuid, p_work uuid, p_no integer) returns text language sql stable security definer set search_path = '' as $$
  select w.photos[p_no] from public.works w where w.id = p_work and w.tenant_id = p_tenant and private.trade_live(p_tenant, w.trade_id);
$$;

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
    'services', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'name', c.name, 'detail', c.detail, 'pricePaise', c.price_paise, 'months', c.months) order by array_position(array['check', 'care', 'caretaker', 'work'], c.kind), c.price_paise nulls last, c.created_at), '[]') from public.care_services c where c.tenant_id = p_tenant and c.is_active),
    'trades', private.public_trades(p_tenant), 'works', private.public_works(p_tenant), 'heroModel', t.hero_model, 'heroPlots', to_jsonb(t.hero_plots), 'assetVersion', extract(epoch from t.updated_at)::bigint, 'areaTitle', s.area_title_template,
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
CREATE OR REPLACE FUNCTION public.resolve_host(p_host text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'tenantId', t.id, 'slug', t.slug, 'name', t.name, 'accent', t.accent, 'scenery', t.scenery, 'logoPath', t.logo_path,
    'contactPhone', t.contact_phone, 'status', t.status, 'kind', d.kind, 'isSample', t.is_sample, 'sells', t.property_role,
    'reraNumber', (select r.number from public.tenant_rera_registrations r where r.tenant_id = t.id
                     and r.state_id in (select p.id from public.tenant_locations tl, private.location_path(tl.location_id) p
                                        where tl.tenant_id = t.id and tl.is_default and p.level = 'state')),
    'defaultCity', (select l.name_en from public.tenant_locations tl join public.locations l on l.id = tl.location_id
                      where tl.tenant_id = t.id and tl.is_default),
    'homeTitle', s.home_title_template, 'headline', s.headline_template,
    'primaryHost', (select p.hostname from public.tenant_domains p where p.tenant_id = t.id and p.is_primary and p.status = 'live'),
    -- Only while the new address works. If it breaks, the old one answers again.
    'movedTo', (select n.hostname from public.tenant_domains n where n.tenant_id = t.id and n.hostname = d.moved_to and n.status = 'live' and n.error_code is null))
  from public.tenant_domains d
  join public.tenants t on t.id = d.tenant_id
  left join public.tenant_settings s on s.tenant_id = t.id
  where d.hostname = p_host and (d.kind = 'preview' or d.status = 'live');
$function$;
alter table public.enquiries drop constraint enquiries_kind_check, add constraint enquiries_kind_check check (kind in ('requirement', 'property', 'job', 'service'));
CREATE OR REPLACE FUNCTION public.send_enquiry(p_tenant uuid, p_host text, p_kind text, p_name text, p_phone text, p_type text, p_area uuid, p_amount bigint, p_job uuid, p_message text, p_consent text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id uuid; v_job text := '';
begin
  if not exists (select 1 from public.tenant_domains d join public.tenants t on t.id = d.tenant_id where d.tenant_id = p_tenant and d.hostname = p_host and d.status = 'live' and t.status <> 'suspended')
     or not exists (select 1 from public.tenant_settings s where s.tenant_id = p_tenant and case p_kind when 'requirement' then 'post-requirement' when 'property' then 'post-property' when 'service' then 'services' else 'careers' end = any (s.site_pages)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_area is not null and not exists (select 1 from public.tenant_locations tl where tl.tenant_id = p_tenant and tl.location_id = p_area) then raise exception 'location_not_available' using errcode = '22023'; end if;
  if p_kind = 'job' then
    select i.title into v_job from public.site_items i where i.id = p_job and i.tenant_id = p_tenant and i.kind = 'job';
    if v_job is null then raise exception 'not_found' using errcode = '22023'; end if;
  end if;
  -- A service by its own id, or a whole trade. Both only while they are on the website.
  if p_kind = 'service' then
    select f.name into v_job from public.offerings f where f.id = p_job and f.tenant_id = p_tenant and f.is_active and private.trade_live(p_tenant, f.trade_id);
    if v_job is null then select d.name_en into v_job from public.trades d where d.id = p_job and private.trade_live(p_tenant, d.id); end if;
    if v_job is null then raise exception 'not_found' using errcode = '22023'; end if;
  end if;
  insert into public.enquiries (tenant_id, kind, name, phone, property_type, location_id, amount_paise, job_title, message, consent)
    values (p_tenant, p_kind, btrim(p_name), p_phone, p_type, p_area, p_amount, v_job, btrim(coalesce(p_message, '')), p_consent) returning id into v_id;
  perform private.alert(p_tenant, 'enquiry', v_id::text);
end $function$;
CREATE OR REPLACE FUNCTION public.enquiry_to_lead(p_tenant uuid, p_enquiry uuid, p_area uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare e public.enquiries := private.enquiry_for(p_tenant, p_enquiry); r jsonb;
begin
  if e.kind not in ('requirement', 'service') or e.status <> 'open' then raise exception 'request_closed' using errcode = '23514'; end if;
  r := public.register_lead(p_tenant, e.phone, e.name, 'website', p_area, null, btrim(e.job_title || ' ' || e.message));
  if r ->> 'lead' is null then return r; end if;
  insert into public.consents (tenant_id, lead_id, kind, wording_version, wording) values (p_tenant, (r ->> 'lead')::uuid, 'enquiry', 'site-pages-1', e.consent);
  update public.enquiries set status = 'done', lead_id = (r ->> 'lead')::uuid, handled_at = now(), handled_by_membership_id = private.my_membership(p_tenant) where id = e.id;
  return r;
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
  if new.kind in ('lead_stale', 'claim_expiring', 'claim_lapsed', 'claim_lapsed_mine', 'privacy_due', 'listing_ending', 'listing_last_day', 'listing_ended', 'trade_ending', 'trade_last_day', 'trade_ended', 'care_due', 'care_late') then v_after := private.decent_time(new.tenant_id, now()); end if;
  for m in select x.id from public.memberships x where x.tenant_id = new.tenant_id and x.status = 'active'
    and (x.id = new.membership_id or (new.membership_id is null and x.role in ('owner', 'manager'))) loop
    perform private.push_member(new.tenant_id, m, new.kind, new.id::text, v_after, v_after + interval '12 hours', new.lead_id, new.visit_id, null, null, new.id);
  end loop;
  return null;
end $function$;
CREATE OR REPLACE FUNCTION public.platform_terms()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object('pricePaise', private.setting('listing_price_paise'), 'days', private.setting('listing_days'), 'freeCredits', private.setting('free_credits'), 'gstBps', private.setting('gst_bps'),
    'care', jsonb_build_object('check', private.care_credits('check'), 'care', private.care_credits('care'), 'work', private.care_credits('work')),
    'trade', private.trade_credits(), 'seller', private.setting('seller') - 'sac', 'open', coalesce(jsonb_typeof(private.setting('listing_price_paise')) = 'number' and jsonb_typeof(private.setting('gst_bps')) = 'number' and jsonb_typeof(private.setting('seller')) = 'object' and jsonb_typeof(private.setting('invoice_prefix')) = 'string', false));
$function$;
CREATE OR REPLACE FUNCTION public.setup_progress(p_tenant uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform private.require_role(p_tenant, 'owner');
  return (select jsonb_build_object('areas', exists (select 1 from public.tenant_locations tl join public.locations l on l.id = tl.location_id where tl.tenant_id = p_tenant and l.level = 'area'),
      'brand', t.logo_path is not null, 'details', s.legal_name <> '' and s.address <> '',
      'slots', exists (select 1 from public.visit_slots v where v.tenant_id = p_tenant and v.is_active),
      'plot', exists (select 1 from public.plots p where p.tenant_id = p_tenant), 'published', exists (select 1 from public.plots p where p.tenant_id = p_tenant and p.published_at is not null),
      'service', exists (select 1 from public.offerings f where f.tenant_id = p_tenant), 'serviceLive', exists (select 1 from public.trade_periods e where e.tenant_id = p_tenant),
      'domain', exists (select 1 from public.tenant_domains d where d.tenant_id = p_tenant and d.kind = 'custom' and d.status = 'live'))
    from public.tenants t join public.tenant_settings s on s.tenant_id = t.id where t.id = p_tenant);
end $function$;
CREATE OR REPLACE FUNCTION public.admin_tenants()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  perform private.require_platform_admin();
  return (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name', t.name, 'slug', t.slug, 'status', t.status, 'reason', t.suspended_reason, 'exempt', t.billing_exempt, 'sample', t.is_sample, 'since', t.created_at, 'role', t.property_role, 'trades', (select coalesce(jsonb_agg(d.name_en order by d.sort_order), '[]') from public.tenant_trades o join public.trades d on d.id = o.trade_id where o.tenant_id = t.id),
      'host', (select d.hostname from public.tenant_domains d where d.tenant_id = t.id and d.status = 'live' order by d.is_primary desc, d.kind desc limit 1),
      'live', (select count(*) from public.plots p where p.tenant_id = t.id and p.status = 'published'), 'plots', (select count(*) from public.plots p where p.tenant_id = t.id),
      'leads', (select count(*) from public.leads l where l.tenant_id = t.id), 'team', (select count(*) from public.memberships m where m.tenant_id = t.id and m.status = 'active'),
      'credits', private.credit_balance(t.id), 'care', (select count(*) from public.care_jobs c where c.tenant_id = t.id and c.status = 'sent'), 'paidPaise', (select coalesce(sum(p.total_paise), 0) from public.payments p where p.tenant_id = t.id and p.status = 'paid'),
      'reports', (select count(*) from public.abuse_reports a where a.tenant_id = t.id and a.status = 'open'),
      'supportUntil', (select max(g.expires_at) from public.support_grants g where g.tenant_id = t.id and g.revoked_at is null and g.expires_at > now())) order by t.created_at desc), '[]') from public.tenants t);
end $function$;
drop function public.create_tenant(uuid, text, text, text, text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.create_tenant(p_user uuid, p_person text, p_name text, p_slug text, p_accent text, p_contact text, p_lang text, p_base_host text, p_terms text, p_role text default 'dealer'::text, p_trades uuid[] default '{}'::uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_phone text; v_email text; v_id uuid; v_free integer := (private.setting('free_credits'))::integer;
begin
  perform 1 from auth.users u where u.id = p_user for update;
  select l.phone, l.email into v_phone, v_email from private.login_of(p_user) l;
  if v_phone is null and v_email is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if (select count(*) from public.tenants t where t.created_by = p_user) >= 3 then raise exception 'too_many_tenants' using errcode = '23514'; end if;
  if p_slug !~ '^[a-z0-9]([a-z0-9-]{1,40}[a-z0-9])$' or p_slug ~ '--' or p_slug = any (array['www', 'app', 'admin', 'api', 'mail', 'email', 'smtp', 'ftp', 'help', 'support', 'status', 'billing', 'pay', 'blog', 'docs', 'login', 'signup', 'test', 'demo', 'staging', 'cdn', 'static', 'assets', 'ns1', 'ns2']) then
    raise exception 'slug_not_possible' using errcode = '22023';
  end if;
  begin
    insert into public.tenants (slug, name, accent, contact_phone, languages, created_by) values (p_slug, btrim(p_name), p_accent, p_contact, array[p_lang], p_user) returning id into v_id;
    insert into public.tenant_domains (tenant_id, hostname, kind, status, is_primary) values (v_id, case when p_base_host like '%*%' then replace(p_base_host, '*', p_slug) else p_slug || '.' || p_base_host end, 'preview', 'live', true);
  exception when unique_violation then raise exception 'slug_taken' using errcode = '23505'; end;
  perform private.set_business(v_id, p_role, p_trades);
  -- A developer sells what they build, so nobody is asked to bring them property.
  if p_role = 'developer' then update public.tenant_settings set site_pages = array_remove(site_pages, 'post-property') where tenant_id = v_id; end if;
  insert into public.memberships (tenant_id, user_id, role, display_name, phone, email) values (v_id, p_user, 'owner', btrim(p_person), v_phone, v_email);
  if v_free > 0 and not exists (select 1 from public.credit_ledger l join public.tenants t on t.id = l.tenant_id where l.kind = 'starter' and t.created_by = p_user) then
    insert into public.credit_ledger (tenant_id, kind, delta, actor_user_id) values (v_id, 'starter', v_free, p_user);
  end if;
  insert into public.audit_log (tenant_id, actor_user_id, action, entity, entity_id, detail) values (v_id, p_user, 'signup', 'tenants', v_id, jsonb_build_object('terms', p_terms, 'role', p_role));
  return v_id;
end $function$;

-------------------------------------------------------- on the platform's website

CREATE OR REPLACE FUNCTION private.listed_tenants(p_samples boolean)
 RETURNS SETOF tenants
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select * from public.tenants t where t.property_role is not null and t.in_directory and t.status <> 'suspended' and (p_samples or not t.is_sample)
    and (t.verified_on is not null or exists (select 1 from public.plots p where p.tenant_id = t.id and p.status = 'published'));
$function$;
CREATE OR REPLACE FUNCTION public.public_directory(p_path text[], p_samples boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_place uuid; v_slug text;
begin
  select l.id into v_place from public.locations l where l.level = 'country' and l.is_active order by l.created_at limit 1;
  foreach v_slug in array p_path loop
    select l.id into v_place from public.locations l where l.parent_id = v_place and l.slug = v_slug and l.approval = 'approved' and l.is_active;
    if v_place is null then return null; end if;
  end loop;
  return (with recursive served as materialized (select * from private.dealer_places(p_samples)),
    shown as materialized (select x.id from private.location_path(v_place) x where x.level <> 'country' or cardinality(p_path) = 0 order by exists (select 1 from served s where s.location_id = x.id) desc, x.depth limit 1),
    dealers as materialized (select t.* from private.listed_tenants(p_samples) t join served s on s.tenant_id = t.id where s.location_id = (select id from shown)),
    live as materialized (select p.* from public.plots p join dealers d on d.id = p.tenant_id where p.status = 'published'),
    up as (select distinct v.location_id as start, v.location_id as id from live v union select up.start, (select l.parent_id from public.locations l where l.id = up.id) from up where up.id is not null),
    here as materialized (select v.id from live v join up on up.start = v.location_id and up.id = (select id from shown))
    select jsonb_build_object('path', private.place_chain(v_place), 'shown', private.place_chain((select id from shown)),
      'children', (select coalesce(jsonb_agg(jsonb_build_object('name_en', l.name_en, 'name_hi', l.name_hi, 'slug', l.slug, 'dealers', c.n) order by l.name_en), '[]')
        from (select s.location_id, count(*) as n from served s group by 1) c join public.locations l on l.id = c.location_id where l.parent_id = v_place),
      'dealers', (select coalesce(jsonb_agg(x.j order by x.verified desc, x.n desc, x.name), '[]') from (
        select d.name, cardinality(private.live_checks(d)) > 0 as verified, n.n, jsonb_build_object('name', d.name, 'role', d.property_role, 'host', h.host, 'logo', d.logo_path is not null, 'version', extract(epoch from d.updated_at)::bigint, 'accent', d.accent, 'live', n.n,
          'verifiedOn', d.verified_on, 'checks', to_jsonb(private.live_checks(d)),
          'places', (select coalesce(jsonb_agg(jsonb_build_object('name_en', q.name_en, 'name_hi', q.name_hi) order by q.level, q.name_en), '[]') from (
            select l.name_en, l.name_hi, l.level from public.tenant_locations tl join public.locations l on l.id = tl.location_id where tl.tenant_id = d.id and l.level = 'city' and l.approval = 'approved' order by l.name_en limit 4) q)) as j
        from dealers d
          join lateral (select m.hostname as host from public.tenant_domains m where m.tenant_id = d.id and m.status = 'live' and m.moved_to is null order by m.error_code is null desc, m.is_primary desc, m.kind desc limit 1) h on true
          cross join lateral (select count(*) as n from live v join here on here.id = v.id where v.tenant_id = d.id) n
        order by verified desc, n.n desc, d.name limit 200) x),
      'plots', (select coalesce(jsonb_agg(x.j order by x.published_at desc), '[]') from (
        select p.published_at, private.public_plot(p) - 'lat' - 'lng' || jsonb_build_object('dealer', jsonb_build_object('name', d.name, 'host', h.host, 'verified', cardinality(private.live_checks(d)) > 0)) as j
        from public.plots p join here on here.id = p.id join dealers d on d.id = p.tenant_id
          join lateral (select m.hostname as host from public.tenant_domains m where m.tenant_id = d.id and m.status = 'live' and m.moved_to is null order by m.error_code is null desc, m.is_primary desc, m.kind desc limit 1) h on true
        order by p.published_at desc limit 300) x)));
end $function$;
create function private.listed_trades(p_samples boolean) returns table (tenant_id uuid, trade_id uuid) language sql stable security definer set search_path = '' as $$
  select o.tenant_id, o.trade_id from public.tenant_trades o join public.tenants t on t.id = o.tenant_id where o.shown and t.in_directory and t.status <> 'suspended' and (p_samples or not t.is_sample) and private.trade_live(o.tenant_id, o.trade_id);
$$;
/* Every place these businesses work in, and every place above it. */
create function private.trade_places(p_samples boolean, p_trade uuid) returns table (tenant_id uuid, location_id uuid) language sql stable security definer set search_path = '' as $$
  with recursive who as (select distinct x.tenant_id from private.listed_trades(p_samples) x where p_trade is null or x.trade_id = p_trade),
  up as (
    select w.tenant_id, l.id from who w join public.tenant_locations tl on tl.tenant_id = w.tenant_id join public.locations l on l.id = tl.location_id where l.approval = 'approved' and l.is_active
    union select up.tenant_id, (select l.parent_id from public.locations l where l.id = up.id) from up where up.id is not null
  ) select up.tenant_id, up.id from up where up.id is not null;
$$;
create function private.tenant_host(p_tenant uuid) returns text language sql stable security definer set search_path = '' as $$
  select m.hostname from public.tenant_domains m where m.tenant_id = p_tenant and m.status = 'live' and m.moved_to is null order by m.error_code is null desc, m.is_primary desc, m.kind desc limit 1;
$$;
/* Contractors, designers and the like in one place. No slug means every trade. With nobody in the place itself, the nearest place above it that has somebody is shown. */
create function public.public_professionals(p_trade text, p_path text[], p_samples boolean) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_place uuid; v_slug text; v_trade public.trades;
begin
  if p_trade is not null then
    select * into v_trade from public.trades d where d.slug = p_trade and d.is_active;
    if v_trade.id is null then return null; end if;
  end if;
  select l.id into v_place from public.locations l where l.level = 'country' and l.is_active order by l.created_at limit 1;
  foreach v_slug in array p_path loop
    select l.id into v_place from public.locations l where l.parent_id = v_place and l.slug = v_slug and l.approval = 'approved' and l.is_active;
    if v_place is null then return null; end if;
  end loop;
  return (with live as materialized (select * from private.listed_trades(p_samples)),
    everywhere as materialized (select * from private.trade_places(p_samples, null)),
    served as materialized (select e.* from everywhere e where v_trade.id is null or exists (select 1 from live x where x.tenant_id = e.tenant_id and x.trade_id = v_trade.id)),
    shown as materialized (select x.id from private.location_path(v_place) x where x.level <> 'country' or cardinality(p_path) = 0 order by exists (select 1 from served s where s.location_id = x.id) desc, x.depth limit 1),
    here as materialized (select t.* from public.tenants t join served s on s.tenant_id = t.id where s.location_id = (select id from shown))
    select jsonb_build_object('trade', case when v_trade.id is not null then jsonb_build_object('slug', v_trade.slug, 'name_en', v_trade.name_en, 'name_hi', v_trade.name_hi) end,
      'path', private.place_chain(v_place), 'shown', private.place_chain((select id from shown)),
      'trades', (select coalesce(jsonb_agg(jsonb_build_object('slug', d.slug, 'name_en', d.name_en, 'name_hi', d.name_hi, 'n', (select count(*) from live x join everywhere e on e.tenant_id = x.tenant_id and e.location_id = v_place where x.trade_id = d.id)) order by d.sort_order, d.name_en), '[]') from public.trades d where d.is_active),
      'children', (select coalesce(jsonb_agg(jsonb_build_object('name_en', l.name_en, 'name_hi', l.name_hi, 'slug', l.slug, 'n', c.n) order by l.name_en), '[]')
        from (select s.location_id, count(*) as n from served s group by 1) c join public.locations l on l.id = c.location_id where l.parent_id = v_place),
      'people', (select coalesce(jsonb_agg(x.j order by x.verified desc, x.works desc, x.name), '[]') from (
        select h.name, cardinality(private.live_checks(h)) > 0 as verified, w.n as works, jsonb_build_object('name', h.name, 'host', private.tenant_host(h.id), 'logo', h.logo_path is not null, 'version', extract(epoch from h.updated_at)::bigint, 'accent', h.accent,
          'verifiedOn', h.verified_on, 'checks', to_jsonb(private.live_checks(h)), 'works', w.n,
          'trades', (select jsonb_agg(jsonb_build_object('name_en', d.name_en, 'name_hi', d.name_hi) order by d.sort_order) from live x join public.trades d on d.id = x.trade_id where x.tenant_id = h.id),
          'offerings', (select coalesce(jsonb_agg(jsonb_build_object('name', f.name, 'pricePaise', f.price_paise, 'per', f.price_unit) order by f.created_at), '[]') from (select f.* from public.offerings f join live x on x.tenant_id = f.tenant_id and x.trade_id = f.trade_id
            where f.tenant_id = h.id and f.is_active and (v_trade.id is null or f.trade_id = v_trade.id) order by f.created_at limit 3) f),
          'places', (select coalesce(jsonb_agg(jsonb_build_object('name_en', q.name_en, 'name_hi', q.name_hi) order by q.name_en), '[]') from (
            select l.name_en, l.name_hi from public.tenant_locations tl join public.locations l on l.id = tl.location_id where tl.tenant_id = h.id and l.level = 'city' and l.approval = 'approved' order by l.name_en limit 4) q)) as j
        from here h cross join lateral (select count(*) as n from public.works w join live x on x.tenant_id = w.tenant_id and x.trade_id = w.trade_id where w.tenant_id = h.id and (v_trade.id is null or w.trade_id = v_trade.id)) w
        where private.tenant_host(h.id) is not null order by verified desc, works desc, h.name limit 200) x)));
end $$;

CREATE OR REPLACE FUNCTION public.public_professional_search(p_text text, p_trade text, p_samples boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  -- A range and not "like", so that the index is used although the text is only known when it runs.
  with q as materialized (select lower(btrim(p_text)) as t),
    served as materialized (select s.location_id, count(*) as n from private.trade_places(p_samples, (select d.id from public.trades d where d.slug = p_trade)) s group by 1),
    named as materialized (select l.id from q, public.locations l where length(q.t) >= 2 and l.approval = 'approved' and l.is_active and lower(l.name_en) ~>=~ q.t and lower(l.name_en) ~<~ (q.t || chr(65535))
      union select l.id from q, public.locations l where length(q.t) >= 2 and l.approval = 'approved' and l.is_active and l.name_hi ~>=~ q.t and l.name_hi ~<~ (q.t || chr(65535))),
    found as (select l.id, l.level, l.name_en, coalesce(s.n, 0) as n from named x join public.locations l on l.id = x.id left join served s on s.location_id = l.id
      where l.level <> 'country' order by (s.n is null), l.level, lower(l.name_en) = (select t from q) desc, l.name_en limit 12)
  select jsonb_build_object(
    'places', (select coalesce(jsonb_agg(jsonb_build_object('path', private.place_chain(f.id), 'dealers', f.n) order by f.n = 0, f.level, lower(f.name_en) = lower(btrim(p_text)) desc, f.name_en), '[]') from found f),
    'people', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'host', x.host, 'verified', x.v) order by x.v desc, x.name), '[]') from (
      select t.name, cardinality(private.live_checks(t)) > 0 as v, (select m.hostname from public.tenant_domains m where m.tenant_id = t.id and m.status = 'live' and m.moved_to is null order by m.error_code is null desc, m.is_primary desc, m.kind desc limit 1) as host
      from public.tenants t where t.id in (select x.tenant_id from private.listed_trades(p_samples) x) and length((select q.t from q)) >= 2 and position((select q.t from q) in lower(t.name)) > 0 order by v desc, t.name limit 10) x where x.host is not null));
$function$;

revoke execute on all functions in schema private from public, anon;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'private' and p.proname in ('trade_credits', 'set_business', 'sells_property', 'trade_paid_until', 'trade_live', 'spend_trade', 'own_trade', 'run_trade_periods', 'public_trades', 'public_works', 'listed_trades', 'trade_places', 'tenant_host'))
      or (n.nspname = 'public' and p.proname in ('save_trade', 'save_trade_credits', 'save_business', 'publish_trade', 'hide_trade', 'renew_trade', 'trade_quote', 'public_work_photo', 'create_tenant', 'public_professionals', 'public_professional_search')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname in ('public_work_photo', 'create_tenant', 'public_professionals', 'public_professional_search') then execute format('grant execute on function %s to service_role', f.sig);
    elsif f.nspname = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
grant execute on function private.works_office(text), private.good_work_photos(uuid, text[]) to authenticated;
