-- ---------------------------------------------------------------- who is asking
create function private.is_platform_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.platform_admins a where a.user_id = (select auth.uid()));
$$;

create function private.has_role(p_tenant uuid, variadic p_roles public.membership_role[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.tenant_id = p_tenant and m.user_id = (select auth.uid()) and m.status = 'active' and m.role = any (p_roles)
  );
$$;

create function private.is_member(p_tenant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.has_role(p_tenant, 'owner', 'manager', 'agent');
$$;

create function private.my_membership(p_tenant uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.memberships m
  where m.tenant_id = p_tenant and m.user_id = (select auth.uid()) and m.status = 'active';
$$;

create function private.require_role(p_tenant uuid, variadic p_roles public.membership_role[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if p_tenant is null or not private.has_role(p_tenant, variadic p_roles) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end $$;

create function private.require_platform_admin() returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end $$;

create function private.audit(p_tenant uuid, p_action text, p_entity text, p_entity_id uuid, p_detail jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (tenant_id, actor_user_id, action, entity, entity_id, detail)
  values (p_tenant, (select auth.uid()), p_action, p_entity, p_entity_id, p_detail);
$$;

-- An agent may see a plot's exact point only while they hold a confirmed visit to it.
create function private.agent_may_locate_plot(p_tenant uuid, p_plot uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.visit_plots vp join public.visits v on v.id = vp.visit_id
    where vp.tenant_id = p_tenant and vp.plot_id = p_plot
      and v.agent_membership_id = private.my_membership(p_tenant)
      and v.status in ('confirmed', 'started', 'checked_in')
  );
$$;

create function private.agent_owns_lead(p_tenant uuid, p_lead uuid, p_must_have_brought boolean) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.leads l
    where l.tenant_id = p_tenant and l.id = p_lead
      and l.owner_membership_id = private.my_membership(p_tenant)
      and (not p_must_have_brought or l.brought_by_membership_id = l.owner_membership_id)
  );
$$;

create function private.agent_has_visit(p_tenant uuid, p_visit uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.visits v
    where v.tenant_id = p_tenant and v.id = p_visit and v.agent_membership_id = private.my_membership(p_tenant)
  );
$$;

-- ---------------------------------------------------------------- locations
create function private.slugify(p text) returns text language sql immutable set search_path = '' as $$
  select coalesce(nullif(btrim(regexp_replace(lower(p), '[^a-z0-9]+', '-', 'g'), '-'), ''), 'x-' || substr(md5(p), 1, 8));
$$;

create function private.location_path(p_location uuid)
returns table (id uuid, level public.location_level, is_active boolean, slug text, depth integer)
language sql stable security definer set search_path = '' as $$
  with recursive up as (
    select l.id, l.level, l.is_active, l.slug, l.parent_id, 0 as depth from public.locations l where l.id = p_location
    union all
    select l.id, l.level, l.is_active, l.slug, l.parent_id, up.depth + 1 from public.locations l join up on l.id = up.parent_id
  )
  select up.id, up.level, up.is_active, up.slug, up.depth from up;
$$;

create function private.location_usable(p_location uuid, p_tenant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
      select 1 from public.locations l
      where l.id = p_location and (l.approval = 'approved' or (l.approval = 'pending' and l.requested_by_tenant_id = p_tenant))
    )
    and not exists (select 1 from private.location_path(p_location) p where not p.is_active);
$$;

create function private.prepare_location() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_parent public.location_level;
  v_state_slug text;
  -- First path segments the app uses itself.
  c_reserved constant text[] := array['app', 'admin', 'api', 'plots', 'book', 'my-visit', 'privacy', 'terms', 'contact', 'design', 'v', 't', 'platform', 'manifest', 'sitemap', 'robots'];
begin
  new.name_en := btrim(regexp_replace(new.name_en, '\s+', ' ', 'g'));
  new.name_hi := btrim(new.name_hi);
  if new.parent_id is not null then
    select l.level into v_parent from public.locations l where l.id = new.parent_id;
    if v_parent is null or array_position(enum_range(null::public.location_level), new.level)
       <> array_position(enum_range(null::public.location_level), v_parent) + 1 then
      raise exception 'wrong_parent_level' using errcode = '23514';
    end if;
  end if;
  new.slug := private.slugify(coalesce(nullif(new.slug, ''), new.name_en));
  -- City names appear at the root of a tenant's URLs, so they must be unique across the country.
  if new.level = 'city' and new.approval = 'approved' and (
       new.slug = any (c_reserved)
       or exists (select 1 from public.locations l where l.level = 'city' and l.slug = new.slug and l.approval = 'approved'
                    and l.id <> new.id and l.parent_id <> new.parent_id)) then
    select p.slug into v_state_slug from private.location_path(new.parent_id) p where p.level = 'state';
    new.slug := new.slug || '-' || v_state_slug;
  end if;
  return new;
end $$;
create trigger prepare before insert or update of name_en, name_hi, slug, parent_id, level on public.locations
  for each row execute function private.prepare_location();

create function private.add_redirect(p_city text, p_area text, p_to uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.location_redirects (city_slug, area_slug, to_location_id) values (p_city, p_area, p_to)
  on conflict (city_slug, area_slug) do update set to_location_id = excluded.to_location_id;
$$;

-- Changing an address keeps the old one working.
create function private.redirect_on_slug_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.approval = 'approved' and old.approval = 'approved' and new.slug <> old.slug then
    if new.level = 'city' then
      perform private.add_redirect(old.slug, '', new.id);
      perform private.add_redirect(old.slug, a.slug, a.id) from public.locations a where a.parent_id = new.id and a.approval = 'approved';
    elsif new.level = 'area' then
      perform private.add_redirect(c.slug, old.slug, new.id) from public.locations c where c.id = new.parent_id;
    end if;
  end if;
  return null;
end $$;
create trigger redirect_old_slug after update of slug on public.locations for each row execute function private.redirect_on_slug_change();

create function private.check_tenant_location() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v public.locations;
begin
  select * into v from public.locations where id = new.location_id;
  if v.level not in ('city', 'area') then raise exception 'city_or_area_only' using errcode = '23514'; end if;
  if new.is_default and v.level <> 'city' then raise exception 'default_must_be_city' using errcode = '23514'; end if;
  if tg_op = 'INSERT' then
    if current_setting('app.merging', true) is distinct from 'on' and not private.location_usable(new.location_id, new.tenant_id) then
      raise exception 'location_not_available' using errcode = '23514';
    end if;
    if v.level = 'area' and not exists (
      select 1 from public.tenant_locations tl where tl.tenant_id = new.tenant_id and tl.location_id = v.parent_id) then
      raise exception 'choose_city_first' using errcode = '23514';
    end if;
  end if;
  return new;
end $$;
create trigger check_location before insert or update on public.tenant_locations for each row execute function private.check_tenant_location();

-- Removing a city from a tenant also removes its areas. Plots already there are untouched.
create function private.drop_child_areas() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('app.merging', true) is distinct from 'on' then
    delete from public.tenant_locations tl using public.locations l
    where tl.tenant_id = old.tenant_id and l.id = tl.location_id and l.parent_id = old.location_id;
  end if;
  return null;
end $$;
create trigger drop_areas after delete on public.tenant_locations for each row execute function private.drop_child_areas();

create function private.record_admin_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := case when tg_op = 'DELETE' then old.id else new.id end;
begin
  if (select auth.uid()) is not null and private.is_platform_admin() then
    perform private.audit(null, lower(tg_op), tg_table_name, v_id);
  end if;
  return null;
end $$;
create trigger audit_change after insert or update or delete on public.locations for each row execute function private.record_admin_change();
create trigger audit_change after insert or update or delete on public.land_units for each row execute function private.record_admin_change();
create trigger audit_change after insert or update or delete on public.state_rules for each row execute function private.record_admin_change();

create function private.merge_location(p_from uuid, p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_from public.locations;
  v_to public.locations;
  v_child public.locations;
  v_twin uuid;
  v_city_slug text;
begin
  select * into v_from from public.locations where id = p_from for update;
  select * into v_to from public.locations where id = p_to for update;
  if v_from.id is null or v_to.id is null or v_from.id = v_to.id then raise exception 'merge_not_found' using errcode = '23514'; end if;
  if v_from.level <> v_to.level or v_from.level = 'country' then raise exception 'merge_same_level' using errcode = '23514'; end if;
  if v_to.approval <> 'approved' or v_from.approval = 'merged' then raise exception 'merge_not_approved' using errcode = '23514'; end if;

  if v_from.level = 'area' then
    select c.slug into v_city_slug from public.locations c where c.id = v_from.parent_id;
    if v_from.approval = 'approved' then perform private.add_redirect(v_city_slug, v_from.slug, p_to); end if;
  elsif v_from.level = 'city' then
    perform private.add_redirect(v_from.slug, '', p_to);
  end if;

  -- Tenants of the old location get the new one first, so children always have their city.
  if v_from.level = 'area' then
    insert into public.tenant_locations (tenant_id, location_id, sort_order)
      select tl.tenant_id, v_to.parent_id, tl.sort_order from public.tenant_locations tl where tl.location_id = p_from
      on conflict do nothing;
  end if;
  insert into public.tenant_locations (tenant_id, location_id, sort_order)
    select tl.tenant_id, p_to, tl.sort_order from public.tenant_locations tl where tl.location_id = p_from
    on conflict do nothing;

  for v_child in select * from public.locations where parent_id = p_from and approval <> 'merged' loop
    select l.id into v_twin from public.locations l where l.parent_id = p_to and l.slug = v_child.slug and l.approval = 'approved';
    if v_child.level = 'area' and v_child.approval = 'approved' then
      perform private.add_redirect(v_from.slug, v_child.slug, coalesce(v_twin, v_child.id));
    end if;
    if v_twin is not null then
      perform private.merge_location(v_child.id, v_twin);
    else
      update public.locations set parent_id = p_to where id = v_child.id;
    end if;
  end loop;

  insert into public.membership_locations (tenant_id, membership_id, location_id)
    select ml.tenant_id, ml.membership_id, p_to from public.membership_locations ml where ml.location_id = p_from
    on conflict do nothing;
  -- One default per tenant: clear it here before moving it.
  update public.tenant_locations set is_default = false where location_id = p_from and is_default;
  delete from public.membership_locations where location_id = p_from;

  update public.plots set location_id = p_to where location_id = p_from;
  update public.leads set interest_location_id = p_to where interest_location_id = p_from;
  insert into public.tenant_rera_registrations (tenant_id, state_id, number, valid_until)
    select r.tenant_id, p_to, r.number, r.valid_until from public.tenant_rera_registrations r where r.state_id = p_from
    on conflict do nothing;
  delete from public.tenant_rera_registrations where state_id = p_from;
  update public.state_rules set location_id = p_to where location_id = p_from;
  -- Units used by plots keep their own row; a clashing code stays on the old location, switched off.
  update public.land_units u set location_id = p_to, is_default = false
    where u.location_id = p_from and not exists (select 1 from public.land_units o where o.location_id = p_to and o.code = u.code);
  update public.land_units set is_active = false where location_id = p_from;
  delete from public.tenant_locations where location_id = p_from;

  update public.location_redirects set to_location_id = p_to where to_location_id = p_from;
  update public.locations set approval = 'merged', merged_into_id = p_to, is_active = false where id = p_from;
  update public.locations set merged_into_id = p_to where merged_into_id = p_from;
end $$;

create function public.merge_location(p_from uuid, p_to uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_defaults uuid[];
begin
  perform private.require_platform_admin();
  perform set_config('app.merging', 'on', true);
  select array_agg(tl.tenant_id) into v_defaults from public.tenant_locations tl where tl.location_id = p_from and tl.is_default;
  perform private.merge_location(p_from, p_to);
  update public.tenant_locations set is_default = true where location_id = p_to and tenant_id = any (coalesce(v_defaults, '{}'));
  perform private.audit(null, 'merge', 'locations', p_from, jsonb_build_object('into', p_to));
  perform set_config('app.merging', 'off', true);
end $$;

create function public.approve_area(p_location uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  update public.locations set approval = 'approved' where id = p_location and approval = 'pending';
  if not found then raise exception 'not_pending' using errcode = '23514'; end if;
exception when unique_violation then
  raise exception 'already_exists_merge' using errcode = '23505';
end $$;

-- An owner asks for a missing area. It works for them at once; if it already exists it is simply added.
create function public.request_area(p_tenant uuid, p_city uuid, p_name_en text, p_name_hi text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_existing boolean := true;
begin
  perform private.require_role(p_tenant, 'owner');
  if not exists (select 1 from public.tenant_locations tl join public.locations l on l.id = tl.location_id
                 where tl.tenant_id = p_tenant and l.id = p_city and l.level = 'city') then
    raise exception 'choose_city_first' using errcode = '23514';
  end if;
  select l.id into v_id from public.locations l
    where l.parent_id = p_city and l.slug = private.slugify(p_name_en)
      and (l.approval = 'approved' or (l.approval = 'pending' and l.requested_by_tenant_id = p_tenant));
  if v_id is null then
    if (select count(*) from public.locations where requested_by_tenant_id = p_tenant and approval = 'pending') >= 50 then
      raise exception 'too_many_pending' using errcode = '23514';
    end if;
    v_existing := false;
    insert into public.locations (level, parent_id, name_en, name_hi, slug, approval, requested_by_tenant_id)
      values ('area', p_city, p_name_en, p_name_hi, '', 'pending', p_tenant) returning id into v_id;
  end if;
  insert into public.tenant_locations (tenant_id, location_id) values (p_tenant, v_id) on conflict do nothing;
  return jsonb_build_object('id', v_id, 'existing', v_existing);
end $$;

-- Preview and import share one path: the preview does the work, then rolls it back.
create function public.import_locations(p_country uuid, p_rows jsonb, p_commit boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_row jsonb;
  v_no integer := 0;
  v_out jsonb := '[]';
  v_new jsonb;
  v_parent uuid;
  v_id uuid;
  v_level text;
  v_name text;
  v_errors integer := 0;
  v_error text;
  v_leaf_new boolean;
begin
  perform private.require_platform_admin();
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 2000 then raise exception 'too_many_rows' using errcode = '22023'; end if;
  begin
    for v_row in select * from jsonb_array_elements(p_rows) loop
      v_no := v_no + 1;
      v_new := '[]';
      v_error := null;
      v_parent := p_country;
      begin
        foreach v_level in array array['state', 'district', 'city', 'area'] loop
          v_name := btrim(regexp_replace(coalesce(v_row ->> v_level, ''), '\s+', ' ', 'g'));
          if v_name = '' then raise exception 'missing_%', v_level using errcode = '22023'; end if;
          select l.id into v_id from public.locations l
            where l.parent_id = v_parent and l.approval = 'approved' and (lower(l.name_en) = lower(v_name) or l.slug = private.slugify(v_name))
            limit 1;
          v_leaf_new := v_id is null;
          if v_id is null then
            insert into public.locations (level, parent_id, name_en, name_hi, slug, center_lat, center_lng)
              values (v_level::public.location_level, v_parent, v_name, coalesce(v_row ->> (v_level || '_hi'), ''), '',
                      case when v_level = 'area' then nullif(v_row ->> 'lat', '')::double precision end,
                      case when v_level = 'area' then nullif(v_row ->> 'lng', '')::double precision end)
              returning id into v_id;
            v_new := v_new || to_jsonb(v_level);
          end if;
          v_parent := v_id;
        end loop;
      exception
        when raise_exception or invalid_parameter_value then v_error := sqlerrm;
        when invalid_text_representation or check_violation or numeric_value_out_of_range then v_error := 'bad_value';
      end;
      if v_error is not null then v_errors := v_errors + 1; end if;
      v_out := v_out || jsonb_build_object('row', v_no, 'area', v_row ->> 'area', 'city', v_row ->> 'city',
        'status', case when v_error is not null then 'error' when v_leaf_new then 'new' else 'duplicate' end,
        'error', v_error, 'creates', v_new);
    end loop;
    if not p_commit or v_errors > 0 then raise exception 'rollback_preview' using errcode = 'P0099'; end if;
  exception when sqlstate 'P0099' then
    return jsonb_build_object('committed', false, 'errors', v_errors, 'rows', v_out);
  end;
  return jsonb_build_object('committed', true, 'errors', 0, 'rows', v_out);
end $$;

-- Units shown for a place: country units, overridden by the state's, then the district's.
create function public.units_for_location(p_location uuid)
returns table (id uuid, code text, name_en text, name_hi text, sqm_factor numeric, is_default boolean)
language sql stable security definer set search_path = '' as $$
  with nearest as (
    select distinct on (u.code) u.*, p.depth from private.location_path(p_location) p join public.land_units u on u.location_id = p.id
    order by u.code, p.depth
  ), active as (select * from nearest n where n.is_active)
  select a.id, a.code, a.name_en, a.name_hi, a.sqm_factor,
         a.id = (select d.id from active d where d.is_default order by d.depth limit 1)
  from active a order by a.sort_order, a.code;
$$;

create function public.set_default_city(p_tenant uuid, p_city uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  update public.tenant_locations set is_default = false where tenant_id = p_tenant and is_default;
  update public.tenant_locations set is_default = true where tenant_id = p_tenant and location_id = p_city;
  if not found then raise exception 'choose_city_first' using errcode = '23514'; end if;
end $$;

create function public.reorder_locations(p_tenant uuid, p_locations uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  update public.tenant_locations tl set sort_order = o.n
    from unnest(p_locations) with ordinality o (id, n) where tl.tenant_id = p_tenant and tl.location_id = o.id;
end $$;

-- ---------------------------------------------------------------- plots
-- Size, price and code are worked out here, so a client can never send them.
create function private.prepare_plot() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_factor numeric; v_level public.location_level; v_moving boolean := current_setting('app.merging', true) = 'on';
begin
  if tg_op = 'INSERT' then
    update public.tenants set last_plot_no = last_plot_no + 1 where id = new.tenant_id returning 'p-' || last_plot_no into new.code;
  else
    new.code := old.code;
  end if;
  if not coalesce(v_moving, false) and (tg_op = 'INSERT' or new.location_id <> old.location_id) then
    select l.level into v_level from public.locations l where l.id = new.location_id;
    if v_level is distinct from 'area' then raise exception 'area_required' using errcode = '23514'; end if;
    if not private.location_usable(new.location_id, new.tenant_id)
       or not exists (select 1 from public.tenant_locations tl where tl.tenant_id = new.tenant_id and tl.location_id = new.location_id) then
      raise exception 'location_not_available' using errcode = '23514';
    end if;
  end if;
  if tg_op = 'INSERT' or (new.size_entered, new.size_unit_id, new.rate_paise) is distinct from (old.size_entered, old.size_unit_id, old.rate_paise) then
    if tg_op = 'INSERT' or new.size_unit_id <> old.size_unit_id then
      select u.sqm_factor into v_factor from public.units_for_location(new.location_id) u where u.id = new.size_unit_id;
      if v_factor is null then raise exception 'unit_not_available' using errcode = '23514'; end if;
    else
      select u.sqm_factor into v_factor from public.land_units u where u.id = new.size_unit_id;
    end if;
    new.size_sqm := round(new.size_entered * v_factor, 4);
    new.price_paise := round(new.size_entered * new.rate_paise);
  else
    new.size_sqm := old.size_sqm;
    new.price_paise := old.price_paise;
  end if;
  return new;
end $$;
create trigger prepare before insert or update on public.plots for each row execute function private.prepare_plot();

-- ---------------------------------------------------------------- team
create function public.create_invite(p_tenant uuid, p_phone text, p_name text, p_role public.membership_role, p_token_hash text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_role(p_tenant, 'owner');
  if exists (select 1 from public.memberships m where m.tenant_id = p_tenant and m.phone = p_phone and m.status = 'active') then
    raise exception 'already_member' using errcode = '23505';
  end if;
  -- A new link replaces any earlier one for the same number.
  update public.invites set revoked_at = now() where tenant_id = p_tenant and phone = p_phone and accepted_at is null and revoked_at is null;
  insert into public.invites (tenant_id, phone, display_name, role, token_hash, created_by)
    values (p_tenant, p_phone, p_name, p_role, p_token_hash, (select auth.uid())) returning id into v_id;
  perform private.audit(p_tenant, 'create', 'invites', v_id, jsonb_build_object('role', p_role));
  return v_id;
end $$;

create function public.revoke_invite(p_tenant uuid, p_invite uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  update public.invites set revoked_at = now() where id = p_invite and tenant_id = p_tenant and accepted_at is null and revoked_at is null;
  if found then perform private.audit(p_tenant, 'revoke', 'invites', p_invite); end if;
end $$;

create function public.accept_invite(p_tenant uuid, p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v public.invites; v_phone text; v_member uuid;
begin
  select '+' || u.phone into v_phone from auth.users u where u.id = (select auth.uid()) and u.phone_confirmed_at is not null;
  if v_phone is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into v from public.invites i
    where i.tenant_id = p_tenant and i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') for update;
  if v.id is null or v.revoked_at is not null then raise exception 'invite_invalid' using errcode = '22023'; end if;
  if v.phone <> v_phone then raise exception 'invite_other_phone' using errcode = '42501'; end if;
  if v.accepted_at is not null then raise exception 'invite_used' using errcode = '22023'; end if;
  if v.expires_at <= now() then raise exception 'invite_expired' using errcode = '22023'; end if;
  insert into public.memberships (tenant_id, user_id, role, display_name, phone)
    values (p_tenant, (select auth.uid()), v.role, v.display_name, v_phone)
    on conflict (tenant_id, user_id) do update set role = excluded.role, status = 'active', display_name = excluded.display_name
      where public.memberships.status = 'disabled'
    returning id into v_member;
  if v_member is null then raise exception 'already_member' using errcode = '23505'; end if;
  update public.invites set accepted_at = now() where id = v.id;
  perform private.audit(p_tenant, 'accept', 'invites', v.id);
  return v_member;
end $$;

create function public.update_member(p_tenant uuid, p_membership uuid, p_role public.membership_role, p_status public.membership_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  -- Serialise team changes, so two owners cannot remove each other at once.
  perform 1 from public.tenants where id = p_tenant for update;
  update public.memberships set role = p_role, status = p_status where id = p_membership and tenant_id = p_tenant;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if not exists (select 1 from public.memberships m where m.tenant_id = p_tenant and m.role = 'owner' and m.status = 'active') then
    raise exception 'last_owner' using errcode = '23514';
  end if;
  perform private.audit(p_tenant, 'update', 'memberships', p_membership, jsonb_build_object('role', p_role, 'status', p_status));
end $$;

create function public.set_member_cities(p_tenant uuid, p_membership uuid, p_cities uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  if exists (select 1 from unnest(p_cities) c left join public.locations l on l.id = c where l.level is distinct from 'city') then
    raise exception 'city_or_area_only' using errcode = '23514';
  end if;
  delete from public.membership_locations where tenant_id = p_tenant and membership_id = p_membership;
  insert into public.membership_locations (tenant_id, membership_id, location_id) select p_tenant, p_membership, c from unnest(p_cities) c;
end $$;

-- ---------------------------------------------------------------- public and server-only reads
-- What a hostname stands for. Only values the site prints anyway.
create function public.resolve_host(p_host text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tenantId', t.id, 'slug', t.slug, 'name', t.name, 'accent', t.accent, 'scenery', t.scenery, 'logoPath', t.logo_path,
    'contactPhone', t.contact_phone, 'status', t.status, 'kind', d.kind, 'isSample', t.is_sample,
    'reraNumber', (select r.number from public.tenant_rera_registrations r where r.tenant_id = t.id
                     and r.state_id in (select p.id from public.tenant_locations tl, private.location_path(tl.location_id) p
                                        where tl.tenant_id = t.id and tl.is_default and p.level = 'state')),
    'defaultCity', (select l.name_en from public.tenant_locations tl join public.locations l on l.id = tl.location_id
                      where tl.tenant_id = t.id and tl.is_default),
    'homeTitle', s.home_title_template, 'headline', s.headline_template,
    'primaryHost', (select p.hostname from public.tenant_domains p where p.tenant_id = t.id and p.is_primary and p.status = 'live'))
  from public.tenant_domains d
  join public.tenants t on t.id = d.tenant_id
  left join public.tenant_settings s on s.tenant_id = t.id
  where d.hostname = p_host and (d.kind = 'preview' or d.status = 'live');
$$;

-- Fixed window counter. True means the action may go ahead.
create function public.take_rate_limit(p_key text, p_limit integer, p_seconds integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_hits integer; v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds);
begin
  insert into public.rate_limits (key, window_start) values (p_key, v_window)
    on conflict (key, window_start) do update set hits = public.rate_limits.hits + 1 returning hits into v_hits;
  if random() < 0.01 then delete from public.rate_limits where window_start < now() - interval '2 days'; end if;
  return v_hits <= p_limit;
end $$;

-- A code is sent only to people who could log in here. The screen never says which case it was.
create function public.may_receive_code(p_phone text, p_tenant uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case when p_tenant is null then
    exists (select 1 from public.platform_admins a join auth.users u on u.id = a.user_id where '+' || u.phone = p_phone)
  else
    exists (select 1 from public.memberships m where m.tenant_id = p_tenant and m.phone = p_phone and m.status = 'active')
    or exists (select 1 from public.invites i where i.tenant_id = p_tenant and i.phone = p_phone
                 and i.accepted_at is null and i.revoked_at is null and i.expires_at > now())
  end;
$$;

-- How phone numbers are written in each active country. Needed before anyone is logged in.
create function public.phone_formats() returns table (prefix text, pattern text)
language sql stable security definer set search_path = '' as $$
  select l.phone_prefix, l.phone_pattern from public.locations l where l.level = 'country' and l.is_active order by l.sort_order;
$$;

-- Who asked for which area. Kept out of the locations table's readable columns, so tenants never see each other here.
create function public.pending_areas()
returns table (id uuid, name_en text, name_hi text, city_id uuid, city text, tenant text, plots bigint, created_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query select l.id, l.name_en, l.name_hi, c.id, c.name_en, t.name,
      (select count(*) from public.plots p where p.location_id = l.id), l.created_at
    from public.locations l join public.locations c on c.id = l.parent_id join public.tenants t on t.id = l.requested_by_tenant_id
    where l.approval = 'pending' order by l.created_at;
end $$;

create function private.create_tenant_defaults() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.tenant_settings (tenant_id) values (new.id);
  insert into public.tenant_rates (tenant_id) values (new.id);
  return null;
end $$;
create trigger defaults after insert on public.tenants for each row execute function private.create_tenant_defaults();
