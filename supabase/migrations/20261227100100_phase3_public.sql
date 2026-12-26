-- Phase 3: what the public website may read, bookings made there, the buyer's own changes, and the tenant's domains.
-- Every public_* and buyer function here is callable only by the server: anonymous visitors never reach the database.

-- ---------------------------------------------------------------- settings
alter table public.tenant_settings
  add column about text not null default '' check (length(about) <= 2000),
  add column legal_name text not null default '' check (length(legal_name) <= 160),
  add column address text not null default '' check (length(address) <= 400);
grant update (about, legal_name, address) on public.tenant_settings to authenticated;

alter table public.tenants
  add column hero_path text,
  add constraint logo_path_own check (logo_path is null or logo_path like id || '/%'),
  add constraint hero_path_own check (hero_path is null or hero_path like id || '/%');
grant update (hero_path) on public.tenants to authenticated;

alter table public.leads add column lives_outside_state boolean;
comment on column public.leads.lives_outside_state is 'What the buyer said on the website about the plot''s state. Null when not answered.';

alter table public.tenant_domains
  -- The DNS records to show, exactly as the hosting provider gave them: [{type, name, value}]
  add column records jsonb not null default '[]',
  add column checked_at timestamptz;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('brand', 'brand', false, 4194304, '{image/webp}') on conflict (id) do nothing;
create function private.brand_tenant(p_name text) returns uuid language sql immutable set search_path = '' as $$
  select case when p_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[^/]+$' then split_part(p_name, '/', 1)::uuid end;
$$;
create policy brand_read on storage.objects for select to authenticated using (bucket_id = 'brand' and private.is_member(private.brand_tenant(name)));
create policy brand_insert on storage.objects for insert to authenticated with check (bucket_id = 'brand' and private.has_role(private.brand_tenant(name), 'owner'));
create policy brand_delete on storage.objects for delete to authenticated using (bucket_id = 'brand' and private.has_role(private.brand_tenant(name), 'owner'));

-- The website now has addresses of its own at the root, so a city cannot be called by one of them.
create function private.keep_site_addresses() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.level = 'city' and new.approval = 'approved' and new.slug in ('media', 'og', 'app-icon', 'about', 'site-not-found') then
    new.slug := new.slug || '-' || (select p.slug from private.location_path(new.parent_id) p where p.level = 'state');
  end if;
  return new;
end $$;
-- Runs after "prepare", which works out the slug: triggers fire in name order.
create trigger prepare_site_addresses before insert or update of name_en, name_hi, slug, parent_id, level on public.locations
  for each row execute function private.keep_site_addresses();

-- ---------------------------------------------------------------- public reads: named safe columns only
create function private.photo_ids(p_plot uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(m.id order by m.sort_order, m.created_at), '[]') from public.plot_media m where m.plot_id = p_plot and m.kind = 'photo';
$$;

-- Never add the exact place, the seller, the document or who checked it.
create function private.public_plot(p public.plots) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'code', p.code, 'size', p.size_entered, 'unit', jsonb_build_object('name_en', u.name_en, 'name_hi', u.name_hi), 'sqm', p.size_sqm,
    'pricePaise', p.price_paise, 'ratePaise', p.rate_paise, 'roadM', p.road_width_m, 'frontM', p.front_m, 'depthM', p.depth_m, 'facing', p.facing,
    'lat', round(p.approx_lat::numeric, 3), 'lng', round(p.approx_lng::numeric, 3), 'publishedAt', p.published_at,
    'photo', private.photo_ids(p.id) -> 0,
    'area', jsonb_build_object('id', a.id, 'name_en', a.name_en, 'name_hi', a.name_hi, 'slug', a.slug),
    'city', jsonb_build_object('id', c.id, 'name_en', c.name_en, 'name_hi', c.name_hi, 'slug', c.slug))
  from public.land_units u, public.locations a join public.locations c on c.id = a.parent_id
  where u.id = p.size_unit_id and a.id = p.location_id;
$$;

create function public.public_plots(p_tenant uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(private.public_plot(p) order by p.published_at desc, p.code), '[]')
  from (select * from public.plots x where x.tenant_id = p_tenant and x.status = 'published' order by x.published_at desc limit 2000) p;
$$;

