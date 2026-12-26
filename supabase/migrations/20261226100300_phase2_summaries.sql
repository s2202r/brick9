-- Agents cannot read deals, so their commission row names the plot itself.
alter table public.commissions
  add column plot_id uuid,
  add foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict;
create function private.commission_plot() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select d.plot_id into new.plot_id from public.deals d where d.id = new.deal_id;
  return new;
end $$;
create trigger set_plot before insert on public.commissions for each row execute function private.commission_plot();
update public.commissions c set plot_id = d.plot_id from public.deals d where d.id = c.deal_id and c.plot_id is null;

create function public.team_summary(p_tenant uuid)
returns table (membership_id uuid, display_name text, status public.membership_status, open_leads bigint, late_follow_ups bigint, visits_30d bigint, deals bigint, owed_paise bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  return query select m.id, m.display_name, m.status,
    (select count(*) from public.leads l where l.owner_membership_id = m.id and l.stage not in ('won', 'lost')),
    (select count(*) from public.leads l where l.owner_membership_id = m.id and l.stage not in ('won', 'lost') and l.next_follow_up_at < now()),
    (select count(*) from public.visits v where v.agent_membership_id = m.id and v.status = 'completed' and v.completed_at > now() - interval '30 days'),
    (select count(*) from public.commissions c where c.membership_id = m.id and c.status <> 'cancelled'),
    -- Money is for owners only.
    case when private.has_role(p_tenant, 'owner') then (select coalesce(sum(c.payable_paise - c.paid_paise), 0)::bigint from public.commissions c where c.membership_id = m.id and c.status <> 'cancelled') end
  from public.memberships m where m.tenant_id = p_tenant and m.role = 'agent' order by m.status, m.display_name;
end $$;

create function public.money_summary(p_tenant uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  return jsonb_build_object(
    'receivable', (select coalesce(sum(t.buyer_due_paise + t.seller_due_paise - (select coalesce(sum(r.amount_paise), 0) from public.deal_receipts r where r.deal_id = d.id)), 0)
      from public.deals d join public.deal_terms t on t.deal_id = d.id where d.tenant_id = p_tenant and d.status = 'active'),
    'payable', (select coalesce(sum(c.payable_paise - c.paid_paise), 0) from public.commissions c where c.tenant_id = p_tenant and c.status = 'payable'),
    'rate_needed', (select count(*) from public.commissions c where c.tenant_id = p_tenant and c.status = 'rate_needed'));
end $$;

revoke execute on function public.team_summary(uuid), public.money_summary(uuid), private.commission_plot() from public, anon;
grant execute on function public.team_summary(uuid), public.money_summary(uuid) to authenticated, service_role;

-- The permission screen promises this: points go after 180 days, unless a dispute is open or a deal is not fully settled.
create function private.delete_old_locations() returns integer
language plpgsql security definer set search_path = '' as $$
declare v_count integer;
begin
  delete from public.visit_locations l using public.visits v
    where v.id = l.visit_id and l.recorded_at < now() - interval '180 days'
      and not exists (select 1 from public.disputes d where d.lead_id = v.lead_id and d.resolved_at is null)
      and not exists (select 1 from public.deals d join public.commissions c on c.deal_id = d.id where d.lead_id = v.lead_id and d.status = 'active' and c.status <> 'paid');
  get diagnostics v_count = row_count;
  return v_count;
end $$;
revoke execute on function private.delete_old_locations() from public, anon;
select cron.schedule('delete-old-locations', '20 20 * * *', 'select private.delete_old_locations()');
