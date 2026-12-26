-- The platform's address may say where the tenant's name goes: "brick9-*.example". Without a star the name comes first, with a dot, as before.
create or replace function public.create_tenant(p_user uuid, p_person text, p_name text, p_slug text, p_accent text, p_contact text, p_lang text, p_base_host text, p_terms text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_phone text; v_email text; v_id uuid; v_free integer := (private.setting('free_credits'))::integer;
begin
  perform 1 from auth.users u where u.id = p_user for update;
  select l.phone, l.email into v_phone, v_email from private.login_of(p_user) l;
  if v_phone is null and v_email is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if (select count(*) from public.tenants t where t.created_by = p_user) >= 3 then raise exception 'too_many_tenants' using errcode = '23514'; end if;
  if p_slug !~ '^[a-z0-9]([a-z0-9-]{1,40}[a-z0-9])$' or p_slug ~ '--' or p_slug = any (array['www', 'app', 'admin', 'api', 'mail', 'email', 'smtp', 'ftp', 'help', 'support', 'status', 'billing', 'pay', 'blog', 'docs', 'login', 'signup', 'test', 'demo', 'staging', 'cdn', 'static', 'assets', 'ns1', 'ns2']) then
    raise exception 'slug_not_possible' using errcode = '22023';
  end if;
  begin
    insert into public.tenants (slug, name, accent, contact_phone, languages, created_by) values (p_slug, btrim(p_name), p_accent, p_contact, array[p_lang], p_user) returning id into v_id;
    insert into public.tenant_domains (tenant_id, hostname, kind, status, is_primary) values (v_id, case when p_base_host like '%*%' then replace(p_base_host, '*', p_slug) else p_slug || '.' || p_base_host end, 'preview', 'live', true);
  exception when unique_violation then raise exception 'slug_taken' using errcode = '23505'; end;
  insert into public.memberships (tenant_id, user_id, role, display_name, phone, email) values (v_id, p_user, 'owner', btrim(p_person), v_phone, v_email);
  if v_free > 0 and not exists (select 1 from public.credit_ledger l join public.tenants t on t.id = l.tenant_id where l.kind = 'starter' and t.created_by = p_user) then
    insert into public.credit_ledger (tenant_id, kind, delta, actor_user_id) values (v_id, 'starter', v_free, p_user);
  end if;
  insert into public.audit_log (tenant_id, actor_user_id, action, entity, entity_id, detail) values (v_id, p_user, 'signup', 'tenants', v_id, jsonb_build_object('terms', p_terms));
  return v_id;
end $$;
