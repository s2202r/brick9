-- New brokers may get their free address under the platform's own domain: name.example.in. Addresses given earlier stay.
alter table public.platform_domains add column for_brokers boolean not null default false, add column broker_record jsonb,
  add constraint brokers_need_live check (not for_brokers or (status = 'live' and hostname not like '%.vercel.app'));
create unique index one_broker_domain on public.platform_domains (for_brokers) where for_brokers;

create or replace function public.platform_identity() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', private.setting('name'), 'hosts', coalesce((select jsonb_agg(d.hostname order by d.hostname) from public.platform_domains d where d.status = 'live'), '[]'::jsonb),
    'main', (select d.hostname from public.platform_domains d where d.is_main and d.error_code is null),
    'brokers', (select regexp_replace(d.hostname, '^www\.', '') from public.platform_domains d where d.for_brokers));
$$;

/* The server has looked at the DNS line before it says "on". The line is kept so that the admin can copy it. */
create function public.set_broker_domain(p_host text, p_on boolean, p_record jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if not exists (select 1 from public.platform_domains d where d.hostname = p_host and d.status = 'live' and d.hostname not like '%.vercel.app') then raise exception 'domain_not_live' using errcode = '23514'; end if;
  if p_on then update public.platform_domains set for_brokers = false where for_brokers and hostname <> p_host; end if;
  update public.platform_domains set for_brokers = p_on, broker_record = coalesce(p_record, broker_record) where hostname = p_host;
  perform private.audit(null, 'brokers', 'platform_domains', null, jsonb_build_object('host', p_host, 'on', p_on));
end $$;

/* Whether the hosting provider serves a free address. A problem shows up in the admin's list of domains. */
create function public.set_address_problem(p_tenant uuid, p_host text, p_error text) returns void language sql security definer set search_path = '' as $$
  update public.tenant_domains set error_code = p_error, checked_at = now() where tenant_id = p_tenant and hostname = p_host and kind = 'preview';
$$;

/* A broker cannot take the platform's address, or connect a name under it. A free address the platform gives is under it, but may not be the platform's own. */
create or replace function private.not_the_platforms() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.platform_domains d where new.hostname = d.hostname or (new.kind = 'custom' and '.' || new.hostname like '%.' || regexp_replace(d.hostname, '^www\.', ''))) then
    raise exception 'domain_taken' using errcode = '23505';
  end if;
  return new;
end $$;

revoke all on function public.set_broker_domain(text, boolean, jsonb), public.set_address_problem(uuid, text, text) from public, anon, authenticated;
grant execute on function public.set_broker_domain(text, boolean, jsonb) to authenticated;
grant execute on function public.set_broker_domain(text, boolean, jsonb), public.set_address_problem(uuid, text, text) to service_role;
