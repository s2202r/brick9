-- Homes, shops and warehouses beside plots; projects with their units; and agents who add listings of their own.
-- A project is a listing too, so photos, papers, RERA, paid time and visits work the same for it. Its units point to it.
create type public.property_type as enum ('plot', 'house', 'villa', 'floor', 'apartment', 'farmhouse', 'shop', 'office', 'warehouse', 'project');
create type public.project_stage as enum ('coming_soon', 'new_launch', 'under_construction', 'ready');

alter table public.plots
  add column property_type public.property_type not null default 'plot',
  -- Land is priced by its rate. Anything built, and a project's starting price, is one whole amount.
  add column asking_paise bigint check (asking_paise between 1 and 100000000000000),
  add column project_id uuid,
  add column bedrooms smallint check (bedrooms between 1 and 50),
  add column bathrooms smallint check (bathrooms between 1 and 50),
  add column floor_no smallint check (floor_no between -5 and 200),
  add column floors smallint check (floors between 1 and 200),
  add column parking smallint check (parking between 1 and 1000),
  add column furnishing text check (furnishing in ('unfurnished', 'semi', 'full')),
  add column built_sqm numeric(12, 2) check (built_sqm > 0),
  add column name text check (length(btrim(name)) between 1 and 120),
  add column developer text check (length(developer) <= 120),
  add column stage public.project_stage,
  add column unit_types public.property_type[] not null default '{}' check (not ('project' = any (unit_types)) and cardinality(unit_types) <= 9),
  add column price_to_paise bigint check (price_to_paise between 1 and 100000000000000),
  add column unit_count integer check (unit_count between 1 and 100000),
  add column launch_on date,
  add column possession_on date,
  add column created_by uuid references auth.users (id) on delete set null,
  alter column rate_paise drop not null,
  alter column price_paise drop not null,
  add foreign key (tenant_id, project_id) references public.plots (tenant_id, id) on delete restrict,
  add check ((property_type = 'project') = (name is not null and stage is not null)),
  -- Only a project may stay without a price. The page then says to ask.
  add check (property_type = 'project' or (price_paise is not null and rate_paise is not null)),
  add check (price_to_paise is null or price_to_paise >= price_paise),
  add check (project_id is null or (property_type <> 'project' and project_id <> id));
create index plots_project on public.plots (project_id) where project_id is not null;

grant insert (property_type, asking_paise, project_id, bedrooms, bathrooms, floor_no, floors, parking, furnishing, built_sqm, name, developer, stage, unit_types, price_to_paise, unit_count, launch_on, possession_on),
  update (property_type, asking_paise, project_id, bedrooms, bathrooms, floor_no, floors, parking, furnishing, built_sqm, name, developer, stage, unit_types, price_to_paise, unit_count, launch_on, possession_on) on public.plots to authenticated;

