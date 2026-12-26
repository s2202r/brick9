do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- platform
grant select on public.platform_admins to authenticated;
create policy self on public.platform_admins for select to authenticated using (user_id = (select auth.uid()));
grant select, insert, update on public.platform_settings to authenticated;
create policy admin on public.platform_settings to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
-- rate_limits: no policy, server only

-- ---------------------------------------------------------------- tenants
grant select on public.tenants to authenticated;
-- Never slug, status, billing_exempt, is_sample or last_plot_no.
grant update (name, logo_path, accent, scenery, contact_phone, whatsapp_phone, contact_email, languages) on public.tenants to authenticated;
create policy read on public.tenants for select to authenticated using (private.is_member(id) or (select private.is_platform_admin()));
create policy owner_update on public.tenants for update to authenticated using (private.has_role(id, 'owner')) with check (private.has_role(id, 'owner'));

grant select on public.tenant_domains to authenticated;
create policy read on public.tenant_domains for select to authenticated using (private.has_role(tenant_id, 'owner') or (select private.is_platform_admin()));

-- Agents see only themselves. Writes go through functions.
grant select on public.memberships to authenticated;
create policy read on public.memberships for select to authenticated using (user_id = (select auth.uid()) or private.has_role(tenant_id, 'owner', 'manager'));

grant select (id, tenant_id, phone, display_name, role, expires_at, accepted_at, revoked_at, created_at) on public.invites to authenticated;
create policy owner_read on public.invites for select to authenticated using (private.has_role(tenant_id, 'owner'));

grant select on public.tenant_settings to authenticated;
grant update (lead_claim_days, home_title_template, area_title_template, headline_template) on public.tenant_settings to authenticated;
create policy read on public.tenant_settings for select to authenticated using (private.is_member(tenant_id));
create policy owner_update on public.tenant_settings for update to authenticated using (private.has_role(tenant_id, 'owner')) with check (private.has_role(tenant_id, 'owner'));

grant select on public.tenant_rates to authenticated;
grant update (buyer_brokerage_bps, seller_brokerage_bps, agent_share_own_bps, agent_share_company_bps) on public.tenant_rates to authenticated;
create policy owner_read on public.tenant_rates for select to authenticated using (private.has_role(tenant_id, 'owner'));
create policy owner_update on public.tenant_rates for update to authenticated using (private.has_role(tenant_id, 'owner')) with check (private.has_role(tenant_id, 'owner'));

grant select, insert, update, delete on public.tenant_rera_registrations to authenticated;
create policy read on public.tenant_rera_registrations for select to authenticated using (private.is_member(tenant_id));
create policy owner_write on public.tenant_rera_registrations to authenticated using (private.has_role(tenant_id, 'owner')) with check (private.has_role(tenant_id, 'owner'));

-- ---------------------------------------------------------------- locations and lookups
grant insert, update, delete on public.locations to authenticated;
-- Every column except requested_by_tenant_id, which would tell one tenant about another.
grant select (id, level, parent_id, name_en, name_hi, slug, center_lat, center_lng, sort_order, is_active, approval, merged_into_id,
  currency, phone_prefix, phone_pattern, time_zone, created_at, updated_at) on public.locations to authenticated;
grant select, insert, update, delete on public.land_units, public.state_rules to authenticated;
create policy read on public.locations for select to authenticated using (
  approval = 'approved' or requested_by_tenant_id is null or private.is_member(requested_by_tenant_id) or (select private.is_platform_admin()));
create policy admin_write on public.locations to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
create policy read on public.land_units for select to authenticated using (true);
create policy admin_write on public.land_units to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
-- Unchecked rules and internal notes stay with the platform. Tenants read checked rules only.
create policy read on public.state_rules for select to authenticated using (last_checked is not null and is_active);
create policy admin_write on public.state_rules to authenticated using ((select private.is_platform_admin())) with check ((select private.is_platform_admin()));
grant select on public.location_redirects to authenticated;
create policy read on public.location_redirects for select to authenticated using (true);

grant select, insert, delete on public.tenant_locations to authenticated;
create policy read on public.tenant_locations for select to authenticated using (private.is_member(tenant_id));
create policy owner_insert on public.tenant_locations for insert to authenticated with check (private.has_role(tenant_id, 'owner'));
create policy owner_delete on public.tenant_locations for delete to authenticated using (private.has_role(tenant_id, 'owner'));

grant select on public.membership_locations to authenticated;
create policy read on public.membership_locations for select to authenticated using (
  private.has_role(tenant_id, 'owner', 'manager') or membership_id = private.my_membership(tenant_id));

