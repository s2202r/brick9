-- Property to rent. The price of such a listing is one month's rent, and the dealer fee is a part of one month's rent.
-- Papers: only the ownership paper matters to somebody who rents. RERA, municipal limits and purchase rules are about buying.

alter table public.plots add column for_rent boolean not null default false,
  add column deposit_paise bigint check (deposit_paise between 0 and 100000000000000),
  add column maintenance_paise bigint check (maintenance_paise between 0 and 100000000000000),
  add column min_months smallint check (min_months between 1 and 120),
  add check (for_rent or num_nonnulls(deposit_paise, maintenance_paise, min_months) = 0),
  add check (not (for_rent and property_type = 'project'));
grant select (for_rent, deposit_paise, maintenance_paise, min_months), insert (for_rent, deposit_paise, maintenance_paise, min_months), update (for_rent, deposit_paise, maintenance_paise, min_months) on public.plots to authenticated;

alter table public.tenant_rates add column rent_buyer_bps integer not null default 5000 check (rent_buyer_bps between 0 and 30000),
  add column rent_seller_bps integer not null default 5000 check (rent_seller_bps between 0 and 30000);
comment on column public.tenant_rates.rent_buyer_bps is 'Dealer fee from who rents, as a part of one month''s rent. 10000 is one month.';
grant select (rent_buyer_bps, rent_seller_bps), update (rent_buyer_bps, rent_seller_bps) on public.tenant_rates to authenticated;
alter table public.deal_terms drop constraint deal_terms_buyer_brokerage_bps_check, drop constraint deal_terms_seller_brokerage_bps_check,
  add constraint deal_terms_buyer_brokerage_bps_check check (buyer_brokerage_bps between 0 and 30000), add constraint deal_terms_seller_brokerage_bps_check check (seller_brokerage_bps between 0 and 30000);

-- A tenancy ends one day, and the same property is offered again. The old deal stays as it was.
alter table public.deals add column for_rent boolean not null default false, add column ended_at timestamptz, add check (ended_at is null or for_rent);
grant select (for_rent, ended_at) on public.deals to authenticated;
drop index public.deals_one_active_per_plot;
create unique index deals_one_active_per_plot on public.deals (plot_id) where status = 'active' and ended_at is null;

alter table public.enquiries add column for_rent boolean not null default false;

