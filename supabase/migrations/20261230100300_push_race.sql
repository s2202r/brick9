-- A booking must never fail because a staff phone is logging out.
create or replace function private.push_member(p_tenant uuid, p_member uuid, p_kind text, p_key text, p_after timestamptz, p_expires timestamptz, p_lead uuid default null, p_visit uuid default null, p_moves integer default null, p_about timestamptz default null, p_alert uuid default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.message_outbox (tenant_id, channel, kind, dedupe_key, lead_id, visit_id, visit_moves, about_at, alert_id, subscription_id, send_after, expires_at)
    select p_tenant, 'push', p_kind, p_kind || ':' || p_key || ':' || s.id, p_lead, p_visit, p_moves, p_about, p_alert, s.id, p_after, p_expires
    from public.push_subscriptions s where s.membership_id = p_member and s.tenant_id = p_tenant
    -- A phone that logs out at this very moment is left out. Without this the booking behind the alert would fail.
    for key share of s skip locked
    on conflict (tenant_id, channel, dedupe_key) do nothing;
$$;