create function public.public_plot(p_tenant uuid, p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select private.public_plot(p) || jsonb_build_object(
    'description', p.description, 'landUse', p.land_use, 'insideMunicipal', p.inside_municipal, 'reraProject', p.rera_project_number,
    'photos', private.photo_ids(p.id),
    -- The older of the two dates, so the page never claims a fresher check than was made.
    'checkedOn', (select min(k.checked_on) from public.plot_checks k where k.plot_id = p.id and k.kind in ('layout_approval', 'title')),
    'state', (select jsonb_build_object('id', s.id, 'name_en', s.name_en, 'name_hi', s.name_hi) from private.location_path(p.location_id) x join public.locations s on s.id = x.id where x.level = 'state'),
    'reraNumber', (select r.number from public.tenant_rera_registrations r join private.location_path(p.location_id) x on x.id = r.state_id
      where r.tenant_id = p_tenant and x.level = 'state' and (r.valid_until is null or r.valid_until >= (private.local_now(p_tenant))::date)),
    'today', (private.local_now(p_tenant))::date,
    -- Only this plot's own state and district, and only rules somebody has checked.
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'locationId', r.location_id, 'ruleType', r.rule_type, 'buyerScope', r.buyer_scope, 'landUses', r.land_uses, 'municipal', r.municipal,
        'maxSqm', r.max_sqm, 'wording', r.wording, 'wordingEn', r.wording_en, 'wordingHi', r.wording_hi, 'sourceUrl', r.source_url, 'effectiveFrom', r.effective_from, 'effectiveTo', r.effective_to,
        'lastChecked', r.last_checked, 'isActive', r.is_active) order by r.rule_type, r.created_at), '[]')
      from public.state_rules r join private.location_path(p.location_id) x on x.id = r.location_id where r.is_active and r.last_checked is not null))
  from public.plots p where p.tenant_id = p_tenant and p.code = lower(p_code) and p.status = 'published';
$$;

create function public.public_site(p_tenant uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'about', s.about, 'legalName', s.legal_name, 'address', s.address, 'email', t.contact_email, 'whatsapp', t.whatsapp_phone, 'hasLogo', t.logo_path is not null, 'hasHero', t.scenery = 'photo' and t.hero_path is not null,
    'assetVersion', extract(epoch from t.updated_at)::bigint, 'areaTitle', s.area_title_template,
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

-- An old address of a city or area, as its present one. Null when there is none.
create function public.public_redirect(p_city text, p_area text default '') returns jsonb language sql stable security definer set search_path = '' as $$
  select case l.level when 'city' then jsonb_build_object('city', l.slug) when 'area' then jsonb_build_object('city', c.slug, 'area', l.slug) end
  from public.location_redirects r join public.locations l on l.id = r.to_location_id left join public.locations c on c.id = l.parent_id
  where r.city_slug = p_city and r.area_slug = p_area;
$$;

-- Where a picture is stored, only while the public may see it.
create function public.public_photo(p_tenant uuid, p_photo uuid) returns text language sql stable security definer set search_path = '' as $$
  select m.path from public.plot_media m join public.plots p on p.id = m.plot_id where m.id = p_photo and m.kind = 'photo' and p.tenant_id = p_tenant and p.status = 'published';
$$;
create function public.public_brand_image(p_tenant uuid, p_kind text) returns text language sql stable security definer set search_path = '' as $$
  select case p_kind when 'logo' then t.logo_path when 'hero' then t.hero_path end from public.tenants t where t.id = p_tenant;
$$;

-- Days and times that can still be booked. "full" is all a visitor learns: no counts, so no pressure.
create function public.public_slots(p_tenant uuid, p_days integer default 14) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'buyerBps', (select r.buyer_brokerage_bps from public.tenant_rates r where r.tenant_id = p_tenant),
    'slots', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'date', d::date, 'from', to_char(s.starts_at, 'HH24:MI'), 'to', to_char(s.ends_at, 'HH24:MI'),
        'full', (select count(*) from public.visits v where v.slot_id = s.id and v.visit_date = d::date and v.status not in ('cancelled', 'no_show')) >= s.capacity) order by d, s.starts_at, s.id), '[]')
      from private.local_now(p_tenant) n, generate_series(n::date, n::date + least(greatest(p_days, 1), 60) - 1, interval '1 day') d, public.visit_slots s
      where s.tenant_id = p_tenant and s.is_active and d::date + s.starts_at > n));
$$;

-- ---------------------------------------------------------------- booking on the website
-- The hostname is checked here too: a preview address or somebody else's cannot take a booking for this tenant.
create function private.require_open_site(p_tenant uuid, p_host text) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.tenant_domains d join public.tenants t on t.id = d.tenant_id
      where d.hostname = p_host and d.tenant_id = p_tenant and d.kind = 'custom' and d.status = 'live' and t.status <> 'suspended') then
    raise exception 'booking_closed' using errcode = '23514';
  end if;
