-- The page to keep awake may be on another address than the one messages are sent from: `awake_url` says which. A dealer who is still setting up has visitors too.
create or replace function private.keep_awake() returns void language plpgsql security definer set search_path = '' as $$
declare v_url text; v_host text;
begin
  select substring(decrypted_secret from '^https://[^/]+') into v_url from vault.decrypted_secrets where name in ('awake_url', 'sender_url') order by name limit 1;
  if v_url is null then return; end if;
  perform net.http_get(url := v_url || '/', timeout_milliseconds := 20000);
  select d.hostname into v_host from public.tenant_domains d join public.tenants t on t.id = d.tenant_id
    where d.status = 'live' and d.is_primary and d.error_code is null and d.hostname !~ '(localhost|\.example)$' and t.status <> 'suspended' order by t.created_at limit 1;
  if v_host is not null then perform net.http_get(url := 'https://' || v_host || '/', timeout_milliseconds := 20000); end if;
end $$;
