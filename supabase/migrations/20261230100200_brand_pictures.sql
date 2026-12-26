-- A tab icon and up to five home page photos for every broker, and the same for the platform's own website.
create function private.own_paths(p_paths text[], p_owner text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(cardinality(p_paths), 0) <= 5 and array_position(p_paths, null) is null and not exists (select 1 from unnest(p_paths) p where p !~ ('^' || p_owner || '/[0-9a-f-]{36}\.webp$'));
$$;
revoke all on function private.own_paths(text[], text) from public;
grant execute on function private.own_paths(text[], text) to authenticated, service_role; -- the check below runs as whoever saves

alter table public.tenants add column icon_path text, add column hero_paths text[] not null default '{}';
update public.tenants set hero_paths = array[hero_path] where hero_path is not null;
alter table public.tenants
  drop column hero_path,
  add constraint icon_path_own check (icon_path is null or icon_path like id || '/%'),
  add constraint hero_paths_own check (private.own_paths(hero_paths, id::text));
grant update (icon_path, hero_paths) on public.tenants to authenticated;

create or replace function public.public_site(p_tenant uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'about', s.about, 'legalName', s.legal_name, 'address', s.address, 'email', t.contact_email, 'whatsapp', t.whatsapp_phone, 'hasLogo', t.logo_path is not null, 'hasIcon', t.icon_path is not null, 'slides', case when t.scenery = 'photo' then cardinality(t.hero_paths) else 0 end,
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

create or replace function public.public_brand_image(p_tenant uuid, p_kind text) returns text language sql stable security definer set search_path = '' as $$
  select case when p_kind = 'logo' then t.logo_path when p_kind = 'icon' then t.icon_path when p_kind ~ '^hero-[1-5]$' then t.hero_paths[right(p_kind, 1)::int] end from public.tenants t where t.id = p_tenant;
$$;

-- ---------------------------------------------------------------- the platform's own look
create policy platform_brand_read on storage.objects for select to authenticated using (bucket_id = 'brand' and name ~ '^platform/[^/]+$' and (select private.is_platform_admin()));
create policy platform_brand_insert on storage.objects for insert to authenticated with check (bucket_id = 'brand' and name ~ '^platform/[^/]+$' and (select private.is_platform_admin()));
create policy platform_brand_delete on storage.objects for delete to authenticated using (bucket_id = 'brand' and name ~ '^platform/[^/]+$' and (select private.is_platform_admin()));

create function public.platform_look() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('accent', null, 'logo', null, 'icon', null, 'slides', '[]'::jsonb, 'version', 0) || coalesce(private.setting('look'), '{}');
$$;
create function public.save_platform_look(p_accent text, p_logo text, p_icon text, p_slides text[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if p_accent !~ '^#[0-9a-f]{6}$' or p_slides is null or not private.own_paths(p_slides, 'platform') or not private.own_paths(array_remove(array[p_logo, p_icon], null), 'platform') then
    raise exception 'bad_value' using errcode = '22023';
  end if;
  insert into public.platform_settings (key, value) values ('look', jsonb_build_object('accent', p_accent, 'logo', p_logo, 'icon', p_icon, 'slides', to_jsonb(p_slides), 'version', extract(epoch from clock_timestamp())::bigint))
    on conflict (key) do update set value = excluded.value;
  perform private.audit(null, 'save', 'platform_look', null, jsonb_build_object('accent', p_accent, 'logo', p_logo is not null, 'icon', p_icon is not null, 'slides', cardinality(p_slides)));
end $$;
revoke all on function public.platform_look(), public.save_platform_look(text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.platform_look() to service_role;
grant execute on function public.save_platform_look(text, text, text, text[]) to authenticated;