end $$;

create function private.require_future_slot(p_tenant uuid, p_date date, p_slot uuid) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.visit_slots s where s.id = p_slot and s.tenant_id = p_tenant and p_date + s.starts_at > private.local_now(p_tenant)) or p_date > (private.local_now(p_tenant))::date + 60 then
    raise exception 'slot_not_available' using errcode = '23514';
  end if;
end $$;

create function private.buyer_snapshot(p_tenant uuid, p_visit uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'agent', (select m.display_name from public.memberships m where m.id = v.agent_membership_id),
    'buyerBps', (select r.buyer_brokerage_bps from public.tenant_rates r where r.tenant_id = p_tenant),
    'plots', (select jsonb_agg(jsonb_build_object('id', p.id, 'code', p.code, 'size', p.size_entered, 'unit', u.name_en, 'pricePaise', p.price_paise, 'area', a.name_en, 'city', c.name_en) order by vp.position)
      from public.visit_plots vp join public.plots p on p.id = vp.plot_id join public.land_units u on u.id = p.size_unit_id
      join public.locations a on a.id = p.location_id join public.locations c on c.id = a.parent_id where vp.visit_id = p_visit))
  from public.visits v where v.id = p_visit and v.tenant_id = p_tenant;
$$;

/* One transaction: whose lead it is, the seat, the visit, the buyer's words and the alerts.
   An agent who already holds this number keeps the buyer; otherwise the lead is the company's. */
