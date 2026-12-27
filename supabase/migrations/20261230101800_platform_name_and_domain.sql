-- The platform admin names the platform and gives it its own web address. The server's first address keeps working, so nobody is ever locked out.
create table public.platform_domains (
  hostname text primary key check (hostname = lower(hostname) and hostname ~ '^[a-z0-9.-]+$' and length(hostname) <= 253),
  status public.domain_status not null default 'waiting_dns',
  is_main boolean not null default false,
  error_code text,
  records jsonb not null default '[]',
  checked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (not is_main or status = 'live')
);
create unique index one_main_platform_domain on public.platform_domains (is_main) where is_main;
create trigger touch before update on public.platform_domains for each row execute function private.touch_updated_at();
alter table public.platform_domains enable row level security;
revoke all on public.platform_domains from anon, authenticated;
grant select on public.platform_domains to authenticated;
create policy read on public.platform_domains for select to authenticated using ((select private.is_platform_admin()));

/* What everybody may know: the name, the addresses that work, and the main one. A main address whose DNS broke is not sent to. */
create function public.platform_identity() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', private.setting('name'), 'hosts', coalesce((select jsonb_agg(d.hostname order by d.hostname) from public.platform_domains d where d.status = 'live'), '[]'::jsonb),
    'main', (select d.hostname from public.platform_domains d where d.is_main and d.error_code is null));
$$;

create function public.save_platform_name(p_name text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if coalesce(length(btrim(p_name)) not between 1 and 60 or p_name ~ '[<>[:cntrl:]]', true) then raise exception 'bad_value' using errcode = '22023'; end if;
  insert into public.platform_settings (key, value) values ('name', to_jsonb(btrim(p_name))) on conflict (key) do update set value = excluded.value;
  perform private.audit(null, 'save', 'platform_name', null, jsonb_build_object('name', btrim(p_name)));
end $$;

create function public.claim_platform_domain(p_host text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if coalesce(p_host !~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]([a-z0-9-]{0,61}[a-z0-9])$' or length(p_host) > 253, true) then raise exception 'domain_invalid' using errcode = '22023'; end if;
  if exists (select 1 from public.tenant_domains d where d.hostname = p_host) then raise exception 'domain_taken' using errcode = '23505'; end if;
  if (select count(*) from public.platform_domains) >= 6 then raise exception 'domain_limit' using errcode = '23514'; end if;
  insert into public.platform_domains (hostname) values (p_host) on conflict do nothing;
  perform private.audit(null, 'claim', 'platform_domains', null, jsonb_build_object('host', p_host));
end $$;

create function public.set_platform_domain_status(p_host text, p_status public.domain_status, p_error text, p_records jsonb) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.platform_domains set status = p_status, error_code = p_error, records = coalesce(p_records, '[]'), checked_at = now() where hostname = p_host;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
end $$;

/* Null means the server's first address again. */
create function public.make_platform_main(p_host text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if p_host is not null and not exists (select 1 from public.platform_domains d where d.hostname = p_host and d.status = 'live' and d.error_code is null) then raise exception 'domain_not_live' using errcode = '23514'; end if;
  update public.platform_domains set is_main = false where is_main;
  update public.platform_domains set is_main = true where hostname = p_host;
  perform private.audit(null, 'primary', 'platform_domains', null, jsonb_build_object('host', p_host));
end $$;

create function public.remove_platform_domain(p_host text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  delete from public.platform_domains where hostname = p_host;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.audit(null, 'remove', 'platform_domains', null, jsonb_build_object('host', p_host));
end $$;

/* A broker cannot take the platform's address, or a name under it that would look official. */
create function private.not_the_platforms() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'custom' and exists (select 1 from public.platform_domains d where new.hostname = d.hostname or '.' || new.hostname like '%.' || regexp_replace(d.hostname, '^www\.', '')) then
    raise exception 'domain_taken' using errcode = '23505';
  end if;
  return new;
end $$;
create trigger not_the_platforms before insert on public.tenant_domains for each row execute function private.not_the_platforms();

revoke all on function public.platform_identity(), public.save_platform_name(text), public.claim_platform_domain(text), public.set_platform_domain_status(text, public.domain_status, text, jsonb), public.make_platform_main(text), public.remove_platform_domain(text), private.not_the_platforms() from public, anon, authenticated;
grant execute on function public.platform_identity() to anon, authenticated;
grant execute on function public.save_platform_name(text), public.claim_platform_domain(text), public.make_platform_main(text), public.remove_platform_domain(text) to authenticated;
grant execute on function public.platform_identity(), public.save_platform_name(text), public.claim_platform_domain(text), public.set_platform_domain_status(text, public.domain_status, text, jsonb), public.make_platform_main(text), public.remove_platform_domain(text) to service_role;