create or replace function private.prepare_plot() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_factor numeric; v_level public.location_level; v_parent public.plots; v_moving boolean := current_setting('app.merging', true) = 'on';
begin
  if tg_op = 'INSERT' then
    update public.tenants set last_plot_no = last_plot_no + 1 where id = new.tenant_id returning 'p-' || last_plot_no into new.code;
    new.created_by := (select auth.uid());
  else
    new.code := old.code;
    -- Empty only when that person's login was deleted.
    if new.created_by is not null then new.created_by := old.created_by; end if;
  end if;
  if not coalesce(v_moving, false) and (tg_op = 'INSERT' or new.location_id <> old.location_id) then
    select l.level into v_level from public.locations l where l.id = new.location_id;
    if v_level is distinct from 'area' then raise exception 'area_required' using errcode = '23514'; end if;
    if not private.location_usable(new.location_id, new.tenant_id)
       or not exists (select 1 from public.tenant_locations tl where tl.tenant_id = new.tenant_id and tl.location_id = new.location_id) then
      raise exception 'location_not_available' using errcode = '23514';
    end if;
  end if;

  -- Facts that do not belong to this kind of property are dropped, whatever the form sent.
  if new.property_type = 'project' then
    new.project_id := null; new.bedrooms := null; new.bathrooms := null; new.floor_no := null; new.furnishing := null; new.built_sqm := null;
  else
    new.name := null; new.developer := null; new.stage := null; new.unit_types := '{}'; new.price_to_paise := null; new.unit_count := null; new.launch_on := null;
  end if;
  -- A project is a place with many units; each unit is offered to rent on its own.
  if new.property_type = 'project' then new.for_rent := false; end if;
  if not new.for_rent then new.deposit_paise := null; new.maintenance_paise := null; new.min_months := null; end if;
  if new.property_type = 'plot' then
    new.bedrooms := null; new.bathrooms := null; new.floor_no := null; new.floors := null; new.parking := null; new.furnishing := null; new.built_sqm := null;
    if not new.for_rent then new.asking_paise := null; new.possession_on := null; end if;
  elsif new.property_type in ('shop', 'office', 'warehouse') then
    new.bedrooms := null;
  end if;
  if tg_op = 'UPDATE' and old.property_type = 'project' and new.property_type <> 'project' and exists (select 1 from public.plots u where u.project_id = old.id) then
    raise exception 'project_has_units' using errcode = '23514';
  end if;
  if new.project_id is not null and (tg_op = 'INSERT' or new.project_id is distinct from old.project_id) then
    select * into v_parent from public.plots p where p.id = new.project_id and p.tenant_id = new.tenant_id;
    if v_parent.id is null or v_parent.property_type <> 'project' or v_parent.status in ('archived', 'sold') then raise exception 'project_not_available' using errcode = '23514'; end if;
    -- What is true of the whole project is true of its unit. It stays editable.
    if coalesce(btrim(new.rera_project_number), '') = '' and coalesce(btrim(new.rera_not_needed_reason), '') = '' then
      new.rera_project_number := v_parent.rera_project_number; new.rera_not_needed_reason := v_parent.rera_not_needed_reason;
    end if;
    new.land_use := coalesce(new.land_use, v_parent.land_use);
    new.inside_municipal := coalesce(new.inside_municipal, v_parent.inside_municipal);
  end if;

  if tg_op = 'INSERT' or (new.size_entered, new.size_unit_id, new.rate_paise, new.asking_paise, new.property_type, new.for_rent) is distinct from (old.size_entered, old.size_unit_id, old.rate_paise, old.asking_paise, old.property_type, old.for_rent) then
    if tg_op = 'INSERT' or new.size_unit_id <> old.size_unit_id then
      select u.sqm_factor into v_factor from public.units_for_location(new.location_id) u where u.id = new.size_unit_id;
      if v_factor is null then raise exception 'unit_not_available' using errcode = '23514'; end if;
    else
      select u.sqm_factor into v_factor from public.land_units u where u.id = new.size_unit_id;
    end if;
    new.size_sqm := round(new.size_entered * v_factor, 4);
    if new.property_type = 'plot' and not new.for_rent then
      if new.rate_paise is null then raise exception 'price_needed' using errcode = '23514'; end if;
      new.price_paise := round(new.size_entered * new.rate_paise);
    else
      if new.asking_paise is null and new.property_type <> 'project' then raise exception 'price_needed' using errcode = '23514'; end if;
      new.price_paise := new.asking_paise;
      -- A starting price is for one unit and the size is the whole land, so a project has no rate.
      new.rate_paise := case when new.property_type <> 'project' then greatest(1, round(new.asking_paise / new.size_entered)) end;
    end if;
  else
    new.size_sqm := old.size_sqm;
    new.price_paise := old.price_paise;
    new.rate_paise := old.rate_paise;
  end if;
  return new;
end $$;

drop function private.paper_kinds(public.property_type);
create function private.paper_kinds(p_type public.property_type, p_rent boolean) returns text[] language sql immutable set search_path = '' as $$
  select case when p_rent then array['title'] when p_type in ('plot', 'project') then array['layout_approval', 'title'] else array['building_approval', 'title'] end;
$$;

create or replace function private.checked_on(p plots) returns date language sql stable security definer set search_path = '' as $$
  -- The older of the dates, so the page never claims a fresher check than was made. Papers nobody looked at have no date.
  select min(k.checked_on) from public.plot_checks k where k.plot_id = p.id and k.document_path is not null and not k.not_needed and k.kind = any (private.paper_kinds(p.property_type, p.for_rent));
$$;