create function public.book_visit(p_tenant uuid, p_host text, p_phone text, p_name text, p_date date, p_slot uuid, p_mode public.visit_mode, p_plots uuid[], p_outside_state boolean,
  p_token_hash text, p_shown_text text, p_wording_version text, p_consent text, p_device text, p_staff_session boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_lead public.leads; v_visit public.visits; v_id uuid; v_plot uuid; v_n integer := 0; v_new boolean := false; v_agent uuid; v_slot public.visit_slots;
begin
  perform private.require_open_site(p_tenant, p_host);
  if not exists (select 1 from public.locations c where c.level = 'country' and c.is_active
      and left(p_phone, length(c.phone_prefix)) = c.phone_prefix and substr(p_phone, length(c.phone_prefix) + 1) ~ ('^(?:' || c.phone_pattern || ')$')) then
    raise exception 'bad_phone' using errcode = '22023';
  end if;
  -- The same lock as register_lead, so a booking and an agent's registration of one number take turns.
  perform pg_advisory_xact_lock(hashtextextended('lead:' || p_tenant || ':' || p_phone, 0));
  select l.* into v_lead from public.lead_contacts c join public.leads l on l.id = c.lead_id where c.tenant_id = p_tenant and c.phone = p_phone;
  if v_lead.id is not null then
    perform private.lapse_claims(p_tenant, v_lead.id);
    select * into v_lead from public.leads where id = v_lead.id for update;
    -- The number is not proved, so one number cannot fill the calendar.
    if (select count(*) from public.visits v where v.lead_id = v_lead.id and v.status in ('requested', 'awaiting_buyer', 'confirmed') and v.visit_date >= (private.local_now(p_tenant))::date) >= 2 then
      raise exception 'too_many_visits' using errcode = '23514';
    end if;
  end if;
  perform private.require_future_slot(p_tenant, p_date, p_slot);
  perform private.put_visit(p_tenant, null, p_date, p_slot, p_plots);

  if v_lead.id is null then
    v_new := true;
    insert into public.leads (tenant_id, name, source, interest_location_id, interest_plot_id, phone_last3, lives_outside_state)
      select p_tenant, p_name, 'website', p.location_id, p.id, right(p_phone, 3), p_outside_state from public.plots p where p.id = p_plots[1] returning * into v_lead;
    insert into public.lead_contacts (lead_id, tenant_id, phone) values (v_lead.id, p_tenant, p_phone);
    insert into public.lead_events (tenant_id, lead_id, kind, detail) values (p_tenant, v_lead.id, 'created', '{"source": "website"}');
  end if;
  -- Someone who has left the team cannot take the visit.
  select m.id into v_agent from public.memberships m where m.id = v_lead.owner_membership_id and m.status = 'active';

  insert into public.visits (tenant_id, lead_id, agent_membership_id, slot_id, visit_date, mode) values (p_tenant, v_lead.id, v_agent, p_slot, p_date, p_mode) returning * into v_visit;
  v_id := v_visit.id;
  foreach v_plot in array p_plots loop
    v_n := v_n + 1;
    insert into public.visit_plots (tenant_id, visit_id, plot_id, position) values (p_tenant, v_id, v_plot, v_n);
  end loop;
  select * into v_slot from public.visit_slots where id = p_slot;
  insert into public.visit_confirmations (tenant_id, visit_id, token_hash, snapshot, shown_text, opened_at, confirmed_at, opened_device, flagged, expires_at)
    values (p_tenant, v_id, p_token_hash, private.buyer_snapshot(p_tenant, v_id), p_shown_text, now(), now(), p_device, p_staff_session, (p_date + v_slot.ends_at) at time zone private.tenant_zone(p_tenant));
  insert into public.consents (tenant_id, lead_id, visit_id, kind, wording_version, wording) values (p_tenant, v_lead.id, v_id, 'visit_contact', p_wording_version, p_consent);
  insert into public.lead_events (tenant_id, lead_id, kind, detail) values (p_tenant, v_lead.id, 'website_booking', jsonb_build_object('visit', v_id, 'new', v_new, 'kept_by', v_agent));
  perform private.move_visit(v_visit, 'confirmed');
  update public.leads set last_activity_at = now(), lives_outside_state = coalesce(p_outside_state, lives_outside_state),
    stage = case when stage in ('new', 'contacted', 'lost') then 'visit_planned' else stage end where id = v_lead.id;

  if v_agent is null then
    perform private.alert(p_tenant, 'website_booking', v_id::text, null, v_lead.id, v_id);
  else
    -- The owner sees why this website visit went to an agent.
    perform private.alert(p_tenant, 'website_booking_kept', v_id::text, null, v_lead.id, v_id, v_agent);
    perform private.alert(p_tenant, 'website_booking_mine', v_id::text, v_agent, v_lead.id, v_id);
  end if;
  if p_staff_session then perform private.alert(p_tenant, 'suspicious_confirm', v_id::text, null, v_lead.id, v_id, v_agent); end if;
  return v_id;
end $$;

-- ---------------------------------------------------------------- "My visit": the holder of a confirmed link sees and changes that one visit
create function private.managed_visit(p_tenant uuid, p_token text) returns public.visits language sql security definer set search_path = '' as $$
  select v.* from public.visit_confirmations c join public.visits v on v.id = c.visit_id
  where c.tenant_id = p_tenant and c.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and c.confirmed_at is not null
    and v.visit_date >= (private.local_now(p_tenant))::date - 30;
$$;

create function public.my_visit(p_tenant uuid, p_token text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v public.visits := private.managed_visit(p_tenant, p_token); s public.visit_slots;
begin
  if v.id is null then return null; end if;
  select * into s from public.visit_slots where id = v.slot_id;
  return private.buyer_snapshot(p_tenant, v.id) || jsonb_build_object('status', v.status, 'date', v.visit_date, 'slot', v.slot_id, 'mode', v.mode,
    'from', to_char(s.starts_at, 'HH24:MI'), 'to', to_char(s.ends_at, 'HH24:MI'), 'mayChange', v.status = 'confirmed' and v.visit_date + s.starts_at > private.local_now(p_tenant));
end $$;

create function private.tell_about_buyer(p_visit public.visits, p_kind text) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into public.lead_events (tenant_id, lead_id, kind, detail) values (p_visit.tenant_id, p_visit.lead_id, p_kind, jsonb_build_object('visit', p_visit.id));
  perform private.alert(p_visit.tenant_id, p_kind, p_visit.id || ':' || clock_timestamp(), null, p_visit.lead_id, p_visit.id);
  if p_visit.agent_membership_id is not null then perform private.alert(p_visit.tenant_id, p_kind, p_visit.id || ':mine:' || clock_timestamp(), p_visit.agent_membership_id, p_visit.lead_id, p_visit.id); end if;
end $$;

create function private.changeable_visit(p_tenant uuid, p_token text) returns public.visits language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.managed_visit(p_tenant, p_token);
begin
  if v.id is null then raise exception 'link_invalid' using errcode = '23514'; end if;
  select * into v from public.visits where id = v.id for update;
  if v.status <> 'confirmed' or not exists (select 1 from public.visit_slots s where s.id = v.slot_id and v.visit_date + s.starts_at > private.local_now(p_tenant)) then
    raise exception 'visit_too_late' using errcode = '23514';
  end if;
  return v;
end $$;

-- The buyer's own change needs nobody's yes, so the visit stays confirmed.
create function public.buyer_reschedule(p_tenant uuid, p_token text, p_date date, p_slot uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.changeable_visit(p_tenant, p_token); v_plots uuid[]; v_slot public.visit_slots;
begin
  select array_agg(vp.plot_id) into v_plots from public.visit_plots vp where vp.visit_id = v.id;
  perform private.require_future_slot(p_tenant, p_date, p_slot);
  perform private.put_visit(p_tenant, v.id, p_date, p_slot, v_plots);
  update public.visits set visit_date = p_date, slot_id = p_slot where id = v.id;
  select * into v_slot from public.visit_slots where id = p_slot;
  update public.visit_confirmations set expires_at = (p_date + v_slot.ends_at) at time zone private.tenant_zone(p_tenant) where visit_id = v.id and confirmed_at is not null and revoked_at is null;
  perform private.tell_about_buyer(v, 'buyer_moved');
end $$;

create function public.buyer_cancel(p_tenant uuid, p_token text) returns void language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.changeable_visit(p_tenant, p_token);
begin
  perform private.move_visit(v, 'cancelled');
  perform private.tell_about_buyer(v, 'buyer_cancelled');
end $$;

-- ---------------------------------------------------------------- the tenant's own domain
-- An owner may ask for a name. Only the server, after asking the hosting provider, may say how it is doing.
create function public.claim_domain(p_tenant uuid, p_host text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  if p_host !~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])$' or length(p_host) > 253 then raise exception 'domain_invalid' using errcode = '22023'; end if;
  -- A name asked for and left unfinished for a week does not block its real owner.
  delete from public.tenant_domains d where d.hostname = p_host and d.tenant_id <> p_tenant and d.kind = 'custom' and d.status in ('waiting_dns', 'error') and d.updated_at < now() - interval '7 days';
  if exists (select 1 from public.tenant_domains d where d.hostname = p_host and d.tenant_id <> p_tenant) then raise exception 'domain_taken' using errcode = '23505'; end if;
  if (select count(*) from public.tenant_domains d where d.tenant_id = p_tenant and d.kind = 'custom') >= 6 then raise exception 'domain_limit' using errcode = '23514'; end if;
  -- The first real domain is the main one; a preview address never is once there is a real one.
  update public.tenant_domains set is_primary = false where tenant_id = p_tenant and is_primary and kind = 'preview';
  insert into public.tenant_domains (tenant_id, hostname, kind, is_primary)
    values (p_tenant, p_host, 'custom', not exists (select 1 from public.tenant_domains d where d.tenant_id = p_tenant and d.is_primary)) on conflict (hostname) do nothing;
  perform private.audit(p_tenant, 'claim', 'tenant_domains', null, jsonb_build_object('host', p_host));
end $$;

create function public.set_domain_status(p_tenant uuid, p_host text, p_status public.domain_status, p_error text, p_records jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.tenant_domains set status = p_status, error_code = p_error, records = coalesce(p_records, '[]'), checked_at = now() where tenant_id = p_tenant and hostname = p_host and kind = 'custom';
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
end $$;

create function public.make_domain_primary(p_tenant uuid, p_host text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  if not exists (select 1 from public.tenant_domains d where d.tenant_id = p_tenant and d.hostname = p_host and d.kind = 'custom' and d.status = 'live') then raise exception 'domain_not_live' using errcode = '23514'; end if;
  update public.tenant_domains set is_primary = false where tenant_id = p_tenant and is_primary;
  update public.tenant_domains set is_primary = true where tenant_id = p_tenant and hostname = p_host;
  perform private.audit(p_tenant, 'primary', 'tenant_domains', null, jsonb_build_object('host', p_host));
end $$;

create function public.remove_domain(p_tenant uuid, p_host text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  delete from public.tenant_domains where tenant_id = p_tenant and hostname = p_host and kind = 'custom';
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.audit(p_tenant, 'remove', 'tenant_domains', null, jsonb_build_object('host', p_host));
end $$;

-- ---------------------------------------------------------------- grants
revoke execute on all functions in schema private from public, anon;
revoke execute on all functions in schema public from public;
grant execute on function private.brand_tenant(text) to authenticated;
grant execute on function public.claim_domain(uuid, text), public.make_domain_primary(uuid, text), public.remove_domain(uuid, text) to authenticated;
grant execute on all functions in schema public, private to service_role;
