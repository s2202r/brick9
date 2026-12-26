-- Visits can be booked on a broker's free address too, not only on an own domain (asked by the user, GAPS H36).
-- The hostname must still be a live address of this very tenant, and a suspended business takes no bookings.
create or replace function private.require_open_site(p_tenant uuid, p_host text) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.tenant_domains d join public.tenants t on t.id = d.tenant_id
      where d.hostname = p_host and d.tenant_id = p_tenant and d.status = 'live' and t.status <> 'suspended') then
    raise exception 'booking_closed' using errcode = '23514';
  end if;
end $$;
