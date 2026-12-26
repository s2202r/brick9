-- Every function checks the caller's role itself: assume it is called directly, not through the app.

-- ---------------------------------------------------------------- pure calculations
create function private.brokerage_paise(p_price bigint, p_bps integer) returns bigint
language sql immutable strict set search_path = '' as $$ select round(p_price::numeric * p_bps / 10000)::bigint $$;

create function private.commission_total_paise(p_buyer_brokerage bigint, p_share_bps integer) returns bigint
language sql immutable strict set search_path = '' as $$ select floor(p_buyer_brokerage::numeric * p_share_bps / 10000)::bigint $$;

-- In step with the buyer brokerage received, rounded down; the last payment brings the remainder.
create function private.commission_payable_paise(p_total bigint, p_received bigint, p_due bigint) returns bigint
language sql immutable strict set search_path = '' as $$
  select case when p_received <= 0 or p_due <= 0 then 0 when p_received >= p_due then p_total else floor(p_total::numeric * p_received / p_due)::bigint end
$$;

create function private.distance_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision) returns double precision
language sql immutable strict set search_path = '' as $$
  select 2 * 6371008.8 * asin(least(1, sqrt(power(sin(radians(lat2 - lat1) / 2), 2) + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))))
$$;

-- The one list of allowed visit moves. lib/domain/visits.ts mirrors it for the screens; a test keeps them equal.
create function private.visit_can_move(p_from public.visit_status, p_to public.visit_status, p_mode public.visit_mode) returns boolean
language sql immutable strict set search_path = '' as $$
  select case p_from
    when 'requested' then p_to in ('awaiting_buyer', 'confirmed', 'cancelled')
    when 'awaiting_buyer' then p_to in ('confirmed', 'requested', 'cancelled')
    when 'confirmed' then p_to in ('started', 'requested', 'cancelled', 'no_show')
    when 'started' then p_to in ('no_show', 'cancelled') or (p_to = 'checked_in' and p_mode = 'on_site') or (p_to = 'completed' and p_mode = 'video')
    when 'checked_in' then p_to = 'completed'
    else false end
$$;

-- ---------------------------------------------------------------- helpers
create function private.tenant_zone(p_tenant uuid) returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select c.time_zone from public.tenant_locations tl, private.location_path(tl.location_id) p, public.locations c
      where tl.tenant_id = p_tenant and tl.is_default and p.level = 'country' and c.id = p.id),
    (select c.time_zone from public.locations c where c.level = 'country' and c.is_active order by c.sort_order limit 1), 'UTC');
$$;

create function private.local_now(p_tenant uuid) returns timestamp
language sql stable security definer set search_path = '' as $$ select now() at time zone private.tenant_zone(p_tenant) $$;