create or replace function private.prepare_plot() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_factor numeric; v_level public.location_level; v_parent public.plots; v_moving boolean := current_setting('app.merging', true) = 'on';
begin
  if tg_op = 'INSERT' then
    update public.tenants set last_plot_no = last_plot_no + 1 where id = new.tenant_id returning 'p-' || last_plot_no into new.code;
    new.created_by := (select auth.uid());
  else
    new.code := old.code;
    -- Empty only when that person's login was deleted.
    if new.created_by is not null then new.created_by := old.created_by; end if;
  end if;
  if not coalesce(v_moving, false) and (tg_op = 'INSERT' or new.location_id <> old.location_id) then
    select l.level into v_level from public.locations l where l.id = new.location_id;
    if v_level is distinct from 'area' then raise exception 'area_required' using errcode = '23514'; end if;
    if not private.location_usable(new.location_id, new.tenant_id)
       or not exists (select 1 from public.tenant_locations tl where tl.tenant_id = new.tenant_id and tl.location_id = new.location_id) then
      raise exception 'location_not_available' using errcode = '23514';
    end if;
  end if;

  -- Facts that do not belong to this kind of property are dropped, whatever the form sent.
  if new.property_type = 'project' then
    new.project_id := null; new.bedrooms := null; new.bathrooms := null; new.floor_no := null; new.furnishing := null; new.built_sqm := null;
  else
    new.name := null; new.developer := null; new.stage := null; new.unit_types := '{}'; new.price_to_paise := null; new.unit_count := null; new.launch_on := null;
  end if;
  if new.property_type = 'plot' then
    new.bedrooms := null; new.bathrooms := null; new.floor_no := null; new.floors := null; new.parking := null; new.furnishing := null; new.built_sqm := null; new.asking_paise := null; new.possession_on := null;
  elsif new.property_type in ('shop', 'office', 'warehouse') then
    new.bedrooms := null;
  end if;
  if tg_op = 'UPDATE' and old.property_type = 'project' and new.property_type <> 'project' and exists (select 1 from public.plots u where u.project_id = old.id) then
    raise exception 'project_has_units' using errcode = '23514';
  end if;
  if new.project_id is not null and (tg_op = 'INSERT' or new.project_id is distinct from old.project_id) then
    select * into v_parent from public.plots p where p.id = new.project_id and p.tenant_id = new.tenant_id;
    if v_parent.id is null or v_parent.property_type <> 'project' or v_parent.status in ('archived', 'sold') then raise exception 'project_not_available' using errcode = '23514'; end if;
    -- What is true of the whole project is true of its unit. It stays editable.
    if coalesce(btrim(new.rera_project_number), '') = '' and coalesce(btrim(new.rera_not_needed_reason), '') = '' then
      new.rera_project_number := v_parent.rera_project_number; new.rera_not_needed_reason := v_parent.rera_not_needed_reason;
    end if;
    new.land_use := coalesce(new.land_use, v_parent.land_use);
    new.inside_municipal := coalesce(new.inside_municipal, v_parent.inside_municipal);
  end if;

  if tg_op = 'INSERT' or (new.size_entered, new.size_unit_id, new.rate_paise, new.asking_paise, new.property_type) is distinct from (old.size_entered, old.size_unit_id, old.rate_paise, old.asking_paise, old.property_type) then
    if tg_op = 'INSERT' or new.size_unit_id <> old.size_unit_id then
      select u.sqm_factor into v_factor from public.units_for_location(new.location_id) u where u.id = new.size_unit_id;
      if v_factor is null then raise exception 'unit_not_available' using errcode = '23514'; end if;
    else
      select u.sqm_factor into v_factor from public.land_units u where u.id = new.size_unit_id;
    end if;
    new.size_sqm := round(new.size_entered * v_factor, 4);
    if new.property_type = 'plot' then
      if new.rate_paise is null then raise exception 'price_needed' using errcode = '23514'; end if;
      new.price_paise := round(new.size_entered * new.rate_paise);
    else
      if new.asking_paise is null and new.property_type <> 'project' then raise exception 'price_needed' using errcode = '23514'; end if;
      new.price_paise := new.asking_paise;
      -- A starting price is for one unit and the size is the whole land, so a project has no rate.
      new.rate_paise := case when new.property_type <> 'project' then greatest(1, round(new.asking_paise / new.size_entered)) end;
    end if;
  else
    new.size_sqm := old.size_sqm;
    new.price_paise := old.price_paise;
    new.rate_paise := old.rate_paise;
  end if;
  return new;
end $$;

create or replace function private.guard_published_plot() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- The papers were checked for this land and this kind of property. Anything else needs a fresh check.
  if old.status in ('published', 'paused') and coalesce(current_setting('app.merging', true), '') <> 'on'
     and (new.location_id, new.size_entered, new.size_unit_id, new.property_type) is distinct from (old.location_id, old.size_entered, old.size_unit_id, old.property_type) then
    raise exception 'plot_is_published' using errcode = '23514';
  end if;
  -- An agent may still be changing a draft whose papers the owner has already seen.
  if old.status = 'draft' and (new.location_id, new.size_entered, new.size_unit_id, new.property_type) is distinct from (old.location_id, old.size_entered, old.size_unit_id, old.property_type) then
    delete from public.plot_checks where plot_id = old.id and tenant_id = old.tenant_id;
  end if;
  if old.status = 'sold' and new.status = 'sold' and new is distinct from old and coalesce(current_setting('app.merging', true), '') <> 'on' then
    raise exception 'plot_is_sold' using errcode = '23514';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- papers
alter table public.plot_checks drop constraint plot_checks_kind_check, add check (kind in ('layout_approval', 'building_approval', 'title', 'land_use', 'rera'));
/* Land and whole projects need the approved layout. A building needs its sanctioned plan, or its completion or occupancy certificate. */
create function private.paper_kinds(p_type public.property_type) returns text[] language sql immutable set search_path = '' as $$
  select case when p_type in ('plot', 'project') then array['layout_approval', 'title'] else array['building_approval', 'title'] end;
$$;

