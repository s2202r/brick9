-- A broker with an older free address may move to one under the platform's own domain. The old address sends visitors on.
alter table public.tenant_domains add column moved_to text, add constraint not_to_itself check (moved_to <> hostname and (moved_to is null or kind = 'preview'));

create or replace function public.resolve_host(p_host text) returns jsonb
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
    'primaryHost', (select p.hostname from public.tenant_domains p where p.tenant_id = t.id and p.is_primary and p.status = 'live'),
    -- Only while the new address works. If it breaks, the old one answers again.
    'movedTo', (select n.hostname from public.tenant_domains n where n.tenant_id = t.id and n.hostname = d.moved_to and n.status = 'live' and n.error_code is null))
  from public.tenant_domains d
  join public.tenants t on t.id = d.tenant_id
  left join public.tenant_settings s on s.tenant_id = t.id
  where d.hostname = p_host and (d.kind = 'preview' or d.status = 'live');
$$;

/* The first half: the new address is written down, so that it can be prepared while the old one goes on as before. Its name comes from here, never from the caller. */
create function public.prepare_address_move(p_tenant uuid) returns text language plpgsql security definer set search_path = '' as $$
declare v_host text;
begin
  perform private.require_role(p_tenant, 'owner');
  select t.slug || '.' || regexp_replace(d.hostname, '^www\.', '') into v_host from public.tenants t, public.platform_domains d where t.id = p_tenant and d.for_brokers;
  if v_host is null then raise exception 'not_found' using errcode = '22023'; end if;
  if exists (select 1 from public.tenant_domains d where d.hostname = v_host and d.tenant_id <> p_tenant) then raise exception 'domain_taken' using errcode = '23505'; end if;
  if not exists (select 1 from public.tenant_domains d where d.hostname = v_host) then
    insert into public.tenant_domains (tenant_id, hostname, kind, status) values (p_tenant, v_host, 'preview', 'verified');
    perform private.audit(p_tenant, 'prepare_move', 'tenant_domains', null, jsonb_build_object('host', v_host));
  end if;
  return v_host;
end $$;

/* The second half, called by the server once the new address really opens. */
create function public.finish_address_move(p_tenant uuid, p_host text) returns void language plpgsql security definer set search_path = '' as $$
declare v_main public.tenant_domains;
begin
  perform 1 from public.tenants t where t.id = p_tenant for update;
  if not exists (select 1 from public.tenant_domains d where d.tenant_id = p_tenant and d.hostname = p_host and d.kind = 'preview') then raise exception 'not_found' using errcode = '22023'; end if;
  update public.tenant_domains set status = 'live', error_code = null, moved_to = null where hostname = p_host;
  update public.tenant_domains set moved_to = p_host where tenant_id = p_tenant and kind = 'preview' and hostname <> p_host;
  -- A domain of the broker's own stays the main one.
  select * into v_main from public.tenant_domains d where d.tenant_id = p_tenant and d.is_primary;
  if v_main.id is null or v_main.kind = 'preview' then
    update public.tenant_domains set is_primary = false where tenant_id = p_tenant and is_primary;
    update public.tenant_domains set is_primary = true where hostname = p_host;
  end if;
  perform private.audit(p_tenant, 'move', 'tenant_domains', null, jsonb_build_object('host', p_host));
end $$;

revoke all on function public.prepare_address_move(uuid), public.finish_address_move(uuid, text) from public, anon, authenticated;
grant execute on function public.prepare_address_move(uuid) to authenticated;
grant execute on function public.prepare_address_move(uuid), public.finish_address_move(uuid, text) to service_role;
