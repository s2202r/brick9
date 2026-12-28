-- Property care for everything people own, not only land; and caretakers whom a dealer sends or keeps there.

-- ---------------------------------------------------------------- what kind of property
alter table public.care_properties add column property_type public.property_type not null default 'plot' check (property_type <> 'project');
create function private.care_shape(p_type public.property_type) returns text language sql immutable set search_path = '' as $$
  select case when p_type = 'plot' then 'land' when p_type in ('floor', 'apartment', 'shop', 'office') then 'unit' else 'house' end;
$$;
/* What must be answered in a report. lib/domain/care.ts holds the same lists, and a test keeps the two equal. */
drop function private.care_items(text);
create function private.care_items(p_kind text, p_type public.property_type) returns text[] language sql immutable set search_path = '' as $$
  select case p_kind || ':' || private.care_shape(p_type)
    when 'check:land' then array['same_plot', 'road', 'occupied', 'boundary', 'size', 'layout', 'around', 'risks']
    when 'check:house' then array['same_plot', 'road', 'occupied', 'boundary', 'building', 'doors', 'utilities', 'notices', 'size', 'layout', 'around', 'risks']
    when 'check:unit' then array['same_plot', 'occupied', 'building', 'doors', 'utilities', 'notices', 'size', 'layout', 'around', 'risks']
    when 'care:land' then array['road', 'occupied', 'boundary', 'around', 'risks']
    when 'care:house' then array['occupied', 'boundary', 'building', 'doors', 'utilities', 'notices', 'around', 'risks']
    when 'care:unit' then array['occupied', 'building', 'doors', 'utilities', 'notices', 'around', 'risks']
    else array[]::text[] end;
$$;
create function private.care_needed_spots(p_kind text, p_type public.property_type) returns text[] language sql immutable set search_path = '' as $$
  select case when p_kind = 'work' then array['after'] when p_type = 'plot' then array['corner1', 'corner2', 'corner3', 'corner4'] else array['front', 'door'] end;
$$;
alter table public.care_photos drop constraint care_photos_spot_check;
alter table public.care_photos add constraint care_photos_spot_check check (spot in ('corner1', 'corner2', 'corner3', 'corner4', 'front', 'back', 'door', 'inside', 'roof', 'meter', 'road', 'problem', 'before', 'after'));

-- ---------------------------------------------------------------- caretakers
-- People who look after a property for the dealer. They are not users; one who should hold the app is added to the team.
create table public.care_caretakers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  name text not null check (length(btrim(name)) between 1 and 80),
  phone text check (phone ~ '^\+[1-9]\d{7,14}$'),
  note text not null default '' check (length(note) <= 500),
  -- The day the dealer looked at this person's identity card. No number and no copy is kept.
  id_seen_on date,
  -- The person agreed that owners may read their name.
  agreed_at timestamptz not null default now(),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (phone is not null or not is_active),
  unique (tenant_id, id)
);
create index on public.care_caretakers (tenant_id);
create trigger a_refuse_suspended before insert or update or delete on public.care_caretakers for each row execute function private.refuse_suspended();
create trigger keep_tenant before update on public.care_caretakers for each row execute function private.keep_tenant();
create trigger touch before update on public.care_caretakers for each row execute function private.touch_updated_at();
alter table public.care_caretakers enable row level security;
revoke all on public.care_caretakers from public, anon, authenticated;
grant select on public.care_caretakers to authenticated;
grant all on public.care_caretakers to service_role;
create policy office_read on public.care_caretakers for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));

alter table public.care_services drop constraint care_services_kind_check, drop constraint care_services_check;
alter table public.care_services add constraint care_services_kind_check check (kind in ('check', 'care', 'caretaker', 'work')),
  add constraint care_services_check check ((kind in ('care', 'caretaker')) = (months is not null) and (kind <> 'caretaker' or months = 1));
alter table public.care_plans add column kind text not null default 'care' check (kind in ('care', 'caretaker')),
  add column caretaker_id uuid,
  add column hours text check (hours in ('live_in', 'day', 'night', 'some_hours')),
  add foreign key (tenant_id, caretaker_id) references public.care_caretakers (tenant_id, id) on delete restrict,
  add check (kind = 'caretaker' or (caretaker_id is null and hours is null)), add check (kind = 'care' or months = 1);

create function public.save_caretaker(p_tenant uuid, p_caretaker uuid, p_name text, p_phone text, p_note text, p_id_seen date) returns void language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  if p_phone is null then raise exception 'bad_value' using errcode = '22023'; end if;
  if p_id_seen > private.local_now(p_tenant)::date then raise exception 'care_date_wrong' using errcode = '23514'; end if;
  if p_caretaker is null then
    insert into public.care_caretakers (tenant_id, name, phone, note, id_seen_on) values (p_tenant, btrim(p_name), p_phone, btrim(coalesce(p_note, '')), p_id_seen) returning id into v;
  else
    update public.care_caretakers set name = btrim(p_name), phone = p_phone, note = btrim(coalesce(p_note, '')), id_seen_on = p_id_seen where id = p_caretaker and tenant_id = p_tenant and is_active returning id into v;
    if v is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  end if;
  perform private.audit(p_tenant, 'save', 'care_caretakers', v);
