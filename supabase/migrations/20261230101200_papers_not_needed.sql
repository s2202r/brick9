-- An owner may publish without a paper by saying so. The public page then says that this broker did not check it: a buyer is never told of a check that was not made.
alter table public.plot_checks add column not_needed boolean not null default false;

create function public.skip_plot_paper(p_tenant uuid, p_plot uuid, p_kind text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  if not exists (select 1 from public.plots p where p.id = p_plot and p.tenant_id = p_tenant and p_kind = any (private.paper_kinds(p.property_type))) then raise exception 'not_allowed' using errcode = '42501'; end if;
  -- A paper that was already checked stays checked.
  insert into public.plot_checks (tenant_id, plot_id, kind, checked_by, checked_on, not_needed) values (p_tenant, p_plot, p_kind, (select auth.uid()), (private.local_now(p_tenant))::date, true)
    on conflict (plot_id, kind) do update set not_needed = true, checked_by = excluded.checked_by, checked_on = excluded.checked_on where public.plot_checks.document_path is null;
  perform private.audit(p_tenant, 'skip_check', 'plots', p_plot, jsonb_build_object('kind', p_kind));
end $$;
revoke all on function public.skip_plot_paper(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.skip_plot_paper(uuid, uuid, text) to authenticated;

-- A document put on file later makes it a checked paper again.
create function private.paper_arrived() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.document_path is not null then new.not_needed := false; end if;
  return new;
end $$;
create trigger paper_arrived before insert or update on public.plot_checks for each row execute function private.paper_arrived();

create or replace function private.plot_gaps(p_plot uuid) returns text[] language sql stable security definer set search_path = '' as $$
  select array(select k from unnest(private.paper_kinds(v.property_type)) with ordinality x(k, n)
      where not exists (select 1 from public.plot_checks c where c.plot_id = v.id and c.kind = x.k and (c.document_path is not null or c.not_needed)) order by n)
    || array_remove(array[
      case when v.land_use is null then 'land_use' end,
      case when v.inside_municipal is null then 'municipal' end,
      case when coalesce(btrim(v.rera_project_number), '') = '' and coalesce(btrim(v.rera_not_needed_reason), '') = '' then 'rera' end], null)
    from public.plots v where v.id = p_plot;
$$;

create or replace function private.checked_on(p public.plots) returns date language sql stable security definer set search_path = '' as $$
  -- The older of the dates, so the page never claims a fresher check than was made. Papers nobody looked at have no date.
  select min(k.checked_on) from public.plot_checks k where k.plot_id = p.id and k.document_path is not null and not k.not_needed and k.kind = any (private.paper_kinds(p.property_type));
$$;

create or replace function public.public_plot(p_tenant uuid, p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select private.public_plot(p) || jsonb_build_object(
    'description', p.description, 'landUse', p.land_use, 'insideMunicipal', p.inside_municipal, 'reraProject', p.rera_project_number,
    'photos', private.photo_ids(p.id), 'videos', private.plot_video_list(p.id),
    'checkedOn', private.checked_on(p),
    'papers', (select coalesce(jsonb_agg(k.kind order by k.kind), '[]') from public.plot_checks k where k.plot_id = p.id and k.document_path is not null and not k.not_needed and k.kind = any (private.paper_kinds(p.property_type))),
    'state', (select jsonb_build_object('id', s.id, 'name_en', s.name_en, 'name_hi', s.name_hi) from private.location_path(p.location_id) x join public.locations s on s.id = x.id where x.level = 'state'),
    'reraNumber', (select r.number from public.tenant_rera_registrations r join private.location_path(p.location_id) x on x.id = r.state_id
      where r.tenant_id = p_tenant and x.level = 'state' and (r.valid_until is null or r.valid_until >= (private.local_now(p_tenant))::date)),
    'today', (private.local_now(p_tenant))::date,
    -- Only this plot's own state and district, and only rules somebody has checked.
    'rules', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'locationId', r.location_id, 'ruleType', r.rule_type, 'buyerScope', r.buyer_scope, 'landUses', r.land_uses, 'municipal', r.municipal,
        'maxSqm', r.max_sqm, 'wording', r.wording, 'wordingEn', r.wording_en, 'wordingHi', r.wording_hi, 'sourceUrl', r.source_url, 'effectiveFrom', r.effective_from, 'effectiveTo', r.effective_to,
        'lastChecked', r.last_checked, 'isActive', r.is_active) order by r.rule_type, r.created_at), '[]')
      from public.state_rules r join private.location_path(p.location_id) x on x.id = r.location_id where r.is_active and r.last_checked is not null))
  from public.plots p where p.tenant_id = p_tenant and p.code = lower(p_code) and p.status = 'published';
$$;