create or replace function public.skip_plot_paper(p_tenant uuid, p_plot uuid, p_kind text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  if not exists (select 1 from public.plots p where p.id = p_plot and p.tenant_id = p_tenant and p_kind = any (private.paper_kinds(p.property_type, p.for_rent))) then raise exception 'not_allowed' using errcode = '42501'; end if;
  -- A paper that was already checked stays checked.
  insert into public.plot_checks (tenant_id, plot_id, kind, checked_by, checked_on, not_needed) values (p_tenant, p_plot, p_kind, (select auth.uid()), (private.local_now(p_tenant))::date, true)
    on conflict (plot_id, kind) do update set not_needed = true, checked_by = excluded.checked_by, checked_on = excluded.checked_on where public.plot_checks.document_path is null;
  perform private.audit(p_tenant, 'skip_check', 'plots', p_plot, jsonb_build_object('kind', p_kind));
end $$;

create or replace function private.plot_gaps(p_plot uuid) returns text[] language sql stable security definer set search_path = '' as $$
  select array(select k from unnest(private.paper_kinds(v.property_type, v.for_rent)) with ordinality x(k, n)
      where not exists (select 1 from public.plot_checks c where c.plot_id = v.id and c.kind = x.k and (c.document_path is not null or c.not_needed)) order by n)
    || array_remove(array[
      case when v.land_use is null then 'land_use' end,
      case when v.inside_municipal is null and not v.for_rent then 'municipal' end,
      case when not v.for_rent and coalesce(btrim(v.rera_project_number), '') = '' and coalesce(btrim(v.rera_not_needed_reason), '') = '' then 'rera' end], null)
    from public.plots v where v.id = p_plot;
$$;

create or replace function public.public_plot(p_tenant uuid, p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select private.public_plot(p) || jsonb_build_object(
    'description', p.description, 'landUse', p.land_use, 'insideMunicipal', coalesce(p.inside_municipal, false), 'reraProject', p.rera_project_number,
    'photos', private.photo_ids(p.id), 'videos', private.plot_video_list(p.id),
    'checkedOn', private.checked_on(p),
    'papers', (select coalesce(jsonb_agg(k.kind order by k.kind), '[]') from public.plot_checks k where k.plot_id = p.id and k.document_path is not null and not k.not_needed and k.kind = any (private.paper_kinds(p.property_type, p.for_rent))),
    'state', (select jsonb_build_object('id', s.id, 'name_en', s.name_en, 'name_hi', s.name_hi) from private.location_path(p.location_id) x join public.locations s on s.id = x.id where x.level = 'state'),
    'reraNumber', (select r.number from public.tenant_rera_registrations r join private.location_path(p.location_id) x on x.id = r.state_id
      where r.tenant_id = p_tenant and x.level = 'state' and (r.valid_until is null or r.valid_until >= (private.local_now(p_tenant))::date)),
    'today', (private.local_now(p_tenant))::date,
    -- Only this plot's own state and district, and only rules somebody has checked.
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'locationId', r.location_id, 'ruleType', r.rule_type, 'buyerScope', r.buyer_scope, 'landUses', r.land_uses, 'municipal', r.municipal,
        'maxSqm', r.max_sqm, 'wording', r.wording, 'wordingEn', r.wording_en, 'wordingHi', r.wording_hi, 'sourceUrl', r.source_url, 'effectiveFrom', r.effective_from, 'effectiveTo', r.effective_to,
        'lastChecked', r.last_checked, 'isActive', r.is_active) order by r.rule_type, r.created_at), '[]')
      from public.state_rules r join private.location_path(p.location_id) x on x.id = r.location_id where r.is_active and r.last_checked is not null and not p.for_rent))
  from public.plots p where p.tenant_id = p_tenant and p.code = lower(p_code) and p.status = 'published';
$$;