end $$;
/* Their details go, the row stays so that old plans still add up. */
create function public.remove_caretaker(p_tenant uuid, p_caretaker uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  if exists (select 1 from public.care_plans x where x.caretaker_id = p_caretaker and x.tenant_id = p_tenant and x.status <> 'ended') then raise exception 'caretaker_busy' using errcode = '23514'; end if;
  update public.care_caretakers set name = '—', phone = null, note = '', id_seen_on = null, is_active = false where id = p_caretaker and tenant_id = p_tenant;
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
  perform private.audit(p_tenant, 'remove', 'care_caretakers', p_caretaker);
end $$;
create function public.set_plan_caretaker(p_tenant uuid, p_plan uuid, p_caretaker uuid, p_hours text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  if not exists (select 1 from public.care_caretakers c where c.id = p_caretaker and c.tenant_id = p_tenant and c.is_active) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_hours is null then raise exception 'bad_value' using errcode = '22023'; end if;
  update public.care_plans set caretaker_id = p_caretaker, hours = p_hours where id = p_plan and tenant_id = p_tenant and kind = 'caretaker' and status <> 'ended';
  if not found then raise exception 'care_wrong_step' using errcode = '23514'; end if;
  perform private.audit(p_tenant, 'caretaker', 'care_plans', p_plan);
end $$;

-- ---------------------------------------------------------------- the functions that must know the kind
drop function public.request_care(uuid, text, uuid, text, text, uuid, text, text, text);
drop function public.add_care_property(uuid, text, text, uuid, text, text, double precision, double precision);
drop function public.save_care_property(uuid, uuid, uuid, text, text, double precision, double precision);
drop function public.save_care_plan(uuid, uuid, uuid, text, integer, bigint, date);

CREATE OR REPLACE FUNCTION public.request_care(p_tenant uuid, p_host text, p_service uuid, p_name text, p_phone text, p_area uuid, p_type public.property_type, p_label text, p_note text, p_consent text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare s public.care_services; v_property uuid; v_id uuid;
begin
  if not exists (select 1 from public.tenant_domains d join public.tenants t on t.id = d.tenant_id where d.tenant_id = p_tenant and d.hostname = p_host and d.status = 'live' and t.status <> 'suspended')
     or not exists (select 1 from public.tenant_settings x where x.tenant_id = p_tenant and 'property-care' = any (x.site_pages)) then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into s from public.care_services x where x.id = p_service and x.tenant_id = p_tenant and x.is_active;
  if s.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.care_area_ok(p_tenant, p_area);
  -- A number nobody has proven opens nothing: the page link comes from the dealer, after a talk.
  insert into public.care_properties (tenant_id, client_id, property_type, label, details, location_id, consent) values (p_tenant, private.care_client_id(p_tenant, p_name, p_phone), p_type, btrim(p_label), btrim(coalesce(p_note, '')), p_area, p_consent) returning id into v_property;
  if s.kind in ('care', 'caretaker') then
    insert into public.care_plans (tenant_id, property_id, kind, name, months, price_paise) values (p_tenant, v_property, s.kind, s.name, s.months, s.price_paise) returning id into v_id;
  else
    insert into public.care_jobs (tenant_id, property_id, kind, name, status) values (p_tenant, v_property, s.kind, s.name, 'requested') returning id into v_id;
  end if;
  perform private.alert(p_tenant, 'care_request', v_id::text);
end $function$;

CREATE OR REPLACE FUNCTION public.add_care_property(p_tenant uuid, p_name text, p_phone text, p_area uuid, p_type public.property_type, p_label text, p_details text, p_lat double precision, p_lng double precision)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v uuid;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  perform private.care_area_ok(p_tenant, p_area);
  insert into public.care_properties (tenant_id, client_id, property_type, label, details, location_id, lat, lng) values (p_tenant, private.care_client_id(p_tenant, p_name, p_phone), p_type, btrim(p_label), btrim(p_details), p_area, p_lat, p_lng) returning id into v;
  perform private.audit(p_tenant, 'add', 'care_properties', v);
  return v;
end $function$;

CREATE OR REPLACE FUNCTION public.save_care_property(p_tenant uuid, p_property uuid, p_area uuid, p_type public.property_type, p_label text, p_details text, p_lat double precision, p_lng double precision)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.care_properties := private.care_property_for(p_tenant, p_property);
begin
  perform private.care_area_ok(p_tenant, p_area);
  -- The questions follow the kind. They must not change under somebody who is answering them.
  if p_type <> p.property_type and exists (select 1 from public.care_jobs j where j.property_id = p.id and j.status in ('started', 'submitted')) then raise exception 'care_answering' using errcode = '23514'; end if;
  update public.care_properties set property_type = p_type, label = btrim(p_label), details = btrim(p_details), location_id = p_area, lat = p_lat, lng = p_lng where id = p.id;
  perform private.audit(p_tenant, 'save', 'care_properties', p.id);
end $function$;

CREATE OR REPLACE FUNCTION public.save_care_plan(p_tenant uuid, p_property uuid, p_plan uuid, p_kind text, p_name text, p_months integer, p_price bigint, p_next date)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare p public.care_properties := private.care_property_for(p_tenant, p_property); v public.care_plans; v_same boolean;
begin
  if p_next is null or p_next < private.local_now(p_tenant)::date then raise exception 'care_date_wrong' using errcode = '23514'; end if;
  if p_price is null then raise exception 'bad_value' using errcode = '22023'; end if;
  if p_plan is null then
    insert into public.care_plans (tenant_id, property_id, kind, name, months, price_paise, next_on, status) values (p_tenant, p.id, p_kind, btrim(p_name), p_months, p_price, p_next, 'offered');
    return;
  end if;
  select * into v from public.care_plans x where x.id = p_plan and x.property_id = p.id and x.status <> 'ended' for update;
  if v.id is null then raise exception 'care_wrong_step' using errcode = '23514'; end if;
  -- A new day keeps the yes. A new price or rhythm needs a new one.
  v_same := v.accepted_at is not null and v.months = p_months and v.price_paise = p_price;
  update public.care_plans set name = btrim(p_name), months = p_months, price_paise = p_price, next_on = p_next, status = case when v_same then v.status else 'offered' end,
    accepted_at = case when v_same then v.accepted_at end, accepted_by = case when v_same then v.accepted_by end, accepted_text = case when v_same then v.accepted_text else '' end where id = v.id;
end $function$;

CREATE OR REPLACE FUNCTION public.save_care_report(p_tenant uuid, p_job uuid, p_answers jsonb, p_summary text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare j public.care_jobs := private.care_on_site(p_tenant, p_job); a record;
begin
  for a in select * from jsonb_to_recordset(p_answers) as x(item text, answer text, note text) loop
    if not a.item = any (private.care_items(j.kind, (select p.property_type from public.care_properties p where p.id = j.property_id))) then raise exception 'bad_value' using errcode = '22023'; end if;
    insert into public.care_answers (tenant_id, job_id, item, answer, note) values (p_tenant, j.id, a.item, a.answer, btrim(coalesce(a.note, '')))
      on conflict (job_id, item) do update set answer = excluded.answer, note = excluded.note;
  end loop;
  update public.care_jobs set summary = btrim(coalesce(p_summary, '')) where id = j.id;
end $function$;

CREATE OR REPLACE FUNCTION public.submit_care_job(p_tenant uuid, p_job uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare j public.care_jobs := private.care_job_for(p_tenant, p_job, 'started'); v_type public.property_type := (select p.property_type from public.care_properties p where p.id = j.property_id);
begin
  if j.arrived_at is null then raise exception 'care_not_there' using errcode = '23514'; end if;
  if exists (select 1 from unnest(private.care_items(j.kind, v_type)) i where not exists (select 1 from public.care_answers a where a.job_id = j.id and a.item = i))
     or exists (select 1 from public.care_answers a where a.job_id = j.id and a.answer <> 'ok' and a.note = '')
     or (j.kind = 'work' and length(j.summary) < 3) then raise exception 'care_answers_missing' using errcode = '23514'; end if;
  if exists (select 1 from unnest(private.care_needed_spots(j.kind, v_type)) s where not exists (select 1 from public.care_photos f where f.job_id = j.id and f.spot = s)) then
    raise exception 'care_photos_missing' using errcode = '23514'; end if;
  update public.care_jobs set status = 'submitted', submitted_at = now(), back_note = '' where id = j.id;
  perform private.alert(p_tenant, 'care_submitted', j.id || ':' || extract(epoch from now()));
end $function$;

CREATE OR REPLACE FUNCTION public.care_client_page(p_tenant uuid, p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_client uuid := private.care_client_by(p_tenant, p_token);
begin
  if v_client is null then return null; end if;
  update public.care_clients set seen_at = now() where id = v_client;
  update public.care_jobs j set seen_at = now() from public.care_properties p where p.id = j.property_id and p.client_id = v_client and j.status = 'sent' and j.seen_at is null;
  return jsonb_build_object('name', (select c.name from public.care_clients c where c.id = v_client), 'zone', private.tenant_zone(p_tenant),
    'pay', (select jsonb_build_object('upi', s.care_upi, 'note', s.care_pay_note) from public.tenant_settings s where s.tenant_id = p_tenant),
    'properties', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'label', p.label, 'type', p.property_type, 'area', (select jsonb_build_object('name_en', l.name_en, 'name_hi', l.name_hi) from public.locations l where l.id = p.location_id),
      'plans', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'name', x.name, 'months', x.months, 'kind', x.kind, 'hours', x.hours, 'caretaker', (select k.name from public.care_caretakers k where k.id = x.caretaker_id and k.is_active), 'pricePaise', x.price_paise, 'next', x.next_on, 'status', x.status) order by x.created_at desc), '[]') from public.care_plans x where x.property_id = p.id and x.status <> 'ended'),
      'jobs', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'kind', j.kind, 'name', j.name, 'status', j.status, 'due', j.due_on, 'reason', j.cancel_reason, 'created', j.created_at,
          'pricePaise', b.price_paise, 'words', coalesce(b.words, ''), 'duePaise', private.care_due(j.id), 'paidPaise', (select coalesce(sum(r.amount_paise), 0) from public.care_receipts r where r.job_id = j.id),
          'costs', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'pricePaise', c.amount_paise, 'status', c.status, 'bill', c.path is not null) order by c.created_at), '[]') from public.care_costs c where c.job_id = j.id),
          -- Nothing of the report before the dealer has sent it.
          'report', case when j.status = 'sent' then jsonb_build_object('by', (select m.display_name from public.memberships m where m.id = j.agent_membership_id), 'arrived', j.arrived_at, 'distance', j.distance_m, 'placeReason', j.place_reason, 'sent', j.sent_at, 'summary', j.summary,
            'answers', (select coalesce(jsonb_agg(jsonb_build_object('item', a.item, 'answer', a.answer, 'note', a.note)), '[]') from public.care_answers a where a.job_id = j.id),
            'photos', (select coalesce(jsonb_agg(jsonb_build_object('id', f.id, 'spot', f.spot, 'at', f.created_at) order by f.spot, f.created_at), '[]') from public.care_photos f where f.job_id = j.id)) end) order by j.created_at desc), '[]')
        from public.care_jobs j left join public.care_bills b on b.job_id = j.id where j.property_id = p.id)) order by p.created_at), '[]')
      from public.care_properties p where p.client_id = v_client));