create or replace function private.plot_gaps(p_plot uuid) returns text[] language sql stable security definer set search_path = '' as $$
  select array(select k from unnest(private.paper_kinds(v.property_type)) with ordinality x(k, n)
      where not exists (select 1 from public.plot_checks c where c.plot_id = v.id and c.kind = x.k and c.document_path is not null) order by n)
    || array_remove(array[
      case when v.land_use is null then 'land_use' end,
      case when v.inside_municipal is null then 'municipal' end,
      case when coalesce(btrim(v.rera_project_number), '') = '' and coalesce(btrim(v.rera_not_needed_reason), '') = '' then 'rera' end], null)
    from public.plots v where v.id = p_plot;
$$;

-- ---------------------------------------------------------------- agents and their own drafts
/* Owners and managers may change any listing. An agent only the drafts they made, until one is published. */
create function private.may_edit_plot(p_tenant uuid, p_plot uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select private.has_role(p_tenant, 'owner', 'manager') or (private.has_role(p_tenant, 'agent')
    and exists (select 1 from public.plots p where p.id = p_plot and p.tenant_id = p_tenant and p.status = 'draft' and p.created_by = (select auth.uid())));
$$;
create function private.path_plot(p_name text) returns uuid language sql immutable set search_path = '' as $$
  select case when private.path_tenant(p_name) is not null then split_part(p_name, '/', 2)::uuid end;
$$;
revoke all on function private.paper_kinds(public.property_type), private.may_edit_plot(uuid, uuid), private.path_plot(text) from public, anon;
grant execute on function private.may_edit_plot(uuid, uuid), private.path_plot(text) to authenticated;

create or replace function public.plot_missing(p_tenant uuid, p_plot uuid) returns text[] language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.may_edit_plot(p_tenant, p_plot) or not exists (select 1 from public.plots p where p.id = p_plot and p.tenant_id = p_tenant) then raise exception 'not_allowed' using errcode = '42501'; end if;
  return private.plot_gaps(p_plot);
end $$;

drop policy staff_read on public.plots;
create policy staff_read on public.plots for select to authenticated using (
  private.has_role(tenant_id, 'owner', 'manager') or (private.has_role(tenant_id, 'agent') and (status in ('published', 'paused', 'sold') or created_by = (select auth.uid()))));
drop policy staff_insert on public.plots;
create policy staff_insert on public.plots for insert to authenticated with check (private.has_role(tenant_id, 'owner', 'manager', 'agent'));
create policy agent_update on public.plots for update to authenticated
  using (status = 'draft' and created_by = (select auth.uid()) and private.has_role(tenant_id, 'agent'))
  with check (status = 'draft' and created_by = (select auth.uid()) and private.has_role(tenant_id, 'agent'));

create policy agent_draft on public.plot_locations to authenticated using (private.may_edit_plot(tenant_id, plot_id)) with check (private.may_edit_plot(tenant_id, plot_id));
drop policy staff_insert on public.plot_media;
create policy staff_insert on public.plot_media for insert to authenticated with check (private.may_edit_plot(tenant_id, plot_id) and path like tenant_id || '/' || plot_id || '/%');
drop policy staff_delete on public.plot_media;
create policy staff_delete on public.plot_media for delete to authenticated using (private.may_edit_plot(tenant_id, plot_id));
drop policy staff_insert on public.plot_videos;
create policy staff_insert on public.plot_videos for insert to authenticated with check (private.may_edit_plot(tenant_id, plot_id));
drop policy staff_delete on public.plot_videos;
create policy staff_delete on public.plot_videos for delete to authenticated using (private.may_edit_plot(tenant_id, plot_id));
create policy media_insert_own on storage.objects for insert to authenticated with check (bucket_id = 'plot-media' and private.may_edit_plot(private.path_tenant(name), private.path_plot(name)));
create policy media_delete_own on storage.objects for delete to authenticated using (bucket_id = 'plot-media' and private.may_edit_plot(private.path_tenant(name), private.path_plot(name)));

create or replace function private.limit_plot_videos() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- This runs before the policy, so it must not tell an outsider how many videos a plot has.
  if auth.uid() is not null and not private.may_edit_plot(new.tenant_id, new.plot_id) then raise insufficient_privilege; end if;
  -- One at a time for each plot, so two phones cannot pass the limit together.
  perform pg_advisory_xact_lock(hashtextextended('plot_videos:' || new.plot_id, 0));
  if (select count(*) from public.plot_videos v where v.tenant_id = new.tenant_id and v.plot_id = new.plot_id) >= 6 then raise exception 'too_many_videos'; end if;
  return new;
end $$;

-- A project is shown and visited, but what is sold is one of its units.
create function private.refuse_project_deal() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.plots p where p.id = new.plot_id and p.property_type = 'project') then raise exception 'project_not_sold' using errcode = '23514'; end if;
  return new;
