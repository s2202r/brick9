-- The language a team member reads the app in. It follows the person to every phone; null means they never chose.
alter table public.memberships add column lang text check (lang ~ '^[a-z]{2}(-[A-Z][a-z]{3})?$');
create function public.set_my_language(p_tenant uuid, p_lang text) returns void language sql security definer set search_path = '' as $$
  update public.memberships set lang = p_lang where tenant_id = p_tenant and user_id = (select auth.uid()) and status = 'active' and lang is distinct from p_lang;
$$;
revoke all on function public.set_my_language(uuid, text) from public, anon, authenticated;
grant execute on function public.set_my_language(uuid, text) to authenticated;

-- The hosting company's key, with which tenants connect their own domains. Kept like the other keys.
alter table public.integrations drop constraint integrations_kind_check;
alter table public.integrations add constraint integrations_kind_check check (kind in ('sms', 'whatsapp', 'email', 'hosting'));