end $function$;

CREATE OR REPLACE FUNCTION public.export_buyer(p_tenant uuid, p_request uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v jsonb := private.export_buyer(p_tenant, p_request); v_phone text; v_sent jsonb; v_care jsonb;
begin
  select q.phone into v_phone from public.privacy_requests q where q.id = p_request and q.tenant_id = p_tenant;
  select jsonb_agg(jsonb_build_object('kind', e.kind, 'name', e.name, 'propertyType', e.property_type, 'area', (select l.name_en from public.locations l where l.id = e.location_id),
    'amountPaise', e.amount_paise, 'job', e.job_title, 'message', e.message, 'agreed', e.consent, 'date', e.created_at) order by e.created_at) into v_sent from public.enquiries e where e.tenant_id = p_tenant and e.phone = v_phone;
  select jsonb_agg(jsonb_build_object('name', c.name, 'property', p.label, 'propertyType', p.property_type, 'details', p.details, 'agreed', p.consent, 'papers', (select coalesce(jsonb_agg(x.kind), '[]') from public.care_papers x where x.property_id = p.id),
    'visitsAndWork', (select coalesce(jsonb_agg(jsonb_build_object('name', j.name, 'status', j.status, 'date', j.created_at, 'report', j.summary) order by j.created_at), '[]') from public.care_jobs j where j.property_id = p.id)) order by p.created_at)
    into v_care from public.care_clients c join public.care_properties p on p.client_id = c.id where c.tenant_id = p_tenant and c.phone = v_phone;
  if v_sent is not null then v := coalesce(v, jsonb_build_object('phone', v_phone)) || jsonb_build_object('sentFromWebsite', v_sent); end if;
  if v_care is not null then v := coalesce(v, jsonb_build_object('phone', v_phone)) || jsonb_build_object('propertyCare', v_care); end if;
  return v;
end $function$;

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


revoke execute on all functions in schema private from public, anon;
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'private' and p.proname in ('care_shape', 'care_items', 'care_needed_spots')) or (n.nspname = 'public' and p.proname in ('request_care', 'add_care_property', 'save_care_property', 'save_care_plan', 'save_caretaker', 'remove_caretaker', 'set_plan_caretaker')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname = 'request_care' then execute format('grant execute on function %s to service_role', f.sig);
    elsif f.nspname = 'public' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;
