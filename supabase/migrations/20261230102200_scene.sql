-- The land and the weather round the 3D town: on the home page, and on top of the other pages. An empty head_* follows the home page.
create function private.good_scene(p_land text, p_weather text) returns boolean language sql immutable set search_path = '' as $$
  select p_land in ('city', 'mountains', 'peaks', 'valley', 'forest', 'desert') and p_weather in ('clear', 'hot', 'dry', 'rain', 'mist', 'snow')
$$;
revoke all on function private.good_scene(text, text) from public;
grant execute on function private.good_scene(text, text) to authenticated, service_role;

alter table public.tenants
  add column hero_land text not null default 'city',
  add column hero_weather text not null default 'clear',
  add column head_land text,
  add column head_weather text,
  add constraint tenants_hero_scene check (private.good_scene(hero_land, hero_weather)),
  add constraint tenants_head_scene check ((head_land is null and head_weather is null) or (head_land is not null and head_weather is not null and private.good_scene(head_land, head_weather)));
grant update (hero_land, hero_weather, head_land, head_weather) on public.tenants to authenticated;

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


-- The platform's own website. Until its admin chooses, it stands in a green valley.
create or replace function public.platform_look() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('accent', null, 'logo', null, 'icon', null, 'slides', '[]'::jsonb, 'version', 0) || coalesce(private.setting('look'), '{}')
    || jsonb_build_object('scene', coalesce(private.setting('scene'), '{"home": {"land": "valley", "weather": "clear"}, "head": null}'));
$$;

create function public.save_platform_scene(p_scene jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_home jsonb := p_scene -> 'home';
  v_head jsonb := nullif(p_scene -> 'head', 'null');
begin
  perform private.require_platform_admin();
  if private.good_scene(v_home ->> 'land', v_home ->> 'weather') is not true or (v_head is not null and private.good_scene(v_head ->> 'land', v_head ->> 'weather') is not true) then
    raise exception 'bad_value' using errcode = '22023';
  end if;
  v_home := jsonb_build_object('land', v_home ->> 'land', 'weather', v_home ->> 'weather');
  v_head := case when v_head is not null then jsonb_build_object('land', v_head ->> 'land', 'weather', v_head ->> 'weather') end;
  insert into public.platform_settings (key, value) values ('scene', jsonb_build_object('home', v_home, 'head', v_head)) on conflict (key) do update set value = excluded.value;
  perform private.audit(null, 'save', 'platform_scene', null, jsonb_build_object('home', v_home, 'head', v_head));
end $$;
revoke all on function public.save_platform_scene(jsonb) from public, anon, authenticated;
grant execute on function public.save_platform_scene(jsonb) to authenticated;