end $$;
revoke all on function private.refuse_project_deal() from public, anon, authenticated;
create trigger b_refuse_project before insert on public.deals for each row execute function private.refuse_project_deal();

-- ---------------------------------------------------------------- what the website and the buyer see
create or replace function private.public_plot(p public.plots) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'code', p.code, 'size', p.size_entered, 'unit', jsonb_build_object('name_en', u.name_en, 'name_hi', u.name_hi), 'sqm', p.size_sqm,
    'pricePaise', p.price_paise, 'ratePaise', p.rate_paise, 'roadM', p.road_width_m, 'frontM', p.front_m, 'depthM', p.depth_m, 'facing', p.facing,
    'type', p.property_type, 'bedrooms', p.bedrooms, 'bathrooms', p.bathrooms, 'floorNo', p.floor_no, 'floors', p.floors, 'parking', p.parking, 'furnishing', p.furnishing, 'builtSqm', p.built_sqm,
    'name', p.name, 'developer', p.developer, 'stage', p.stage, 'unitTypes', p.unit_types, 'priceToPaise', p.price_to_paise, 'unitCount', p.unit_count, 'launchOn', p.launch_on, 'possessionOn', p.possession_on,
    -- Only while the project itself is live. A draft project's name stays inside.
    'project', (select jsonb_build_object('id', j.id, 'code', j.code, 'name', j.name) from public.plots j where j.id = p.project_id and j.tenant_id = p.tenant_id and j.status = 'published'),
    'lat', round(p.approx_lat::numeric, 3), 'lng', round(p.approx_lng::numeric, 3), 'publishedAt', p.published_at,
    'photo', private.photo_ids(p.id) -> 0,
    'area', jsonb_build_object('id', a.id, 'name_en', a.name_en, 'name_hi', a.name_hi, 'slug', a.slug),
    'city', jsonb_build_object('id', c.id, 'name_en', c.name_en, 'name_hi', c.name_hi, 'slug', c.slug))
  from public.land_units u, public.locations a join public.locations c on c.id = a.parent_id
  where u.id = p.size_unit_id and a.id = p.location_id;
$$;

create or replace function private.checked_on(p public.plots) returns date language sql stable security definer set search_path = '' as $$
  -- The older of the dates, so the page never claims a fresher check than was made.
  select min(k.checked_on) from public.plot_checks k where k.plot_id = p.id and k.kind = any (private.paper_kinds(p.property_type));
$$;
revoke all on function private.checked_on(public.plots) from public, anon, authenticated;

create or replace function public.public_plot(p_tenant uuid, p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select private.public_plot(p) || jsonb_build_object(
    'description', p.description, 'landUse', p.land_use, 'insideMunicipal', p.inside_municipal, 'reraProject', p.rera_project_number,
    'photos', private.photo_ids(p.id), 'videos', private.plot_video_list(p.id),
    'checkedOn', private.checked_on(p),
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

create or replace function private.buyer_snapshot(p_tenant uuid, p_visit uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'agent', (select m.display_name from public.memberships m where m.id = v.agent_membership_id),
    'buyerBps', (select r.buyer_brokerage_bps from public.tenant_rates r where r.tenant_id = p_tenant),
    'plots', (select jsonb_agg(jsonb_build_object('id', p.id, 'code', p.code, 'type', p.property_type, 'name', p.name, 'bedrooms', p.bedrooms, 'size', p.size_entered, 'unit', u.name_en, 'pricePaise', p.price_paise, 'area', a.name_en, 'city', c.name_en) order by vp.position)
      from public.visit_plots vp join public.plots p on p.id = vp.plot_id join public.land_units u on u.id = p.size_unit_id
      join public.locations a on a.id = p.location_id join public.locations c on c.id = a.parent_id where vp.visit_id = p_visit))
  from public.visits v where v.id = p_visit and v.tenant_id = p_tenant;
$$;

-- The standard headline now speaks of property. A broker's own headline is left alone.
alter table public.tenant_settings alter column headline_template set default '[{city} mein ]apni property, dekh kar lijiye';
update public.tenant_settings set headline_template = default where headline_template = '[{city} mein ]apna plot, dekh kar lijiye';
alter table public.tenant_settings alter column home_title_template set default '[Property in {city} | ]{brand}', alter column area_title_template set default '[Property in {area}][, {city}] | {brand}';
update public.tenant_settings set home_title_template = default where home_title_template = '[Plots in {city} | ]{brand}';
update public.tenant_settings set area_title_template = default where area_title_template = '[Plots in {area}][, {city}] | {brand}';
