-- On a server of our own, the web server asks before it gets a certificate for a name. "open": a name that works or is about to. "waiting": claimed, but its DNS has not been seen yet. Null: nobody's.
create function public.certificate_host(p_host text) returns text language sql stable security definer set search_path = '' as $$
  select case when x.ready then 'open' else 'waiting' end from (
    select d.kind = 'preview' or d.status in ('verified', 'live') as ready from public.tenant_domains d where d.hostname = p_host
    union all select d.status in ('verified', 'live') from public.platform_domains d where d.hostname = p_host) x order by x.ready desc limit 1;
$$;
revoke all on function public.certificate_host(text) from public, anon, authenticated;
grant execute on function public.certificate_host(text) to service_role;