create or replace function private.public_plot(p plots) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', p.id, 'code', p.code, 'size', p.size_entered, 'unit', jsonb_build_object('name_en', u.name_en, 'name_hi', u.name_hi), 'sqm', p.size_sqm,
    'pricePaise', p.price_paise, 'ratePaise', p.rate_paise, 'roadM', p.road_width_m, 'frontM', p.front_m, 'depthM', p.depth_m, 'facing', p.facing,
    'forRent', p.for_rent, 'depositPaise', p.deposit_paise, 'maintenancePaise', p.maintenance_paise, 'minMonths', p.min_months,
    'type', p.property_type, 'bedrooms', p.bedrooms, 'bathrooms', p.bathrooms, 'floorNo', p.floor_no, 'floors', p.floors, 'parking', p.parking, 'furnishing', p.furnishing, 'builtSqm', p.built_sqm,
    'name', p.name, 'developer', p.developer, 'stage', p.stage, 'unitTypes', p.unit_types, 'priceToPaise', p.price_to_paise, 'unitCount', p.unit_count, 'launchOn', p.launch_on, 'possessionOn', p.possession_on,
    -- Only while the project itself is live. A draft project's name stays inside.
    'project', (select jsonb_build_object('id', j.id, 'code', j.code, 'name', j.name) from public.plots j where j.id = p.project_id and j.tenant_id = p.tenant_id and j.status = 'published'),
    'lat', round(p.approx_lat::numeric, 3), 'lng', round(p.approx_lng::numeric, 3), 'publishedAt', p.published_at,
    'photo', private.photo_ids(p.id) -> 0,
    'area', jsonb_build_object('id', a.id, 'name_en', a.name_en, 'name_hi', a.name_hi, 'slug', a.slug),
    'city', jsonb_build_object('id', c.id, 'name_en', c.name_en, 'name_hi', c.name_hi, 'slug', c.slug))
  from public.land_units u, public.locations a join public.locations c on c.id = a.parent_id
  where u.id = p.size_unit_id and a.id = p.location_id;
$$;

create or replace function private.guard_published_plot() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- The papers were checked for this land and this kind of property. Anything else needs a fresh check.
  if old.status in ('published', 'paused') and coalesce(current_setting('app.merging', true), '') <> 'on'
     and (new.location_id, new.size_entered, new.size_unit_id, new.property_type, new.for_rent) is distinct from (old.location_id, old.size_entered, old.size_unit_id, old.property_type, old.for_rent) then
    raise exception 'plot_is_published' using errcode = '23514';
  end if;
  -- An agent may still be changing a draft whose papers the owner has already seen.
  if old.status = 'draft' and (new.location_id, new.size_entered, new.size_unit_id, new.property_type) is distinct from (old.location_id, old.size_entered, old.size_unit_id, old.property_type) then
    delete from public.plot_checks where plot_id = old.id and tenant_id = old.tenant_id;
  end if;
  if old.status = 'sold' and new.status = 'sold' and new is distinct from old and coalesce(current_setting('app.merging', true), '') <> 'on' then
    raise exception 'plot_is_sold' using errcode = '23514';
  end if;
  return new;
end $$;

create or replace function private.buyer_snapshot(p_tenant uuid, p_visit uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'agent', (select m.display_name from public.memberships m where m.id = v.agent_membership_id),
    'buyerBps', (select r.buyer_brokerage_bps from public.tenant_rates r where r.tenant_id = p_tenant),
    'rentBps', (select r.rent_buyer_bps from public.tenant_rates r where r.tenant_id = p_tenant),
    'plots', (select jsonb_agg(jsonb_build_object('id', p.id, 'code', p.code, 'type', p.property_type, 'forRent', p.for_rent, 'name', p.name, 'bedrooms', p.bedrooms, 'size', p.size_entered, 'unit', u.name_en, 'pricePaise', p.price_paise, 'area', a.name_en, 'city', c.name_en) order by vp.position)
      from public.visit_plots vp join public.plots p on p.id = vp.plot_id join public.land_units u on u.id = p.size_unit_id
      join public.locations a on a.id = p.location_id join public.locations c on c.id = a.parent_id where vp.visit_id = p_visit))
  from public.visits v where v.id = p_visit and v.tenant_id = p_tenant;