-- ---------------------------------------------------------------- plots
grant select on public.plots to authenticated;
grant insert (tenant_id, location_id, size_entered, size_unit_id, rate_paise, road_width_m, front_m, depth_m, facing, land_use, inside_municipal, description) on public.plots to authenticated;
grant update (location_id, size_entered, size_unit_id, rate_paise, road_width_m, front_m, depth_m, facing, land_use, inside_municipal, description) on public.plots to authenticated;
create policy staff_read on public.plots for select to authenticated using (
  private.has_role(tenant_id, 'owner', 'manager') or (status in ('published', 'paused', 'sold') and private.has_role(tenant_id, 'agent')));
create policy staff_insert on public.plots for insert to authenticated with check (private.has_role(tenant_id, 'owner', 'manager'));
create policy staff_update on public.plots for update to authenticated using (private.has_role(tenant_id, 'owner', 'manager')) with check (private.has_role(tenant_id, 'owner', 'manager'));

grant select, insert, update on public.plot_locations to authenticated;
create policy staff_write on public.plot_locations to authenticated using (private.has_role(tenant_id, 'owner', 'manager')) with check (private.has_role(tenant_id, 'owner', 'manager'));
create policy agent_read on public.plot_locations for select to authenticated using (private.agent_may_locate_plot(tenant_id, plot_id));

grant select, insert, update on public.plot_private to authenticated;
create policy staff_write on public.plot_private to authenticated using (private.has_role(tenant_id, 'owner', 'manager')) with check (private.has_role(tenant_id, 'owner', 'manager'));

-- The remaining tables are readable by the right people. Phase 2 adds the functions that write them.
grant select on public.plot_checks, public.plot_media, public.leads, public.lead_contacts, public.lead_events, public.visit_slots,
  public.visits, public.visit_plots, public.visit_locations, public.audit_log to authenticated;
grant select (id, tenant_id, visit_id, shown_text, expires_at, opened_at, confirmed_at, created_at) on public.visit_confirmations to authenticated;

create policy staff_read on public.plot_checks for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));
-- Inherits the plot's own visibility.
create policy read on public.plot_media for select to authenticated using (exists (select 1 from public.plots p where p.id = plot_id and p.tenant_id = plot_media.tenant_id));
create policy read on public.visit_slots for select to authenticated using (private.is_member(tenant_id));

create policy read on public.leads for select to authenticated using (
  private.has_role(tenant_id, 'owner', 'manager') or owner_membership_id = private.my_membership(tenant_id));
create policy read on public.lead_contacts for select to authenticated using (
  private.has_role(tenant_id, 'owner', 'manager') or private.agent_owns_lead(tenant_id, lead_id, true));
create policy read on public.lead_events for select to authenticated using (
  private.has_role(tenant_id, 'owner', 'manager') or (kind <> 'duplicate_attempt' and private.agent_owns_lead(tenant_id, lead_id, false)));

create policy read on public.visits for select to authenticated using (
  private.has_role(tenant_id, 'owner', 'manager') or agent_membership_id = private.my_membership(tenant_id));
create policy read on public.visit_plots for select to authenticated using (
  private.has_role(tenant_id, 'owner', 'manager') or private.agent_has_visit(tenant_id, visit_id));
create policy read on public.visit_confirmations for select to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));
create policy read on public.visit_locations for select to authenticated using (
  private.has_role(tenant_id, 'owner', 'manager') or membership_id = private.my_membership(tenant_id));

create policy read on public.audit_log for select to authenticated using (
  (tenant_id is not null and private.has_role(tenant_id, 'owner')) or (tenant_id is null and (select private.is_platform_admin())));

-- ---------------------------------------------------------------- functions
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
-- Used inside policies, which run as the caller.
grant execute on function private.is_platform_admin(), private.has_role(uuid, public.membership_role[]), private.is_member(uuid),
  private.my_membership(uuid), private.agent_may_locate_plot(uuid, uuid), private.agent_owns_lead(uuid, uuid, boolean),
  private.agent_has_visit(uuid, uuid) to authenticated;

grant execute on function public.resolve_host(text), public.phone_formats() to anon, authenticated;
grant execute on function
  public.merge_location(uuid, uuid), public.approve_area(uuid), public.pending_areas(), public.request_area(uuid, uuid, text, text),
  public.import_locations(uuid, jsonb, boolean), public.units_for_location(uuid), public.set_default_city(uuid, uuid),
  public.reorder_locations(uuid, uuid[]), public.create_invite(uuid, text, text, public.membership_role, text),
  public.revoke_invite(uuid, uuid), public.accept_invite(uuid, text),
  public.update_member(uuid, uuid, public.membership_role, public.membership_status), public.set_member_cities(uuid, uuid, uuid[])
  to authenticated;
grant execute on all functions in schema public to service_role;
grant execute on all functions in schema private to service_role;
