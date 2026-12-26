-- The pages in a broker's website menu, what the owner writes on two of them, and what visitors send through the short forms.

alter table public.tenant_settings add column site_pages text[] not null default array['about', 'find', 'careers', 'projects', 'post-property', 'post-requirement', 'area-converter', 'emi-calculator', 'testimonials']
  check (site_pages <@ array['about', 'find', 'careers', 'projects', 'post-property', 'post-requirement', 'area-converter', 'emi-calculator', 'testimonials'] and cardinality(site_pages) <= 9);
grant update (site_pages) on public.tenant_settings to authenticated;

-- A customer's words or an open job. A testimonial needs the owner's word that the customer said it and agreed to it being shown.
create table public.site_items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  kind text not null check (kind in ('testimonial', 'job')),
  title text not null check (length(btrim(title)) between 2 and 80),
  place text not null default '' check (length(place) <= 80),
  body text not null check (length(btrim(body)) between 3 and 1000),
  permitted_at timestamptz,
  created_at timestamptz not null default now(),
  check (kind <> 'testimonial' or permitted_at is not null),
  unique (tenant_id, id)
);
create index on public.site_items (tenant_id, kind, created_at desc);
alter table public.site_items enable row level security;
grant select, delete on public.site_items to authenticated;
grant insert (tenant_id, kind, title, place, body, permitted_at) on public.site_items to authenticated;
create policy read on public.site_items for select to authenticated using (private.has_role(tenant_id, 'owner'));
create policy owner_insert on public.site_items for insert to authenticated with check (private.has_role(tenant_id, 'owner'));
create policy owner_delete on public.site_items for delete to authenticated using (private.has_role(tenant_id, 'owner'));

-- What a visitor sent: a need, a property to sell, or interest in a job. It holds a phone number, so only the office reads it, and it is only written by the functions below.
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  kind text not null check (kind in ('requirement', 'property', 'job')),
  name text not null check (length(btrim(name)) between 2 and 80),
  phone text not null check (phone ~ '^\+[1-9]\d{7,14}$'),
  property_type text,
  location_id uuid references public.locations (id) on delete restrict,
  amount_paise bigint check (amount_paise > 0),
  job_title text not null default '',
  message text not null default '' check (length(message) <= 1000),
  consent text not null check (length(consent) between 3 and 500),
  status text not null default 'open' check (status in ('open', 'done')),
  lead_id uuid,
  handled_by_membership_id uuid,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (tenant_id, lead_id) references public.leads (tenant_id, id),
  foreign key (tenant_id, handled_by_membership_id) references public.memberships (tenant_id, id)
);
create index on public.enquiries (tenant_id, status, created_at desc);
create index on public.enquiries (tenant_id, phone);
alter table public.enquiries enable row level security;
grant select on public.enquiries to authenticated;
create policy read on public.enquiries for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));

create trigger a_refuse_suspended before insert or update or delete on public.site_items for each row execute function private.refuse_suspended();
create trigger a_refuse_suspended before insert or update or delete on public.enquiries for each row execute function private.refuse_suspended();

