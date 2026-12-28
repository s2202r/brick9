-- A server that nobody asked for a while needs seconds to answer its first visitor. Every four minutes the database opens the platform's first page and one dealer's,
-- so visitors do not wait. It reads public pages only, and does nothing where the sender's address is not set (docs/SETUP.md), as on a developer's machine.
create function private.keep_awake() returns void language plpgsql security definer set search_path = '' as $$
declare v_url text; v_host text;
begin
  select substring(decrypted_secret from '^https://[^/]+') into v_url from vault.decrypted_secrets where name = 'sender_url';
  if v_url is null then return; end if;
  perform net.http_get(url := v_url || '/', timeout_milliseconds := 20000);
  select d.hostname into v_host from public.tenant_domains d join public.tenants t on t.id = d.tenant_id
    where d.status = 'live' and d.is_primary and d.error_code is null and d.hostname !~ '(localhost|\.example)$' and t.status = 'active' order by t.created_at limit 1;
  if v_host is not null then perform net.http_get(url := 'https://' || v_host || '/', timeout_milliseconds := 20000); end if;
end $$;
revoke execute on function private.keep_awake() from public, anon, authenticated;
select cron.schedule('keep-awake', '*/4 * * * *', 'select private.keep_awake()');
