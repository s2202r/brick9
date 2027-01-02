-- Somebody who logs in with a phone number adds an email address, or changes it. The address counts once the code sent there was typed in.
create table public.login_email_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null check (email = lower(email) and length(email) <= 254),
  code_hash text not null,
  tries integer not null default 0,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
-- No policy and no grant: only the functions below touch it.
alter table public.login_email_codes enable row level security;
revoke all on public.login_email_codes from public, anon, authenticated;

create function public.start_own_email(p_user uuid, p_email text, p_hash text) returns void language sql security definer set search_path = '' as $$
  insert into public.login_email_codes (user_id, email, code_hash, expires_at) values (p_user, p_email, p_hash, now() + interval '10 minutes')
    on conflict (user_id) do update set email = excluded.email, code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0, created_at = now();
$$;

/* The address, once the code is right; null when it is wrong, old, or was tried five times. Whether somebody else has the address is said only now, to a person who reads its mail. */
create function public.check_own_email(p_user uuid, p_hash text) returns text language plpgsql security definer set search_path = '' as $$
declare v public.login_email_codes;
begin
  update public.login_email_codes c set tries = c.tries + 1 where c.user_id = p_user returning * into v;
  if v.user_id is null or v.tries > 5 or v.expires_at <= now() or v.code_hash <> p_hash then return null; end if;
  -- An account that was opened with this address and never used for anything makes room. One that holds something stays: the references refuse.
  begin
    delete from auth.users u where lower(u.email) = v.email and u.id <> p_user and coalesce(u.phone, '') = '';
  exception when foreign_key_violation or restrict_violation then raise exception 'email_taken' using errcode = '23505'; end;
  if exists (select 1 from auth.users u where lower(u.email) = v.email and u.id <> p_user) then raise exception 'email_taken' using errcode = '23505'; end if;
  return v.email;
end $$;

/* Takes the confirmed address over into every team this person is in, where the login looks it up. */
create function public.finish_own_email(p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select l.email into v_email from private.login_of(p_user) l;
  if v_email is null or not exists (select 1 from public.login_email_codes c where c.user_id = p_user and c.email = v_email) then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.memberships m set email = v_email where m.user_id = p_user;
  insert into public.audit_log (tenant_id, actor_user_id, action, entity, entity_id) select m.tenant_id, p_user, 'login_email', 'memberships', m.id from public.memberships m where m.user_id = p_user;
  delete from public.login_email_codes c where c.user_id = p_user;
end $$;
revoke all on function public.start_own_email(uuid, text, text), public.check_own_email(uuid, text), public.finish_own_email(uuid) from public, anon, authenticated;
grant execute on function public.start_own_email(uuid, text, text), public.check_own_email(uuid, text), public.finish_own_email(uuid) to service_role;