-- Called by the server for a visitor. The form's own page must be switched on.
create function public.send_enquiry(p_tenant uuid, p_host text, p_kind text, p_name text, p_phone text, p_type text, p_area uuid, p_amount bigint, p_job uuid, p_message text, p_consent text) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_job text := '';
begin
  if not exists (select 1 from public.tenant_domains d join public.tenants t on t.id = d.tenant_id where d.tenant_id = p_tenant and d.hostname = p_host and d.status = 'live' and t.status <> 'suspended')
     or not exists (select 1 from public.tenant_settings s where s.tenant_id = p_tenant and case p_kind when 'requirement' then 'post-requirement' when 'property' then 'post-property' else 'careers' end = any (s.site_pages)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_area is not null and not exists (select 1 from public.tenant_locations tl where tl.tenant_id = p_tenant and tl.location_id = p_area) then raise exception 'location_not_available' using errcode = '22023'; end if;
  if p_kind = 'job' then
    select i.title into v_job from public.site_items i where i.id = p_job and i.tenant_id = p_tenant and i.kind = 'job';
    if v_job is null then raise exception 'not_found' using errcode = '22023'; end if;
  end if;
  insert into public.enquiries (tenant_id, kind, name, phone, property_type, location_id, amount_paise, job_title, message, consent)
    values (p_tenant, p_kind, btrim(p_name), p_phone, p_type, p_area, p_amount, v_job, btrim(coalesce(p_message, '')), p_consent) returning id into v_id;
  perform private.alert(p_tenant, 'enquiry', v_id::text);
end $$;

create function private.enquiry_for(p_tenant uuid, p_enquiry uuid) returns public.enquiries language plpgsql security definer set search_path = '' as $$
declare e public.enquiries;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into e from public.enquiries where id = p_enquiry and tenant_id = p_tenant for update;
  if e.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  return e;
end $$;

create function public.close_enquiry(p_tenant uuid, p_enquiry uuid) returns void language plpgsql security definer set search_path = '' as $$
declare e public.enquiries := private.enquiry_for(p_tenant, p_enquiry);
begin
  update public.enquiries set status = 'done', handled_at = now(), handled_by_membership_id = private.my_membership(p_tenant) where id = e.id and status = 'open';
end $$;

-- A need becomes a lead under the same rules as any other, so a buyer an agent already has stays with that agent.
create function public.enquiry_to_lead(p_tenant uuid, p_enquiry uuid, p_area uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.enquiries := private.enquiry_for(p_tenant, p_enquiry); r jsonb;
begin
  if e.kind <> 'requirement' or e.status <> 'open' then raise exception 'request_closed' using errcode = '23514'; end if;
  r := public.register_lead(p_tenant, e.phone, e.name, 'website', p_area, null, e.message);
  if r ->> 'lead' is null then return r; end if;
  insert into public.consents (tenant_id, lead_id, kind, wording_version, wording) values (p_tenant, (r ->> 'lead')::uuid, 'enquiry', 'site-pages-1', e.consent);
  update public.enquiries set status = 'done', lead_id = (r ->> 'lead')::uuid, handled_at = now(), handled_by_membership_id = private.my_membership(p_tenant) where id = e.id;
  return r;
end $$;

-- The right to a copy and to deletion covers these too.
alter function public.export_buyer(uuid, uuid) set schema private;
revoke all on function private.export_buyer(uuid, uuid) from authenticated;
create function public.export_buyer(p_tenant uuid, p_request uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb := private.export_buyer(p_tenant, p_request); v_phone text; v_sent jsonb;
begin
  select q.phone into v_phone from public.privacy_requests q where q.id = p_request and q.tenant_id = p_tenant;
  select jsonb_agg(jsonb_build_object('kind', e.kind, 'name', e.name, 'propertyType', e.property_type, 'area', (select l.name_en from public.locations l where l.id = e.location_id),
    'amountPaise', e.amount_paise, 'job', e.job_title, 'message', e.message, 'agreed', e.consent, 'date', e.created_at) order by e.created_at) into v_sent from public.enquiries e where e.tenant_id = p_tenant and e.phone = v_phone;
  if v_sent is null then return v; end if;
  return coalesce(v, jsonb_build_object('phone', v_phone)) || jsonb_build_object('sentFromWebsite', v_sent);
end $$;
create or replace function public.erase_buyer(p_tenant uuid, p_request uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare v boolean; v_phone text; n integer;
begin
  -- Read before the request itself is emptied. private.erase_buyer checks who is asking.
  select q.phone into v_phone from public.privacy_requests q where q.id = p_request and q.tenant_id = p_tenant;
  perform set_config('app.erasing', 'on', true);
  v := private.erase_buyer(p_tenant, p_request);
  delete from public.enquiries e where e.tenant_id = p_tenant and e.phone = v_phone;
  get diagnostics n = row_count;
  perform set_config('app.erasing', '', true);
  return v or n > 0;
end $$;

create function private.delete_old_enquiries() returns void language sql security definer set search_path = '' as $$
  delete from public.enquiries where status = 'done' and handled_at < now() - interval '180 days';
$$;
select cron.schedule('delete-old-enquiries', '50 20 * * *', 'select private.delete_old_enquiries()');

create or replace function public.public_site(p_tenant uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'about', s.about, 'legalName', s.legal_name, 'address', s.address, 'email', t.contact_email, 'whatsapp', t.whatsapp_phone, 'hasLogo', t.logo_path is not null, 'hasIcon', t.icon_path is not null, 'slides', case when t.scenery = 'photo' then cardinality(t.hero_paths) else 0 end,
    'pages', to_jsonb(s.site_pages),
    'testimonials', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'place', i.place, 'body', i.body) order by i.created_at desc), '[]') from public.site_items i where i.tenant_id = p_tenant and i.kind = 'testimonial'),
    'jobs', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'place', i.place, 'body', i.body) order by i.created_at desc), '[]') from public.site_items i where i.tenant_id = p_tenant and i.kind = 'job'),
    'units', (select coalesce(jsonb_agg(jsonb_build_object('name_en', u.name_en, 'name_hi', u.name_hi, 'factor', u.sqm_factor) order by u.is_default desc, u.sqm_factor, u.name_en), '[]') from public.units_for_location(coalesce(
      (select tl.location_id from public.tenant_locations tl join public.locations c on c.id = tl.location_id where tl.tenant_id = p_tenant and c.level = 'city' order by tl.is_default desc, tl.sort_order limit 1),
      (select c.id from public.locations c where c.level = 'country' and c.is_active order by c.created_at limit 1))) u),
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
$$;

revoke execute on all functions in schema private from public, anon;
revoke execute on function private.enquiry_for(uuid, uuid), private.delete_old_enquiries() from authenticated;
revoke execute on function public.send_enquiry(uuid, text, text, text, text, text, uuid, bigint, uuid, text, text), public.close_enquiry(uuid, uuid), public.enquiry_to_lead(uuid, uuid, uuid), public.export_buyer(uuid, uuid) from public, anon, authenticated;
grant execute on function public.send_enquiry(uuid, text, text, text, text, text, uuid, bigint, uuid, text, text) to service_role;
grant execute on function public.close_enquiry(uuid, uuid), public.enquiry_to_lead(uuid, uuid, uuid), public.export_buyer(uuid, uuid) to authenticated;
