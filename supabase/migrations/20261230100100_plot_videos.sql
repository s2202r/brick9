-- Videos a broker has already put on YouTube or Instagram. Only the kind and the video's own code are kept, never a web address from outside.
create table public.plot_videos (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null,
  plot_id uuid not null,
  kind text not null check (kind in ('youtube', 'short', 'reel')),
  code text not null,
  created_at timestamptz not null default clock_timestamp(),
  check (case kind when 'reel' then code ~ '^[A-Za-z0-9_-]{5,40}$' else code ~ '^[A-Za-z0-9_-]{11}$' end),
  unique (plot_id, code),
  foreign key (tenant_id, plot_id) references public.plots (tenant_id, id) on delete restrict
);
create index on public.plot_videos (tenant_id);
alter table public.plot_videos enable row level security;
revoke all on public.plot_videos from anon, authenticated;
grant select, delete on public.plot_videos to authenticated;
grant insert (tenant_id, plot_id, kind, code) on public.plot_videos to authenticated;
create policy read on public.plot_videos for select to authenticated using (exists (select 1 from public.plots p where p.id = plot_id and p.tenant_id = plot_videos.tenant_id));
create policy staff_insert on public.plot_videos for insert to authenticated with check (private.has_role(tenant_id, 'owner', 'manager'));
create policy staff_delete on public.plot_videos for delete to authenticated using (private.has_role(tenant_id, 'owner', 'manager'));
create trigger a_refuse_suspended before insert or update or delete on public.plot_videos for each row execute function private.refuse_suspended();

create function private.limit_plot_videos() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- This runs before the policy, so it must not tell an outsider how many videos a plot has.
  if auth.uid() is not null and not private.has_role(new.tenant_id, 'owner', 'manager') then raise insufficient_privilege; end if;
  -- One at a time for each plot, so two phones cannot pass the limit together.
  perform pg_advisory_xact_lock(hashtextextended('plot_videos:' || new.plot_id, 0));
  if (select count(*) from public.plot_videos v where v.tenant_id = new.tenant_id and v.plot_id = new.plot_id) >= 6 then raise exception 'too_many_videos'; end if;
  return new;
end $$;
create trigger b_limit before insert on public.plot_videos for each row execute function private.limit_plot_videos();

create function private.plot_video_list(p_plot uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind', v.kind, 'code', v.code) order by v.created_at, v.id), '[]') from public.plot_videos v where v.plot_id = p_plot;
$$;
revoke all on function private.limit_plot_videos(), private.plot_video_list(uuid) from public, anon, authenticated;

-- The same as before, with the videos added.
create or replace function public.public_plot(p_tenant uuid, p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select private.public_plot(p) || jsonb_build_object(
    'description', p.description, 'landUse', p.land_use, 'insideMunicipal', p.inside_municipal, 'reraProject', p.rera_project_number,
    'photos', private.photo_ids(p.id), 'videos', private.plot_video_list(p.id),
    -- The older of the two dates, so the page never claims a fresher check than was made.
    'checkedOn', (select min(k.checked_on) from public.plot_checks k where k.plot_id = p.id and k.kind in ('layout_approval', 'title')),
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
