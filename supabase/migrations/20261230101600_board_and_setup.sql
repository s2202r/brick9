-- Moving a card on the board changes the stage only, so a note or follow-up saved by somebody else meanwhile is kept.
create function public.move_lead(p_tenant uuid, p_lead uuid, p_stage public.lead_stage) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.leads := private.lead_for(p_tenant, p_lead);
begin
  perform public.update_lead(p_tenant, p_lead, p_stage, v.next_follow_up_at, v.note);
end $$;
revoke all on function public.move_lead(uuid, uuid, public.lead_stage) from public, anon;
grant execute on function public.move_lead(uuid, uuid, public.lead_stage) to authenticated, service_role;

-- Without visit times nobody can book, so they belong to the steps of a new business.
create or replace function public.setup_progress(p_tenant uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  return (select jsonb_build_object('areas', exists (select 1 from public.tenant_locations tl join public.locations l on l.id = tl.location_id where tl.tenant_id = p_tenant and l.level = 'area'),
      'brand', t.logo_path is not null, 'details', s.legal_name <> '' and s.address <> '',
      'slots', exists (select 1 from public.visit_slots v where v.tenant_id = p_tenant and v.is_active),
      'plot', exists (select 1 from public.plots p where p.tenant_id = p_tenant), 'published', exists (select 1 from public.plots p where p.tenant_id = p_tenant and p.published_at is not null),
      'domain', exists (select 1 from public.tenant_domains d where d.tenant_id = p_tenant and d.kind = 'custom' and d.status = 'live'))
    from public.tenants t join public.tenant_settings s on s.tenant_id = t.id where t.id = p_tenant);
end $$;