create function public.tenant_time_zone(p_tenant uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner', 'manager', 'agent');
  return private.tenant_zone(p_tenant);
end $$;

create function private.alert(p_tenant uuid, p_kind text, p_key text, p_member uuid default null, p_lead uuid default null, p_visit uuid default null, p_actor uuid default null) returns void
language sql security definer set search_path = '' as $$
  insert into public.alerts (tenant_id, kind, dedupe_key, membership_id, lead_id, visit_id, actor_membership_id)
  values (p_tenant, p_kind, p_kind || ':' || p_key, p_member, p_lead, p_visit, p_actor) on conflict (tenant_id, dedupe_key) do nothing;
$$;

create function private.lead_event(p_tenant uuid, p_lead uuid, p_kind text, p_detail jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.lead_events (tenant_id, lead_id, kind, actor_membership_id, detail) values (p_tenant, p_lead, p_kind, private.my_membership(p_tenant), p_detail);
$$;

create function private.lead_is_busy(p_lead uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.visits v where v.lead_id = p_lead and v.status in ('requested', 'awaiting_buyer', 'confirmed', 'started', 'checked_in'))
      or exists (select 1 from public.deals d where d.lead_id = p_lead and d.status = 'active');
$$;

create function private.lead_for(p_tenant uuid, p_lead uuid) returns public.leads
language plpgsql security definer set search_path = '' as $$
declare v public.leads;
begin
  perform private.require_role(p_tenant, 'owner', 'manager', 'agent');
  select * into v from public.leads l where l.id = p_lead and l.tenant_id = p_tenant for update;
  if v.id is null or not (private.has_role(p_tenant, 'owner', 'manager') or v.owner_membership_id = private.my_membership(p_tenant)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return v;
end $$;

create function private.visit_for(p_tenant uuid, p_visit uuid) returns public.visits
language plpgsql security definer set search_path = '' as $$
declare v public.visits;
begin
  perform private.require_role(p_tenant, 'owner', 'manager', 'agent');
  select * into v from public.visits x where x.id = p_visit and x.tenant_id = p_tenant for update;
  if v.id is null or not (private.has_role(p_tenant, 'owner', 'manager') or v.agent_membership_id = private.my_membership(p_tenant)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return v;
end $$;

create function private.move_visit(p_visit public.visits, p_to public.visit_status) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.visit_can_move(p_visit.status, p_to, p_visit.mode) then raise exception 'visit_wrong_step' using errcode = '23514'; end if;
  update public.visits set status = p_to,
    started_at = case when p_to = 'started' then now() else started_at end,
    completed_at = case when p_to = 'completed' then now() else completed_at end
    where id = p_visit.id;
  perform private.lead_event(p_visit.tenant_id, p_visit.lead_id, 'visit_' || p_to, jsonb_build_object('visit', p_visit.id));
end $$;

-- ---------------------------------------------------------------- plots
create function private.guard_published_plot() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- The papers were checked for this land. Different land needs a fresh check.
  if old.status in ('published', 'paused') and coalesce(current_setting('app.merging', true), '') <> 'on'
     and (new.location_id, new.size_entered, new.size_unit_id) is distinct from (old.location_id, old.size_entered, old.size_unit_id) then
    raise exception 'plot_is_published' using errcode = '23514';
  end if;
  if old.status = 'sold' and new.status = 'sold' and new is distinct from old and coalesce(current_setting('app.merging', true), '') <> 'on' then
    raise exception 'plot_is_sold' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger guard_published before update on public.plots for each row execute function private.guard_published_plot();

-- One approximate point, chosen once, 300 to 800 m away. Recomputing it on every edit would let people average back to the real one.
create function private.set_approximate_point() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v public.plots; v_far double precision := 300 + random() * 500; v_angle double precision := random() * 2 * pi();
begin
  select * into v from public.plots where id = new.plot_id;
  if v.approx_lat is null or private.distance_m(new.lat, new.lng, v.approx_lat, v.approx_lng) > 1500 then
    update public.plots set approx_lat = new.lat + (v_far * cos(v_angle)) / 111320,
      approx_lng = new.lng + (v_far * sin(v_angle)) / (111320 * greatest(0.1, cos(radians(new.lat)))) where id = new.plot_id;
  end if;
  return null;
end $$;
create trigger approximate after insert or update on public.plot_locations for each row execute function private.set_approximate_point();

create function public.record_plot_check(p_tenant uuid, p_plot uuid, p_kind text, p_reference text, p_document text, p_checked_on date) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  if not exists (select 1 from public.plots where id = p_plot and tenant_id = p_tenant) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_checked_on > (private.local_now(p_tenant))::date then raise exception 'date_in_future' using errcode = '23514'; end if;
  if p_document is not null and (p_document not like p_tenant || '/' || p_plot || '/%'
     or not exists (select 1 from storage.objects o where o.bucket_id = 'plot-documents' and o.name = p_document)) then
    raise exception 'document_missing' using errcode = '23514';
  end if;
  insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on)
    values (p_tenant, p_plot, p_kind, coalesce(p_reference, ''), p_document, (select auth.uid()), p_checked_on)
    on conflict (plot_id, kind) do update set reference = excluded.reference, document_path = coalesce(excluded.document_path, public.plot_checks.document_path),
      checked_by = excluded.checked_by, checked_on = excluded.checked_on;
  perform private.audit(p_tenant, 'record_check', 'plots', p_plot, jsonb_build_object('kind', p_kind));
end $$;

-- What still blocks publishing. Empty means ready. The screen shows this list, and publishing uses the same one.
create function public.plot_missing(p_tenant uuid, p_plot uuid) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare v public.plots; v_out text[] := '{}'; v_kind text;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into v from public.plots where id = p_plot and tenant_id = p_tenant;
  if v.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  foreach v_kind in array array['layout_approval', 'title'] loop
    if not exists (select 1 from public.plot_checks c where c.plot_id = p_plot and c.kind = v_kind and c.document_path is not null) then v_out := v_out || v_kind; end if;
  end loop;
  if v.land_use is null then v_out := v_out || 'land_use'::text; end if;
  if v.inside_municipal is null then v_out := v_out || 'municipal'::text; end if;
  if coalesce(btrim(v.rera_project_number), '') = '' and coalesce(btrim(v.rera_not_needed_reason), '') = '' then v_out := v_out || 'rera'::text; end if;
  return v_out;
end $$;

-- The only way to publish. Phase 5 adds the listing credit here, in the same transaction.
create function public.publish_plot(p_tenant uuid, p_plot uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.plots;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into v from public.plots where id = p_plot and tenant_id = p_tenant for update;
  if v.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if v.status not in ('draft', 'paused') then raise exception 'plot_wrong_status' using errcode = '23514'; end if;
  if cardinality(public.plot_missing(p_tenant, p_plot)) > 0 then raise exception 'plot_not_ready' using errcode = '23514'; end if;
  if not private.location_usable(v.location_id, p_tenant) then raise exception 'location_not_available' using errcode = '23514'; end if;
  update public.plots set status = 'published', published_at = now() where id = p_plot;
  perform private.audit(p_tenant, 'publish', 'plots', p_plot);
end $$;

create function public.set_plot_status(p_tenant uuid, p_plot uuid, p_status public.plot_status) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.plots;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into v from public.plots where id = p_plot and tenant_id = p_tenant for update;
  if v.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if not ((v.status = 'published' and p_status = 'paused') or (v.status in ('paused', 'archived') and p_status = 'draft') or (v.status in ('draft', 'paused') and p_status = 'archived')) then
    raise exception 'plot_wrong_status' using errcode = '23514';
  end if;
  update public.plots set status = p_status where id = p_plot;
  -- Back to draft means the land itself may change, so its papers must be checked again.
  if p_status = 'draft' then delete from public.plot_checks where plot_id = p_plot; end if;
  perform private.audit(p_tenant, 'status', 'plots', p_plot, jsonb_build_object('to', p_status));
end $$;

-- ---------------------------------------------------------------- leads
create function private.lapse_claims(p_tenant uuid default null, p_lead uuid default null) returns integer
language plpgsql security definer set search_path = '' as $$
declare v public.leads; v_count integer := 0;
begin
  for v in select * from public.leads l
    where l.claim_expires_at <= now() and l.owner_membership_id is not null and l.owner_membership_id = l.brought_by_membership_id
      and (p_tenant is null or l.tenant_id = p_tenant) and (p_lead is null or l.id = p_lead)
    for update skip locked
  loop
    continue when private.lead_is_busy(v.id);
    update public.leads set owner_membership_id = null, lapsed_at = now(), claim_expires_at = null where id = v.id;
    insert into public.lead_events (tenant_id, lead_id, kind) values (v.tenant_id, v.id, 'claim_lapsed');
    perform private.alert(v.tenant_id, 'claim_lapsed', v.id || ':' || v.claim_expires_at, null, v.id);
    perform private.alert(v.tenant_id, 'claim_lapsed_mine', v.id || ':' || v.claim_expires_at, v.brought_by_membership_id, null);
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

/* The first valid registration wins. The lock makes two people submitting together take turns.
   A refusal is returned, not raised, because raising would also undo its log entry. */
create function public.register_lead(p_tenant uuid, p_phone text, p_name text, p_source public.lead_source, p_area uuid default null, p_plot uuid default null, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_me uuid := private.my_membership(p_tenant);
  v_agent boolean := private.has_role(p_tenant, 'agent');
  v_lead public.leads;
  v_id uuid;
  v_limit integer;
  v_days integer;
  v_today timestamptz;
begin
  perform private.require_role(p_tenant, 'owner', 'manager', 'agent');
  if not exists (select 1 from public.locations c where c.level = 'country' and c.is_active
      and left(p_phone, length(c.phone_prefix)) = c.phone_prefix and substr(p_phone, length(c.phone_prefix) + 1) ~ ('^(?:' || c.phone_pattern || ')$')) then
    raise exception 'bad_phone' using errcode = '22023';
  end if;
  if p_area is null and p_plot is null then raise exception 'interest_needed' using errcode = '22023'; end if;
  if p_plot is not null then
    select pl.location_id into p_area from public.plots pl where pl.id = p_plot and pl.tenant_id = p_tenant and pl.status in ('published', 'paused');
    if p_area is null then raise exception 'plot_not_available' using errcode = '22023'; end if;
  elsif not exists (select 1 from public.tenant_locations tl where tl.tenant_id = p_tenant and tl.location_id = p_area) then
    raise exception 'location_not_available' using errcode = '22023';
  end if;
  select s.max_leads_per_agent_day, s.lead_claim_days into v_limit, v_days from public.tenant_settings s where s.tenant_id = p_tenant;

  if v_agent then
    -- One agent's requests also take turns, or parallel ones could slip past the daily limit.
    perform pg_advisory_xact_lock(hashtextextended('agent:' || v_me, 0));
    v_today := now() - interval '24 hours';
    if (select count(*) from public.lead_events e where e.tenant_id = p_tenant and e.actor_membership_id = v_me and e.kind in ('created', 'brought_again', 'duplicate_attempt') and e.created_at > v_today) >= v_limit then
      perform private.alert(p_tenant, 'lead_limit', v_me || ':' || (private.local_now(p_tenant))::date, null, null, null, v_me);
      return jsonb_build_object('status', 'limit');
    end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('lead:' || p_tenant || ':' || p_phone, 0));
  select l.* into v_lead from public.lead_contacts c join public.leads l on l.id = c.lead_id where c.tenant_id = p_tenant and c.phone = p_phone;

  if v_lead.id is not null then
    perform private.lapse_claims(p_tenant, v_lead.id);
    select * into v_lead from public.leads where id = v_lead.id for update;
    if v_lead.owner_membership_id = v_me then return jsonb_build_object('status', 'yours', 'lead', v_lead.id); end if;
    if not v_agent then return jsonb_build_object('status', 'exists', 'lead', v_lead.id); end if;
    if v_lead.lapsed_at is null or v_lead.owner_membership_id is not null or private.lead_is_busy(v_lead.id) then
      perform private.lead_event(p_tenant, v_lead.id, 'duplicate_attempt');
      perform private.alert(p_tenant, 'duplicate_attempt', v_lead.id || ':' || v_me || ':' || (private.local_now(p_tenant))::date, null, v_lead.id, null, v_me);
      return jsonb_build_object('status', 'already_registered');
    end if;
    update public.leads set brought_by_membership_id = v_me, owner_membership_id = v_me, claim_expires_at = now() + make_interval(days => v_days), lapsed_at = null,
      assigned_at = now(), last_activity_at = now(), stage = 'new', name = p_name, interest_location_id = p_area, interest_plot_id = p_plot, note = '', next_follow_up_at = null
      where id = v_lead.id;
    perform private.lead_event(p_tenant, v_lead.id, 'brought_again');
    return jsonb_build_object('status', 'registered', 'lead', v_lead.id);
  end if;

  insert into public.leads (tenant_id, name, source, brought_by_membership_id, owner_membership_id, claim_expires_at, assigned_at, interest_location_id, interest_plot_id, phone_last3, note)
    values (p_tenant, p_name, case when v_agent then 'agent' when p_source = 'agent' then 'phone' else p_source end::public.lead_source,
      case when v_agent then v_me end, case when v_agent then v_me end, case when v_agent then now() + make_interval(days => v_days) end, case when v_agent then now() end,
      p_area, p_plot, right(p_phone, 3), coalesce(p_note, ''))
    returning id into v_id;
  insert into public.lead_contacts (lead_id, tenant_id, phone) values (v_id, p_tenant, p_phone);
  perform private.lead_event(p_tenant, v_id, 'created');
  return jsonb_build_object('status', 'registered', 'lead', v_id);
end $$;

create function public.assign_lead(p_tenant uuid, p_lead uuid, p_member uuid, p_reason text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare v public.leads;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  v := private.lead_for(p_tenant, p_lead);
  if p_member is not null and not exists (select 1 from public.memberships m where m.id = p_member and m.tenant_id = p_tenant and m.status = 'active') then raise exception 'member_not_active' using errcode = '22023'; end if;
  if v.owner_membership_id is not distinct from p_member then return; end if;
  -- Taking a lead from the agent who brought it is the owner's call, and is always explained.
  if v.owner_membership_id is not null and v.owner_membership_id = v.brought_by_membership_id then
    perform private.require_role(p_tenant, 'owner');
    if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
  end if;
  update public.leads set owner_membership_id = p_member, assigned_at = case when p_member is null then null else now() end, last_activity_at = now(),
    -- A lapsed lead that the company hands out is a company lead from now on.
    brought_by_membership_id = case when v.lapsed_at is not null then null else v.brought_by_membership_id end, lapsed_at = null,
    claim_expires_at = case when p_member is not null and p_member = v.brought_by_membership_id and v.lapsed_at is null then v.claim_expires_at end
    where id = p_lead;
  update public.visits set agent_membership_id = p_member where lead_id = p_lead and status in ('requested', 'awaiting_buyer', 'confirmed');
  perform private.lead_event(p_tenant, p_lead, 'assigned', jsonb_build_object('from', v.owner_membership_id, 'to', p_member, 'reason', left(coalesce(p_reason, ''), 300)));
  if p_member is not null then perform private.alert(p_tenant, 'lead_assigned', p_lead || ':' || clock_timestamp(), p_member, p_lead); end if;
end $$;

create function public.extend_claim(p_tenant uuid, p_lead uuid, p_days integer) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.leads;
begin
  perform private.require_role(p_tenant, 'owner');
  v := private.lead_for(p_tenant, p_lead);
  if v.claim_expires_at is null or p_days not between 1 and 365 then raise exception 'nothing_to_extend' using errcode = '22023'; end if;
  update public.leads set claim_expires_at = greatest(claim_expires_at, now()) + make_interval(days => p_days) where id = p_lead;
  perform private.lead_event(p_tenant, p_lead, 'claim_extended', jsonb_build_object('days', p_days));
end $$;

create function public.update_lead(p_tenant uuid, p_lead uuid, p_stage public.lead_stage, p_follow_up timestamptz, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.leads := private.lead_for(p_tenant, p_lead);
begin
  -- "won" belongs to a deal, and a deal's lead stays won.
  if (p_stage = 'won') <> (v.stage = 'won') then raise exception 'won_needs_deal' using errcode = '23514'; end if;
  update public.leads set stage = p_stage, next_follow_up_at = p_follow_up, note = coalesce(p_note, ''), last_activity_at = now() where id = p_lead;
  if p_stage <> v.stage then perform private.lead_event(p_tenant, p_lead, 'stage_changed', jsonb_build_object('from', v.stage, 'to', p_stage)); end if;
  if p_follow_up is distinct from v.next_follow_up_at then perform private.lead_event(p_tenant, p_lead, 'follow_up_set', jsonb_build_object('at', p_follow_up)); end if;
  if coalesce(p_note, '') <> v.note then perform private.lead_event(p_tenant, p_lead, 'note_changed'); end if;
end $$;

-- Gives the full number for one contact and writes down who asked.
create function public.reveal_phone(p_tenant uuid, p_lead uuid, p_reason text) returns text
language plpgsql security definer set search_path = '' as $$
declare v public.leads := private.lead_for(p_tenant, p_lead); v_phone text;
begin
  if p_reason not in ('call', 'whatsapp', 'visit_link') then raise exception 'bad_value' using errcode = '22023'; end if;
  select c.phone into v_phone from public.lead_contacts c where c.lead_id = v.id;
  perform private.audit(p_tenant, 'reveal_phone', 'leads', v.id, jsonb_build_object('for', p_reason));
  if p_reason = 'call' then
    perform private.lead_event(p_tenant, p_lead, 'called');
    update public.leads set last_activity_at = now(), stage = case when stage = 'new' then 'contacted' else stage end where id = p_lead;
  end if;
  return v_phone;
end $$;

create function public.link_leads(p_tenant uuid, p_lead uuid, p_other_phone text, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_other uuid;
begin
  perform private.require_role(p_tenant, 'owner');
  perform private.lead_for(p_tenant, p_lead);
  if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
  select c.lead_id into v_other from public.lead_contacts c where c.tenant_id = p_tenant and c.phone = p_other_phone and c.lead_id <> p_lead;
  if v_other is null then raise exception 'lead_not_found' using errcode = '22023'; end if;
  update public.leads set linked_lead_id = v_other where id = p_lead;
  update public.leads set linked_lead_id = p_lead where id = v_other and linked_lead_id is null;
  perform private.lead_event(p_tenant, p_lead, 'linked', jsonb_build_object('lead', v_other, 'reason', left(p_reason, 300)));
  perform private.lead_event(p_tenant, v_other, 'linked', jsonb_build_object('lead', p_lead, 'reason', left(p_reason, 300)));
  return v_other;
end $$;

create function public.open_dispute(p_tenant uuid, p_lead uuid, p_reason text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  perform private.lead_for(p_tenant, p_lead);
  insert into public.disputes (tenant_id, lead_id, reason) values (p_tenant, p_lead, p_reason) returning id into v_id;
  perform private.lead_event(p_tenant, p_lead, 'dispute_opened');
  return v_id;
end $$;

create function public.resolve_dispute(p_tenant uuid, p_dispute uuid, p_resolution text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_lead uuid;
begin
  perform private.require_role(p_tenant, 'owner');
  update public.disputes set resolved_at = now(), resolution = p_resolution where id = p_dispute and tenant_id = p_tenant and resolved_at is null returning lead_id into v_lead;
  if v_lead is null then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.lead_event(p_tenant, v_lead, 'dispute_resolved');
end $$;

create function public.read_alert(p_tenant uuid, p_alert uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner', 'manager', 'agent');
  update public.alerts a set read_at = now() where a.id = p_alert and a.tenant_id = p_tenant and a.read_at is null
    and ((a.membership_id is null and private.has_role(p_tenant, 'owner', 'manager')) or a.membership_id = private.my_membership(p_tenant));
end $$;

-- ---------------------------------------------------------------- visits
create function private.put_visit(p_tenant uuid, p_visit uuid, p_date date, p_slot uuid, p_plots uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v_slot public.visit_slots; v_now timestamp := private.local_now(p_tenant);
begin
  -- Locking the slot makes bookings take turns, so the last seat goes once.
  select * into v_slot from public.visit_slots s where s.id = p_slot and s.tenant_id = p_tenant and s.is_active for update;
  if v_slot.id is null then raise exception 'slot_not_available' using errcode = '23514'; end if;
  if p_date + v_slot.ends_at <= v_now or p_date > v_now::date + 90 then raise exception 'visit_date_wrong' using errcode = '23514'; end if;
  if (select count(*) from public.visits v where v.slot_id = p_slot and v.visit_date = p_date and v.status not in ('cancelled', 'no_show') and v.id is distinct from p_visit) >= v_slot.capacity then
    raise exception 'slot_full' using errcode = '23514';
  end if;
  if cardinality(p_plots) not between 1 and 3 or cardinality(p_plots) <> (select count(distinct x) from unnest(p_plots) x) then raise exception 'choose_1_to_3_plots' using errcode = '23514'; end if;
  if cardinality(p_plots) <> (select count(*) from public.plots p where p.id = any (p_plots) and p.tenant_id = p_tenant and p.status = 'published') then
    raise exception 'plot_not_available' using errcode = '23514';
  end if;
end $$;

create function public.create_visit(p_tenant uuid, p_lead uuid, p_date date, p_slot uuid, p_mode public.visit_mode, p_plots uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v public.leads := private.lead_for(p_tenant, p_lead); v_id uuid; v_plot uuid; v_n integer := 0;
begin
  perform private.put_visit(p_tenant, null, p_date, p_slot, p_plots);
  insert into public.visits (tenant_id, lead_id, agent_membership_id, slot_id, visit_date, mode, created_by_membership_id)
    -- An unassigned lead's visit is taken by whoever books it.
    values (p_tenant, p_lead, coalesce(v.owner_membership_id, private.my_membership(p_tenant)), p_slot, p_date, p_mode, private.my_membership(p_tenant)) returning id into v_id;
  foreach v_plot in array p_plots loop
    v_n := v_n + 1;
    insert into public.visit_plots (tenant_id, visit_id, plot_id, position) values (p_tenant, v_id, v_plot, v_n);
  end loop;
  update public.leads set last_activity_at = now() where id = p_lead;
  perform private.lead_event(p_tenant, p_lead, 'visit_requested', jsonb_build_object('visit', v_id));
  return v_id;
end $$;

-- A change by staff needs the buyer's yes again.
create function public.reschedule_visit(p_tenant uuid, p_visit uuid, p_date date, p_slot uuid, p_plots uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.visit_for(p_tenant, p_visit); v_plot uuid; v_n integer := 0;
begin
  if v.status not in ('requested', 'awaiting_buyer', 'confirmed') then raise exception 'visit_wrong_step' using errcode = '23514'; end if;
  if not private.has_role(p_tenant, 'owner', 'manager') and exists (select 1 from public.visit_plots vp where vp.visit_id = p_visit and vp.seen_before) then raise exception 'owner_must_decide' using errcode = '42501'; end if;
  perform private.put_visit(p_tenant, p_visit, p_date, p_slot, p_plots);
  if v.status <> 'requested' then perform private.move_visit(v, 'requested'); end if;
  update public.visit_confirmations set revoked_at = now() where visit_id = p_visit and revoked_at is null;
  update public.visits set visit_date = p_date, slot_id = p_slot where id = p_visit;
  delete from public.visit_plots where visit_id = p_visit;
  foreach v_plot in array p_plots loop
    v_n := v_n + 1;
    insert into public.visit_plots (tenant_id, visit_id, plot_id, position) values (p_tenant, p_visit, v_plot, v_n);
  end loop;
end $$;

-- Makes the buyer's link. The facts in it come from the database, not from whoever asks.
create function public.issue_visit_link(p_tenant uuid, p_visit uuid, p_token_hash text, p_device text) returns void
language plpgsql security definer set search_path = '' as $$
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
  select jsonb_build_object(
    'agent', (select m.display_name from public.memberships m where m.id = v.agent_membership_id),
    'buyerBps', (select r.buyer_brokerage_bps from public.tenant_rates r where r.tenant_id = p_tenant),
    'plots', (select jsonb_agg(jsonb_build_object('id', p.id, 'code', p.code, 'size', p.size_entered, 'unit', u.name_en, 'pricePaise', p.price_paise, 'area', a.name_en, 'city', c.name_en) order by vp.position)
      from public.visit_plots vp join public.plots p on p.id = vp.plot_id join public.land_units u on u.id = p.size_unit_id
      join public.locations a on a.id = p.location_id join public.locations c on c.id = a.parent_id where vp.visit_id = p_visit)) into v_snapshot;
  update public.visit_confirmations set revoked_at = now() where visit_id = p_visit and revoked_at is null;
  insert into public.visit_confirmations (tenant_id, visit_id, token_hash, snapshot, issuer_device, expires_at)
    values (p_tenant, p_visit, p_token_hash, v_snapshot, p_device, ((v.visit_date + v_slot.ends_at) - v_zone_shift) at time zone 'UTC');
  if v.status = 'requested' then perform private.move_visit(v, 'awaiting_buyer'); end if;
  perform private.audit(p_tenant, 'issue_link', 'visits', p_visit);
end $$;

-- The three buyer functions run only from the server. The buyer has no account; the token is what they hold.
create function private.confirmation(p_tenant uuid, p_token text) returns public.visit_confirmations
language sql security definer set search_path = '' as $$
  select c.* from public.visit_confirmations c where c.tenant_id = p_tenant and c.token_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
$$;

create function public.buyer_visit(p_tenant uuid, p_token text, p_device text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.visit_confirmations := private.confirmation(p_tenant, p_token); v public.visits; s public.visit_slots;
begin
  if c.id is null or c.revoked_at is not null then return null; end if;
  update public.visit_confirmations set opened_at = coalesce(opened_at, now()), opened_device = coalesce(opened_device, p_device) where id = c.id;
  select * into v from public.visits where id = c.visit_id;
  select * into s from public.visit_slots where id = v.slot_id;
  return c.snapshot || jsonb_build_object('status', v.status, 'date', v.visit_date, 'from', to_char(s.starts_at, 'HH24:MI'), 'to', to_char(s.ends_at, 'HH24:MI'), 'mode', v.mode,
    'expired', c.expires_at <= now(), 'confirmed', c.confirmed_at is not null,
    'seen', exists (select 1 from public.visit_plots vp where vp.visit_id = v.id and vp.seen_before));
end $$;

create function public.buyer_confirm(p_tenant uuid, p_token text, p_shown_text text, p_wording_version text, p_consent text, p_device text, p_staff_session boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.visit_confirmations := private.confirmation(p_tenant, p_token); v public.visits; v_flag boolean;
begin
  if c.id is null or c.revoked_at is not null then return 'invalid'; end if;
  select * into v from public.visits where id = c.visit_id for update;
  if c.confirmed_at is not null or v.status = 'confirmed' then return 'confirmed'; end if;
  if c.expires_at <= now() or v.status <> 'awaiting_buyer' then return 'expired'; end if;
  if exists (select 1 from public.visit_plots vp where vp.visit_id = v.id and vp.seen_before) then return 'seen'; end if;
  v_flag := p_staff_session or coalesce(c.issuer_device = p_device, false);
  update public.visit_confirmations set confirmed_at = now(), shown_text = p_shown_text, flagged = v_flag where id = c.id;
  insert into public.consents (tenant_id, lead_id, visit_id, kind, wording_version, wording) values (p_tenant, v.lead_id, v.id, 'visit_contact', p_wording_version, p_consent);
  perform private.move_visit(v, 'confirmed');
  update public.leads set stage = 'visit_planned' where id = v.lead_id and stage in ('new', 'contacted');
  if v.agent_membership_id is not null then perform private.alert(p_tenant, 'visit_confirmed', c.id::text, v.agent_membership_id, v.lead_id, v.id); end if;
  -- Evidence, not proof: the same phone or a logged-in team member opened the buyer's link.
  if v_flag then perform private.alert(p_tenant, 'suspicious_confirm', c.id::text, null, v.lead_id, v.id, v.agent_membership_id); end if;
  return 'confirmed';
end $$;

create function public.buyer_seen_before(p_tenant uuid, p_token text, p_plots uuid[]) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.visit_confirmations := private.confirmation(p_tenant, p_token); v public.visits;
begin
  if c.id is null or c.revoked_at is not null then return 'invalid'; end if;
  select * into v from public.visits where id = c.visit_id for update;
  if c.expires_at <= now() or v.status <> 'awaiting_buyer' then return 'expired'; end if;
  update public.visit_plots set seen_before = true where visit_id = v.id and plot_id = any (p_plots);
  if not found then return 'invalid'; end if;
  insert into public.lead_events (tenant_id, lead_id, kind, detail) values (p_tenant, v.lead_id, 'seen_before', jsonb_build_object('visit', v.id));
  perform private.alert(p_tenant, 'seen_before', c.id::text, null, v.lead_id, v.id, v.agent_membership_id);
  return 'seen';
end $$;

create function public.start_visit(p_tenant uuid, p_visit uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.visit_for(p_tenant, p_visit);
begin
  if v.visit_date <> (private.local_now(p_tenant))::date then raise exception 'visit_not_today' using errcode = '23514'; end if;
  perform private.move_visit(v, 'started');
  update public.leads set last_activity_at = now() where id = v.lead_id;
end $$;

create function public.check_in(p_tenant uuid, p_visit uuid, p_plot uuid, p_lat double precision, p_lng double precision, p_accuracy real) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.visit_for(p_tenant, p_visit); v_at public.plot_locations; v_distance double precision; v_why text;
begin
  if v.mode <> 'on_site' or v.status not in ('started', 'checked_in') then raise exception 'visit_wrong_step' using errcode = '23514'; end if;
  if not exists (select 1 from public.visit_plots vp where vp.visit_id = p_visit and vp.plot_id = p_plot) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_lat is null or p_lng is null or p_accuracy is null or p_accuracy < 0 then raise exception 'bad_value' using errcode = '22023'; end if;
  select * into v_at from public.plot_locations l where l.plot_id = p_plot;
  if v_at.plot_id is null then return jsonb_build_object('ok', false, 'why', 'no_plot_point'); end if;
  v_distance := private.distance_m(p_lat, p_lng, v_at.lat, v_at.lng);
  v_why := case when p_accuracy > 50 then 'weak_gps' when v_distance > 100 then 'too_far' end;
  insert into public.visit_locations (tenant_id, visit_id, membership_id, kind, lat, lng, accuracy_m, plot_id, distance_m)
    values (p_tenant, p_visit, private.my_membership(p_tenant), case when v_why is null then 'check_in' else 'refused' end, p_lat, p_lng, p_accuracy, p_plot, v_distance);
  if v_why is not null then return jsonb_build_object('ok', false, 'why', v_why, 'distance', round(v_distance), 'accuracy', round(p_accuracy)); end if;
  update public.visit_plots set checked_in_at = coalesce(checked_in_at, now()) where visit_id = p_visit and plot_id = p_plot;
  if v.status = 'started' then perform private.move_visit(v, 'checked_in'); end if;
  return jsonb_build_object('ok', true, 'distance', round(v_distance));
end $$;

create function public.override_check_in(p_tenant uuid, p_visit uuid, p_plot uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits;
begin
  perform private.require_role(p_tenant, 'owner');
  v := private.visit_for(p_tenant, p_visit);
  if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
  if v.mode <> 'on_site' or v.status not in ('started', 'checked_in') then raise exception 'visit_wrong_step' using errcode = '23514'; end if;
  update public.visit_plots set checked_in_at = now(), override_reason = left(p_reason, 300) where visit_id = p_visit and plot_id = p_plot and checked_in_at is null;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  if v.status = 'started' then perform private.move_visit(v, 'checked_in'); end if;
  perform private.audit(p_tenant, 'override_check_in', 'visits', p_visit, jsonb_build_object('plot', p_plot, 'reason', left(p_reason, 300)));
end $$;

-- Points are accepted only while a visit is running, and at most one every 20 seconds.
create function public.save_live_point(p_tenant uuid, p_visit uuid, p_lat double precision, p_lng double precision, p_accuracy real) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.visit_for(p_tenant, p_visit);
begin
  if v.mode <> 'on_site' or v.status not in ('started', 'checked_in') then raise exception 'visit_wrong_step' using errcode = '23514'; end if;
  if exists (select 1 from public.visit_locations l where l.visit_id = p_visit and l.kind = 'live' and l.recorded_at > now() - interval '20 seconds') then return; end if;
  insert into public.visit_locations (tenant_id, visit_id, membership_id, kind, lat, lng, accuracy_m) values (p_tenant, p_visit, private.my_membership(p_tenant), 'live', p_lat, p_lng, p_accuracy);
end $$;

create function public.complete_visit(p_tenant uuid, p_visit uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.visit_for(p_tenant, p_visit);
begin
  perform private.move_visit(v, 'completed');
  update public.leads set last_activity_at = now(), stage = case when stage in ('new', 'contacted', 'visit_planned') then 'visited' else stage end where id = v.lead_id;
end $$;

create function public.close_visit(p_tenant uuid, p_visit uuid, p_status public.visit_status, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.visits := private.visit_for(p_tenant, p_visit);
begin
  if p_status not in ('cancelled', 'no_show') then raise exception 'visit_wrong_step' using errcode = '23514'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
  perform private.move_visit(v, p_status);
  update public.visits set cancel_reason = left(p_reason, 300) where id = p_visit;
  update public.visit_confirmations set revoked_at = now() where visit_id = p_visit and revoked_at is null;
end $$;

-- ---------------------------------------------------------------- deals and commission
create function private.refresh_commission(p_deal uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare t public.deal_terms; c public.commissions; d public.deals; v_received bigint; v_total bigint; v_payable bigint;
begin
  select * into d from public.deals where id = p_deal for update;
  select * into c from public.commissions where deal_id = p_deal for update;
  if c.id is null then return; end if;
  select * into t from public.deal_terms where deal_id = p_deal;
  select coalesce(sum(r.amount_paise), 0) into v_received from public.deal_receipts r where r.deal_id = p_deal and r.side = 'buyer';
  v_total := private.commission_total_paise(t.buyer_due_paise, t.agent_share_bps);
  v_payable := coalesce(private.commission_payable_paise(v_total, v_received, t.buyer_due_paise), 0);
  update public.commissions set total_paise = v_total, payable_paise = v_payable,
    status = case when d.status = 'cancelled' then 'cancelled' when v_total is null then 'rate_needed' when c.paid_paise >= v_total and v_total > 0 then 'paid'
      when v_payable > c.paid_paise then 'payable' when c.paid_paise > 0 then 'part_paid' else 'waiting' end where id = c.id;
end $$;

create function public.create_deal(p_tenant uuid, p_lead uuid, p_plot uuid, p_price_paise bigint, p_agent uuid default null, p_reason text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  l public.leads; pl public.plots; r public.tenant_rates; v_id uuid; v_agent uuid; v_kind text; v_share integer; v_signed boolean; v_buyer bigint; v_seller bigint;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  l := private.lead_for(p_tenant, p_lead);
  select * into pl from public.plots where id = p_plot and tenant_id = p_tenant for update;
  if pl.id is null or pl.status not in ('published', 'paused') then raise exception 'plot_not_available' using errcode = '23514'; end if;
  if p_price_paise is null or p_price_paise <= 0 then raise exception 'bad_value' using errcode = '22023'; end if;
  select * into r from public.tenant_rates where tenant_id = p_tenant;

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

  insert into public.deals (tenant_id, plot_id, lead_id, price_paise, created_by_membership_id) values (p_tenant, p_plot, p_lead, p_price_paise, private.my_membership(p_tenant)) returning id into v_id;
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

create function public.set_deal_share(p_tenant uuid, p_deal uuid, p_share_bps integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  update public.deal_terms t set agent_share_bps = p_share_bps from public.deals d
    where t.deal_id = p_deal and t.tenant_id = p_tenant and d.id = t.deal_id and d.status = 'active' and t.agent_share_kind = 'company' and t.agent_share_bps is null and p_share_bps is not null;
  if not found then raise exception 'share_already_set' using errcode = '23514'; end if;
  perform private.refresh_commission(p_deal);
  perform private.audit(p_tenant, 'set_share', 'deals', p_deal, jsonb_build_object('bps', p_share_bps));
end $$;

create function public.record_receipt(p_tenant uuid, p_deal uuid, p_side text, p_amount_paise bigint, p_received_on date) returns void
language plpgsql security definer set search_path = '' as $$
declare d public.deals; t public.deal_terms; v_sum bigint; v_paid bigint; v_total bigint;
begin
  perform private.require_role(p_tenant, 'owner');
  select * into d from public.deals where id = p_deal and tenant_id = p_tenant for update;
  if d.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if d.status <> 'active' then raise exception 'deal_cancelled' using errcode = '23514'; end if;
  if p_received_on > (private.local_now(p_tenant))::date then raise exception 'date_in_future' using errcode = '23514'; end if;
  select * into t from public.deal_terms where deal_id = p_deal;
  select coalesce(sum(r.amount_paise), 0) + p_amount_paise into v_sum from public.deal_receipts r where r.deal_id = p_deal and r.side = p_side;
  if v_sum < 0 then raise exception 'less_than_zero' using errcode = '23514'; end if;
  if v_sum > (case p_side when 'buyer' then t.buyer_due_paise else t.seller_due_paise end) then raise exception 'more_than_due' using errcode = '23514'; end if;
  select c.paid_paise, c.total_paise into v_paid, v_total from public.commissions c where c.deal_id = p_deal;
  if p_side = 'buyer' and coalesce(v_paid, 0) > coalesce(private.commission_payable_paise(v_total, v_sum, t.buyer_due_paise), 0) then raise exception 'commission_already_paid' using errcode = '23514'; end if;
  insert into public.deal_receipts (tenant_id, deal_id, side, amount_paise, received_on, recorded_by_membership_id) values (p_tenant, p_deal, p_side, p_amount_paise, p_received_on, private.my_membership(p_tenant));
  perform private.refresh_commission(p_deal);
  perform private.audit(p_tenant, 'receipt', 'deals', p_deal);
end $$;

-- Pays exactly what is due now. The amount shown is sent back so that a stale screen cannot pay a different sum.
create function public.pay_commission(p_tenant uuid, p_commission uuid, p_expected_paise bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.commissions; v_due bigint;
begin
  perform private.require_role(p_tenant, 'owner');
  select * into c from public.commissions where id = p_commission and tenant_id = p_tenant;
  if c.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  perform 1 from public.deals where id = c.deal_id for update;
  select * into c from public.commissions where id = p_commission for update;
  v_due := c.payable_paise - c.paid_paise;
  if c.status <> 'payable' or v_due <= 0 then raise exception 'nothing_payable' using errcode = '23514'; end if;
  if v_due <> p_expected_paise then raise exception 'amount_changed' using errcode = '23514'; end if;
  insert into public.commission_payments (tenant_id, commission_id, amount_paise) values (p_tenant, p_commission, v_due);
  update public.commissions set paid_paise = paid_paise + v_due, paid_at = now() where id = p_commission;
  perform private.refresh_commission(c.deal_id);
  perform private.audit(p_tenant, 'pay', 'commissions', p_commission);
  perform private.alert(p_tenant, 'commission_paid', p_commission || ':' || c.payable_paise, c.membership_id);
end $$;

create function public.cancel_deal(p_tenant uuid, p_deal uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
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
  update public.plots set status = 'paused' where id = d.plot_id;
  update public.leads set stage = 'negotiating' where id = d.lead_id and stage = 'won'
    and not exists (select 1 from public.deals o where o.lead_id = d.lead_id and o.status = 'active');
  perform private.lead_event(p_tenant, d.lead_id, 'deal_cancelled', jsonb_build_object('deal', p_deal));
  perform private.audit(p_tenant, 'cancel', 'deals', p_deal, jsonb_build_object('reason', left(p_reason, 300)));
end $$;

-- ---------------------------------------------------------------- scheduled work. Safe to run twice: alerts carry a key.
create function private.raise_due_alerts() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.alert(l.tenant_id, 'lead_stale', l.id || ':' || l.last_activity_at, null, l.id, null, l.owner_membership_id)
    from public.leads l join public.memberships m on m.id = l.owner_membership_id and m.role = 'agent'
    where l.brought_by_membership_id is distinct from l.owner_membership_id and l.last_activity_at < now() - interval '24 hours'
      and l.stage not in ('won', 'lost') and not private.lead_is_busy(l.id);
  perform private.alert(l.tenant_id, 'claim_expiring', l.id || ':' || l.claim_expires_at, l.owner_membership_id, l.id)
    from public.leads l where l.owner_membership_id is not null and l.claim_expires_at between now() and now() + interval '5 days' and l.stage not in ('won', 'lost');
end $$;

select cron.schedule('lapse-claims', '7 * * * *', 'select private.lapse_claims()');
select cron.schedule('due-alerts', '*/15 * * * *', 'select private.raise_due_alerts()');

-- ---------------------------------------------------------------- grants
revoke execute on all functions in schema private from public, anon;
revoke execute on all functions in schema public from public;
grant execute on function
  public.tenant_time_zone(uuid), public.record_plot_check(uuid, uuid, text, text, text, date), public.plot_missing(uuid, uuid), public.publish_plot(uuid, uuid), public.set_plot_status(uuid, uuid, public.plot_status),
  public.register_lead(uuid, text, text, public.lead_source, uuid, uuid, text), public.assign_lead(uuid, uuid, uuid, text), public.extend_claim(uuid, uuid, integer),
  public.update_lead(uuid, uuid, public.lead_stage, timestamptz, text), public.reveal_phone(uuid, uuid, text), public.link_leads(uuid, uuid, text, text),
  public.open_dispute(uuid, uuid, text), public.resolve_dispute(uuid, uuid, text), public.read_alert(uuid, uuid),
  public.create_visit(uuid, uuid, date, uuid, public.visit_mode, uuid[]), public.reschedule_visit(uuid, uuid, date, uuid, uuid[]), public.issue_visit_link(uuid, uuid, text, text),
  public.start_visit(uuid, uuid), public.check_in(uuid, uuid, uuid, double precision, double precision, real), public.override_check_in(uuid, uuid, uuid, text),
  public.save_live_point(uuid, uuid, double precision, double precision, real), public.complete_visit(uuid, uuid), public.close_visit(uuid, uuid, public.visit_status, text),
  public.create_deal(uuid, uuid, uuid, bigint, uuid, text), public.set_deal_share(uuid, uuid, integer), public.record_receipt(uuid, uuid, text, bigint, date),
  public.pay_commission(uuid, uuid, bigint), public.cancel_deal(uuid, uuid, text)
  to authenticated;
grant execute on all functions in schema public, private to service_role;