$$;

create or replace function public.issue_visit_link(p_tenant uuid, p_visit uuid, p_token_hash text, p_device text) returns void language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.visit_for(p_tenant, p_visit); v_slot public.visit_slots; v_snapshot jsonb; v_zone_shift interval;
begin
  if v.status not in ('requested', 'awaiting_buyer') then raise exception 'visit_wrong_step' using errcode = '23514'; end if;
  if exists (select 1 from public.visit_plots vp where vp.visit_id = p_visit and vp.seen_before) then
    if not private.has_role(p_tenant, 'owner', 'manager') then raise exception 'owner_must_decide' using errcode = '42501'; end if;
    update public.visit_plots set seen_before = false where visit_id = p_visit;
  end if;
  select * into v_slot from public.visit_slots where id = v.slot_id;
  v_zone_shift := private.local_now(p_tenant) - (now() at time zone 'UTC');
  if v.visit_date + v_slot.ends_at <= private.local_now(p_tenant) then raise exception 'visit_date_wrong' using errcode = '23514'; end if;
  v_snapshot := private.buyer_snapshot(p_tenant, p_visit);
  update public.visit_confirmations set revoked_at = now() where visit_id = p_visit and revoked_at is null;
  insert into public.visit_confirmations (tenant_id, visit_id, token_hash, snapshot, issuer_device, expires_at)
    values (p_tenant, p_visit, p_token_hash, v_snapshot, p_device, ((v.visit_date + v_slot.ends_at) - v_zone_shift) at time zone 'UTC');
  if v.status = 'requested' then perform private.move_visit(v, 'awaiting_buyer'); end if;
  perform private.audit(p_tenant, 'issue_link', 'visits', p_visit);
end $$;

create or replace function public.public_slots(p_tenant uuid, p_days integer DEFAULT 14) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'buyerBps', (select r.buyer_brokerage_bps from public.tenant_rates r where r.tenant_id = p_tenant),
    'rentBps', (select r.rent_buyer_bps from public.tenant_rates r where r.tenant_id = p_tenant),
    'slots', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'date', d::date, 'from', to_char(s.starts_at, 'HH24:MI'), 'to', to_char(s.ends_at, 'HH24:MI'),
        'full', (select count(*) from public.visits v where v.slot_id = s.id and v.visit_date = d::date and v.status not in ('cancelled', 'no_show')) >= s.capacity) order by d, s.starts_at, s.id), '[]')
      from private.local_now(p_tenant) n, generate_series(n::date, n::date + least(greatest(p_days, 1), 60) - 1, interval '1 day') d, public.visit_slots s
      where s.tenant_id = p_tenant and s.is_active and d::date + s.starts_at > n));
$$;

