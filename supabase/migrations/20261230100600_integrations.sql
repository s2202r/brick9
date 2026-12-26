-- The platform admin's own accounts with whoever carries codes and messages. The keys lie encrypted in the vault.
-- They can be replaced but never read back, not even by the admin: the screen shows the last four characters.
create table public.integrations (
  kind text primary key check (kind in ('sms', 'whatsapp', 'email')),
  provider text not null check (provider ~ '^[a-z0-9]{2,20}$'),
  config jsonb not null default '{}' check (jsonb_typeof(config) = 'object'),
  hints jsonb not null default '{}',
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.integrations enable row level security;
revoke all on public.integrations from anon, authenticated;
grant select on public.integrations to authenticated;
create policy admin_read on public.integrations for select to authenticated using ((select private.is_platform_admin()));

/* An empty secret keeps the one already saved, as long as the provider is the same. */
create function public.save_integration(p_kind text, p_provider text, p_config jsonb, p_secrets jsonb, p_needed text[]) returns void language plpgsql security definer set search_path = '' as $$
declare v_name text := 'integration_' || p_kind; v_id uuid; v_old jsonb; v_new jsonb;
begin
  if not private.is_platform_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  -- Two saves at the same moment take turns.
  perform pg_advisory_xact_lock(hashtextextended(v_name, 0));
  select d.id, d.decrypted_secret::jsonb into v_id, v_old from vault.decrypted_secrets d where d.name = v_name;
  if not exists (select 1 from public.integrations i where i.kind = p_kind and i.provider = p_provider) then v_old := '{}'; end if;
  select coalesce(v_old, '{}') || coalesce(jsonb_object_agg(e.key, btrim(e.value)), '{}') into v_new from jsonb_each_text(coalesce(p_secrets, '{}')) e where btrim(e.value) <> '';
  if exists (select 1 from unnest(p_needed) n where coalesce(v_new ->> n, '') = '') then raise exception 'key_needed' using errcode = '23514'; end if;
  if v_id is null then perform vault.create_secret(v_new::text, v_name); else perform vault.update_secret(v_id, v_new::text); end if;
  insert into public.integrations (kind, provider, config, hints) values (p_kind, p_provider, p_config,
      (select coalesce(jsonb_object_agg(e.key, case when length(e.value) >= 12 then right(e.value, 4) else '' end), '{}') from jsonb_each_text(v_new) e))
    on conflict (kind) do update set provider = excluded.provider, config = excluded.config, hints = excluded.hints, is_active = true, updated_at = now();
  insert into public.audit_log (actor_user_id, action, entity, detail) values ((select auth.uid()), 'save', 'integrations', jsonb_build_object('kind', p_kind, 'provider', p_provider));
end $$;

create function public.set_integration(p_kind text, p_active boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_platform_admin() then raise exception 'not_allowed' using errcode = '42501'; end if;
  update public.integrations set is_active = p_active, updated_at = now() where kind = p_kind;
  insert into public.audit_log (actor_user_id, action, entity, detail) values ((select auth.uid()), case when p_active then 'on' else 'off' end, 'integrations', jsonb_build_object('kind', p_kind));
end $$;

/* For the app's server only: it is the one that talks to the provider. */
create function public.integration_secret(p_kind text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('provider', i.provider, 'config', i.config, 'secrets', d.decrypted_secret::jsonb)
  from public.integrations i join vault.decrypted_secrets d on d.name = 'integration_' || i.kind where i.kind = p_kind and i.is_active;
$$;
/* Which ways of logging in work right now. Says nothing about the provider. */
create function public.active_integrations() returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(i.kind order by i.kind), '{}') from public.integrations i where i.is_active;
$$;
revoke all on function public.save_integration(text, text, jsonb, jsonb, text[]), public.set_integration(text, boolean), public.integration_secret(text), public.active_integrations() from public, anon, authenticated;
grant execute on function public.save_integration(text, text, jsonb, jsonb, text[]), public.set_integration(text, boolean) to authenticated;
grant execute on function public.integration_secret(text), public.active_integrations() to service_role;
