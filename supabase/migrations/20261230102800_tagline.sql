-- A line under the logo and the name, and whether the name stands beside the logo. Both are the owner's choice; the name itself stays, because bills, policies and messages need it.
create function private.good_tagline(p text) returns boolean language sql immutable set search_path = '' as $$ select p = btrim(p) and char_length(p) <= 60 and p !~ '[[:cntrl:]<>]' $$;
revoke execute on function private.good_tagline(text) from public, anon;
grant execute on function private.good_tagline(text) to authenticated, service_role;
alter table public.tenants add column tagline text not null default '' check (private.good_tagline(tagline)), add column show_name boolean not null default true;
comment on column public.tenants.show_name is 'False hides the name beside the logo. Without a logo the name always shows.';
grant update (tagline, show_name) on public.tenants to authenticated;

create or replace function public.resolve_host(p_host text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'tenantId', t.id, 'slug', t.slug, 'name', t.name, 'accent', t.accent, 'scenery', t.scenery, 'logoPath', t.logo_path, 'tagline', t.tagline, 'showName', t.show_name,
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
$$;

create or replace function public.platform_look() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('accent', null, 'logo', null, 'icon', null, 'slides', '[]'::jsonb, 'version', 0) || coalesce(private.setting('look'), '{}')
    || jsonb_build_object('scene', coalesce(private.setting('scene'), '{"home": {"land": "valley", "weather": "clear"}, "head": null}'))
    || jsonb_build_object('tagline', '', 'showName', true) || coalesce(private.setting('tagline'), '{}');
$$;
create function public.save_platform_tagline(p_tagline text, p_show_name boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if private.good_tagline(p_tagline) is not true or p_show_name is null then raise exception 'bad_value' using errcode = '22023'; end if;
  insert into public.platform_settings (key, value) values ('tagline', jsonb_build_object('tagline', p_tagline, 'showName', p_show_name)) on conflict (key) do update set value = excluded.value;
  perform private.audit(null, 'save', 'platform_tagline', null, jsonb_build_object('tagline', p_tagline, 'showName', p_show_name));
end $$;
revoke all on function public.save_platform_tagline(text, boolean) from public, anon, authenticated;
grant execute on function public.save_platform_tagline(text, boolean) to authenticated;