create or replace function public.create_deal(p_tenant uuid, p_lead uuid, p_plot uuid, p_price_paise bigint, p_agent uuid DEFAULT NULL::uuid, p_reason text DEFAULT ''::text) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  l public.leads; pl public.plots; r public.tenant_rates; v_id uuid; v_agent uuid; v_kind text; v_share integer; v_signed boolean; v_buyer bigint; v_seller bigint;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  l := private.lead_for(p_tenant, p_lead);
  select * into pl from public.plots where id = p_plot and tenant_id = p_tenant for update;
  if pl.id is null or pl.status not in ('published', 'paused') then raise exception 'plot_not_available' using errcode = '23514'; end if;
  if p_price_paise is null or p_price_paise <= 0 then raise exception 'bad_value' using errcode = '22023'; end if;
  select * into r from public.tenant_rates where tenant_id = p_tenant;
  -- For a rented property the price is one month's rent, and so is what the fee is a part of.
  if pl.for_rent then r.buyer_brokerage_bps := r.rent_buyer_bps; r.seller_brokerage_bps := r.rent_seller_bps; end if;

  -- Commission follows the lead's owner when that person is an agent. An owner-handled lead pays none.
  select m.id into v_agent from public.memberships m where m.id = l.owner_membership_id and m.role = 'agent';
  if p_agent is not null and p_agent is distinct from v_agent then
    perform private.require_role(p_tenant, 'owner');
    if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
    select m.id into v_agent from public.memberships m where m.id = p_agent and m.tenant_id = p_tenant and m.role = 'agent';
    if v_agent is null then raise exception 'member_not_active' using errcode = '22023'; end if;
  end if;
  v_kind := case when v_agent is null then 'none' when l.brought_by_membership_id = v_agent then 'own' else 'company' end;
  v_share := case v_kind when 'own' then r.agent_share_own_bps when 'company' then r.agent_share_company_bps end;

  select coalesce(pp.seller_agreement_signed, false) into v_signed from public.plot_private pp where pp.plot_id = p_plot;
  v_buyer := private.brokerage_paise(p_price_paise, r.buyer_brokerage_bps);
  v_seller := case when coalesce(v_signed, false) then private.brokerage_paise(p_price_paise, r.seller_brokerage_bps) else 0 end;

  insert into public.deals (tenant_id, plot_id, lead_id, price_paise, for_rent, created_by_membership_id) values (p_tenant, p_plot, p_lead, p_price_paise, pl.for_rent, private.my_membership(p_tenant)) returning id into v_id;
  insert into public.deal_terms (deal_id, tenant_id, buyer_brokerage_bps, seller_brokerage_bps, buyer_due_paise, seller_due_paise, agent_share_kind, agent_share_bps, agent_change_reason)
    values (v_id, p_tenant, r.buyer_brokerage_bps, case when coalesce(v_signed, false) then r.seller_brokerage_bps else 0 end, v_buyer, v_seller, v_kind, v_share, nullif(btrim(p_reason), ''));
  if v_agent is not null then
    insert into public.commissions (tenant_id, deal_id, membership_id) values (p_tenant, v_id, v_agent);
    perform private.refresh_commission(v_id);
  end if;
  update public.plots set status = 'sold' where id = p_plot;
  update public.leads set stage = 'won', last_activity_at = now() where id = p_lead;
  perform private.lead_event(p_tenant, p_lead, 'deal_created', jsonb_build_object('deal', v_id));
  perform private.audit(p_tenant, 'create', 'deals', v_id);
  return v_id;
exception when unique_violation then raise exception 'plot_has_deal' using errcode = '23505';
end $$;

