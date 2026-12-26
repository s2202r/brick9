-- Logging in with an email address and a code, beside the phone. A person is known by one of the two.
alter table public.memberships alter column phone drop not null, add column email text check (email = lower(email) and length(email) <= 254), add check (phone is not null or email is not null);
alter table public.invites alter column phone drop not null, add column email text check (email = lower(email) and length(email) <= 254), add check (num_nonnulls(phone, email) = 1);
grant select (email) on public.memberships to authenticated;
grant select (email) on public.invites to authenticated;

/* An address counts only once its code was typed in. */
create function private.login_of(p_user uuid, out phone text, out email text) language sql stable security definer set search_path = '' as $$
  select case when u.phone_confirmed_at is not null then '+' || nullif(u.phone, '') end, case when u.email_confirmed_at is not null then nullif(lower(u.email), '') end from auth.users u where u.id = p_user;
$$;
revoke all on function private.login_of(uuid) from public, anon, authenticated;

create function public.may_receive_email_code(p_email text, p_tenant uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select case when p_tenant is null then
    exists (select 1 from public.platform_admins a join auth.users u on u.id = a.user_id where lower(u.email) = p_email)
  else
    exists (select 1 from public.memberships m where m.tenant_id = p_tenant and m.email = p_email and m.status = 'active')
    or exists (select 1 from public.invites i where i.tenant_id = p_tenant and i.email = p_email and i.accepted_at is null and i.revoked_at is null and i.expires_at > now())
  end;
$$;
revoke all on function public.may_receive_email_code(text, uuid) from public, anon, authenticated;
grant execute on function public.may_receive_email_code(text, uuid) to service_role;

drop function public.create_invite(uuid, text, text, public.membership_role, text);
create function public.create_invite(p_tenant uuid, p_phone text, p_name text, p_role public.membership_role, p_token_hash text, p_email text default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_role(p_tenant, 'owner');
  if exists (select 1 from public.memberships m where m.tenant_id = p_tenant and (m.phone = p_phone or m.email = p_email) and m.status = 'active') then
    raise exception 'already_member' using errcode = '23505';
  end if;
  -- A new link replaces any earlier one for the same number or address.
  update public.invites set revoked_at = now() where tenant_id = p_tenant and (phone = p_phone or email = p_email) and accepted_at is null and revoked_at is null;
  insert into public.invites (tenant_id, phone, email, display_name, role, token_hash, created_by)
    values (p_tenant, p_phone, p_email, p_name, p_role, p_token_hash, (select auth.uid())) returning id into v_id;
  perform private.audit(p_tenant, 'create', 'invites', v_id, jsonb_build_object('role', p_role));
  return v_id;
end $$;
revoke all on function public.create_invite(uuid, text, text, public.membership_role, text, text) from public, anon;
grant execute on function public.create_invite(uuid, text, text, public.membership_role, text, text) to authenticated;

create or replace function public.accept_invite(p_tenant uuid, p_token text) returns uuid language plpgsql security definer set search_path = '' as $$
declare v public.invites; v_phone text; v_email text; v_member uuid;
begin
  select l.phone, l.email into v_phone, v_email from private.login_of((select auth.uid())) l;
  if v_phone is null and v_email is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  select * into v from public.invites i
    where i.tenant_id = p_tenant and i.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') for update;
  if v.id is null or v.revoked_at is not null then raise exception 'invite_invalid' using errcode = '22023'; end if;
  if not coalesce(v.phone = v_phone, false) and not coalesce(v.email = v_email, false) then raise exception 'invite_other_phone' using errcode = '42501'; end if;
  if v.accepted_at is not null then raise exception 'invite_used' using errcode = '22023'; end if;
  if v.expires_at <= now() then raise exception 'invite_expired' using errcode = '22023'; end if;
  insert into public.memberships (tenant_id, user_id, role, display_name, phone, email)
    values (p_tenant, (select auth.uid()), v.role, v.display_name, v_phone, v_email)
    on conflict (tenant_id, user_id) do update set role = excluded.role, status = 'active', display_name = excluded.display_name
      where public.memberships.status = 'disabled'
    returning id into v_member;
  if v_member is null then raise exception 'already_member' using errcode = '23505'; end if;
  update public.invites set accepted_at = now() where id = v.id;
  perform private.audit(p_tenant, 'accept', 'invites', v.id);
  return v_member;
end $$;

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
    insert into public.tenant_domains (tenant_id, hostname, kind, status, is_primary) values (v_id, p_slug || '.' || p_base_host, 'preview', 'live', true);
  exception when unique_violation then raise exception 'slug_taken' using errcode = '23505'; end;
  insert into public.memberships (tenant_id, user_id, role, display_name, phone, email) values (v_id, p_user, 'owner', btrim(p_person), v_phone, v_email);
  if v_free > 0 and not exists (select 1 from public.credit_ledger l join public.tenants t on t.id = l.tenant_id where l.kind = 'starter' and t.created_by = p_user) then
    insert into public.credit_ledger (tenant_id, kind, delta, actor_user_id) values (v_id, 'starter', v_free, p_user);
  end if;
  insert into public.audit_log (tenant_id, actor_user_id, action, entity, entity_id, detail) values (v_id, p_user, 'signup', 'tenants', v_id, jsonb_build_object('terms', p_terms));
  return v_id;
end $$;

/* Nobody here has a password. Without this, a stranger could open an account with someone else's address and a password of their own,
   wait for the real person to confirm it with a code, and then walk in. Supabase Auth asks this function before it gives out any session. */
create function public.refuse_password_login(event jsonb) returns jsonb language sql stable set search_path = '' as $$
  select case when event ->> 'authentication_method' = 'password'
    then jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Passwords are not used here')) else event end;
$$;
revoke all on function public.refuse_password_login(jsonb) from public, anon, authenticated;
grant execute on function public.refuse_password_login(jsonb) to supabase_auth_admin;