create or replace function public.cancel_deal(p_tenant uuid, p_deal uuid, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare d public.deals;
begin
  perform private.require_role(p_tenant, 'owner');
  select * into d from public.deals where id = p_deal and tenant_id = p_tenant for update;
  if d.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if d.status <> 'active' then raise exception 'deal_cancelled' using errcode = '23514'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
  if (select coalesce(sum(r.amount_paise), 0) from public.deal_receipts r where r.deal_id = p_deal) <> 0
     or exists (select 1 from public.commissions c where c.deal_id = p_deal and c.paid_paise > 0) then raise exception 'deal_has_money' using errcode = '23514'; end if;
  update public.deals set status = 'cancelled' where id = p_deal;
  perform private.refresh_commission(p_deal);
  -- After a tenancy has ended the property may already be offered again, or let to somebody else.
  if d.ended_at is null then update public.plots set status = 'paused' where id = d.plot_id; end if;
  update public.leads set stage = 'negotiating' where id = d.lead_id and stage = 'won'
    and not exists (select 1 from public.deals o where o.lead_id = d.lead_id and o.status = 'active');
  perform private.lead_event(p_tenant, d.lead_id, 'deal_cancelled', jsonb_build_object('deal', p_deal));
  perform private.audit(p_tenant, 'cancel', 'deals', p_deal, jsonb_build_object('reason', left(p_reason, 300)));
end $$;


/* The people have moved out. The property goes back to "paused", with its papers, and can be put online again. */
create function public.end_tenancy(p_tenant uuid, p_deal uuid) returns void language plpgsql security definer set search_path = '' as $$
declare d public.deals;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into d from public.deals where id = p_deal and tenant_id = p_tenant for update;
  if d.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not d.for_rent or d.status <> 'active' or d.ended_at is not null then raise exception 'deal_wrong_step' using errcode = '23514'; end if;
  update public.deals set ended_at = now() where id = d.id;
  update public.plots set status = 'paused' where id = d.plot_id and status = 'sold';
  perform private.audit(p_tenant, 'end_tenancy', 'deals', d.id);
end $$;
revoke execute on function public.end_tenancy(uuid, uuid) from public, anon;
grant execute on function public.end_tenancy(uuid, uuid) to authenticated, service_role;

create or replace function public.report(p_tenant uuid, p_days integer, p_place uuid DEFAULT NULL::uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_from timestamptz := now() - make_interval(days => p_days); v_owner boolean; v_day date;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  if p_days not between 1 and 731 then raise exception 'bad_value' using errcode = '22023'; end if;
  v_owner := private.has_role(p_tenant, 'owner');
  v_day := (private.local_now(p_tenant))::date - p_days;
  return (
    with area as (select a.id, a.name_en, a.name_hi, c.id as city_id, c.name_en as city_en, c.name_hi as city_hi from public.locations a join public.locations c on c.id = a.parent_id
        where a.level = 'area' and (p_place is null or a.id = p_place or c.id = p_place)),
      lead as (select l.*, l.interest_location_id as area_id from public.leads l join area on area.id = l.interest_location_id where l.tenant_id = p_tenant and l.created_at >= v_from),
      went as (select distinct v.id, v.status, v.agent_membership_id, p.location_id as area_id from public.visits v join public.visit_plots vp on vp.visit_id = v.id join public.plots p on p.id = vp.plot_id join area on area.id = p.location_id
        where v.tenant_id = p_tenant and v.visit_date > v_day and v.visit_date <= v_day + p_days),
      sale as (select d.id, d.price_paise, d.for_rent, d.lead_id, p.location_id as area_id from public.deals d join public.plots p on p.id = d.plot_id join area on area.id = p.location_id where d.tenant_id = p_tenant and d.status = 'active' and d.created_at >= v_from),
      live as (select p.id, p.location_id as area_id from public.plots p join area on area.id = p.location_id where p.tenant_id = p_tenant and p.status = 'published')
    select jsonb_build_object(
      'leads', (select count(*) from lead),
      'leadsVisited', (select count(*) from lead where exists (select 1 from public.visits v where v.lead_id = lead.id and v.status = 'completed')),
      'leadsBought', (select count(*) from lead where exists (select 1 from public.deals d where d.lead_id = lead.id and d.status = 'active')),
      'sources', (select coalesce(jsonb_object_agg(source, n), '{}') from (select source, count(*) as n from lead group by source) x),
      'visits', (select coalesce(jsonb_object_agg(status, n), '{}') from (select status, count(distinct id) as n from went group by status) x),
      'live', (select count(*) from live), 'deals', (select count(*) from sale), 'soldPaise', (select coalesce(sum(price_paise), 0) from sale where not for_rent), 'rented', (select count(*) from sale where for_rent),
      -- Brokerage is the owner's business only.
      'receivedPaise', case when v_owner then (select coalesce(sum(r.amount_paise), 0) from public.deal_receipts r join public.deals d on d.id = r.deal_id join public.plots p on p.id = d.plot_id join area on area.id = p.location_id
        where r.tenant_id = p_tenant and r.received_on > v_day) end,
      'areas', (select coalesce(jsonb_agg(to_jsonb(x) order by x.leads desc, x.name_en), '[]') from (
        select area.*, (select count(*) from lead where area_id = area.id) as leads, (select count(*) from went where area_id = area.id and status = 'completed') as visits,
          (select count(*) from sale where area_id = area.id) as deals, (select count(*) from live where area_id = area.id) as live from area) x where x.leads + x.visits + x.deals + x.live > 0),
      'agents', (select coalesce(jsonb_agg(to_jsonb(x) order by x.visits desc, x.name), '[]') from (
        select m.id, m.display_name as name, (select count(*) from lead where owner_membership_id = m.id) as leads, (select count(distinct id) from went where agent_membership_id = m.id and status = 'completed') as visits,
          (select count(distinct id) from went where agent_membership_id = m.id and status = 'no_show') as no_shows from public.memberships m where m.tenant_id = p_tenant and m.role = 'agent') x where x.leads + x.visits + x.no_shows > 0)));
end $$;

drop function public.send_enquiry(uuid, text, text, text, text, text, uuid, bigint, uuid, text, text);
create or replace function public.send_enquiry(p_tenant uuid, p_host text, p_kind text, p_name text, p_phone text, p_type text, p_area uuid, p_amount bigint, p_job uuid, p_message text, p_consent text, p_rent boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_job text := '';
begin
  if not exists (select 1 from public.tenant_domains d join public.tenants t on t.id = d.tenant_id where d.tenant_id = p_tenant and d.hostname = p_host and d.status = 'live' and t.status <> 'suspended')
     or not exists (select 1 from public.tenant_settings s where s.tenant_id = p_tenant and case p_kind when 'requirement' then 'post-requirement' when 'property' then 'post-property' when 'service' then 'services' else 'careers' end = any (s.site_pages)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_area is not null and not exists (select 1 from public.tenant_locations tl where tl.tenant_id = p_tenant and tl.location_id = p_area) then raise exception 'location_not_available' using errcode = '22023'; end if;
  if p_kind = 'job' then
    select i.title into v_job from public.site_items i where i.id = p_job and i.tenant_id = p_tenant and i.kind = 'job';
    if v_job is null then raise exception 'not_found' using errcode = '22023'; end if;
  end if;
  -- A service by its own id, or a whole trade. Both only while they are on the website.
  if p_kind = 'service' then
    select f.name into v_job from public.offerings f where f.id = p_job and f.tenant_id = p_tenant and f.is_active and private.trade_live(p_tenant, f.trade_id);
    if v_job is null then select d.name_en into v_job from public.trades d where d.id = p_job and private.trade_live(p_tenant, d.id); end if;
    if v_job is null then raise exception 'not_found' using errcode = '22023'; end if;
  end if;
  insert into public.enquiries (tenant_id, kind, name, phone, property_type, location_id, amount_paise, job_title, message, consent, for_rent)
    values (p_tenant, p_kind, btrim(p_name), p_phone, p_type, p_area, p_amount, v_job, btrim(coalesce(p_message, '')), p_consent, p_rent and p_kind in ('requirement', 'property')) returning id into v_id;
  perform private.alert(p_tenant, 'enquiry', v_id::text);
end $$;
revoke execute on function public.send_enquiry(uuid, text, text, text, text, text, uuid, bigint, uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.send_enquiry(uuid, text, text, text, text, text, uuid, bigint, uuid, text, text, boolean) to service_role;

create or replace function public.enquiry_to_lead(p_tenant uuid, p_enquiry uuid, p_area uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.enquiries := private.enquiry_for(p_tenant, p_enquiry); r jsonb;
begin
  if e.kind not in ('requirement', 'service') or e.status <> 'open' then raise exception 'request_closed' using errcode = '23514'; end if;
  r := public.register_lead(p_tenant, e.phone, e.name, 'website', p_area, null, btrim(case when e.for_rent then 'Rent. ' else '' end || e.job_title || ' ' || e.message));
  if r ->> 'lead' is null then return r; end if;
  insert into public.consents (tenant_id, lead_id, kind, wording_version, wording) values (p_tenant, (r ->> 'lead')::uuid, 'enquiry', 'site-pages-1', e.consent);
  update public.enquiries set status = 'done', lead_id = (r ->> 'lead')::uuid, handled_at = now(), handled_by_membership_id = private.my_membership(p_tenant) where id = e.id;
  return r;
end $$;
