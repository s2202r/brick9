-- The platform's website lists dealers by state, district, city and area, with their live properties. "Verified" is said only about what the platform admin has seen.
alter table public.tenants add column in_directory boolean not null default true,
  add column verified_checks text[] not null default '{}' check (verified_checks <@ array['identity', 'business', 'address', 'rera']),
  add column verified_on date, add constraint verified_has_reason check ((verified_on is null) = (cardinality(verified_checks) = 0));
grant update (in_directory) on public.tenants to authenticated;
create index locations_name_start on public.locations (lower(name_en) text_pattern_ops) where approval = 'approved' and is_active;
create index locations_name_hi_start on public.locations (name_hi text_pattern_ops) where approval = 'approved' and is_active;

create function private.rera_valid(p_tenant uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.tenant_rera_registrations r where r.tenant_id = p_tenant and (r.valid_until is null or r.valid_until >= (private.local_now(p_tenant))::date));
$$;
/* What still holds today: a RERA number that has run out no longer counts. */
create function private.live_checks(t public.tenants) returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(k order by k), '{}') from unnest(t.verified_checks) k
  where k <> 'rera' or private.rera_valid(t.id);
$$;
/* An empty list takes the mark away. The RERA number must be on file and valid. */
create function public.verify_tenant(p_tenant uuid, p_checks text[]) returns void language plpgsql security definer set search_path = '' as $$
declare v_checks text[] := array(select distinct c from unnest(p_checks) c order by c);
begin
  perform private.require_platform_admin();
  if not v_checks <@ array['identity', 'business', 'address', 'rera'] then raise exception 'bad_value' using errcode = '22023'; end if;
  if 'rera' = any (v_checks) and not private.rera_valid(p_tenant) then raise exception 'rera_missing' using errcode = '23514'; end if;
  update public.tenants set verified_checks = v_checks, verified_on = case when cardinality(v_checks) > 0 then (private.local_now(p_tenant))::date end where id = p_tenant;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.audit(p_tenant, 'verify', 'tenants', p_tenant, jsonb_build_object('checks', v_checks));
end $$;

/* What the admin compares with the papers. The broker's own website shows all of it. */
create function public.admin_verification(p_tenant uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return (select jsonb_build_object('checks', private.live_checks(t), 'on', t.verified_on, 'listed', t.in_directory, 'legalName', s.legal_name, 'address', s.address,
      'rera', (select coalesce(jsonb_agg(jsonb_build_object('number', r.number, 'state', l.name_en, 'until', r.valid_until) order by l.name_en), '[]') from public.tenant_rera_registrations r join public.locations l on l.id = r.state_id where r.tenant_id = t.id))
    from public.tenants t join public.tenant_settings s on s.tenant_id = t.id where t.id = p_tenant);
end $$;

/* What was checked belongs to the name and number that were seen. Another name or number has to be looked at again. */
create function private.name_unverifies() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.name <> old.name then new.verified_checks := '{}'; new.verified_on := null; end if;
  return new;
end $$;
create trigger name_unverifies before update of name on public.tenants for each row execute function private.name_unverifies();
create function private.rera_unverifies() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.number = old.number and new.state_id = old.state_id then return null; end if;
  update public.tenants t set verified_checks = array_remove(t.verified_checks, 'rera'), verified_on = case when cardinality(array_remove(t.verified_checks, 'rera')) > 0 then t.verified_on end
    where t.id = case when tg_op = 'DELETE' then old.tenant_id else new.tenant_id end and 'rera' = any (t.verified_checks);
  return null;
end $$;
create trigger rera_unverifies after insert or update or delete on public.tenant_rera_registrations for each row execute function private.rera_unverifies();

-- Who is listed: not switched off, not suspended, and with a live property or a verification, so that empty sign-ups stay out.
create function private.listed_tenants(p_samples boolean) returns setof public.tenants language sql stable security definer set search_path = '' as $$
  select * from public.tenants t where t.in_directory and t.status <> 'suspended' and (p_samples or not t.is_sample)
    and (t.verified_on is not null or exists (select 1 from public.plots p where p.tenant_id = t.id and p.status = 'published'));
$$;
/* Every place a listed dealer works in, and every place above it. */
create function private.dealer_places(p_samples boolean) returns table (tenant_id uuid, location_id uuid) language sql stable security definer set search_path = '' as $$
  with recursive up as (
    select tl.tenant_id, l.id from private.listed_tenants(p_samples) t join public.tenant_locations tl on tl.tenant_id = t.id join public.locations l on l.id = tl.location_id where l.approval = 'approved' and l.is_active
    union
    -- One look-up for each step. A join would read the whole table of places.
    select up.tenant_id, (select l.parent_id from public.locations l where l.id = up.id) from up where up.id is not null
  ) select up.tenant_id, up.id from up where up.id is not null;
$$;
create function private.place_chain(p_location uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('name_en', l.name_en, 'name_hi', l.name_hi, 'slug', l.slug, 'level', l.level) order by x.depth desc), '[]')
  from private.location_path(p_location) x join public.locations l on l.id = x.id where l.level <> 'country';
$$;

/* One place, by its slugs from the state down; none means the whole country. Null when there is no such place.
   With no dealer in the place itself, the nearest place above it that has one is shown, and "shown" says which. */
create function public.public_directory(p_path text[], p_samples boolean) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_place uuid; v_slug text;
begin
  select l.id into v_place from public.locations l where l.level = 'country' and l.is_active order by l.created_at limit 1;
  foreach v_slug in array p_path loop
    select l.id into v_place from public.locations l where l.parent_id = v_place and l.slug = v_slug and l.approval = 'approved' and l.is_active;
    if v_place is null then return null; end if;
  end loop;
  return (with recursive served as materialized (select * from private.dealer_places(p_samples)),
    shown as materialized (select x.id from private.location_path(v_place) x where x.level <> 'country' or cardinality(p_path) = 0 order by exists (select 1 from served s where s.location_id = x.id) desc, x.depth limit 1),
    dealers as materialized (select t.* from private.listed_tenants(p_samples) t join served s on s.tenant_id = t.id where s.location_id = (select id from shown)),
    live as materialized (select p.* from public.plots p join dealers d on d.id = p.tenant_id where p.status = 'published'),
    up as (select distinct v.location_id as start, v.location_id as id from live v union select up.start, (select l.parent_id from public.locations l where l.id = up.id) from up where up.id is not null),
    here as materialized (select v.id from live v join up on up.start = v.location_id and up.id = (select id from shown))
    select jsonb_build_object('path', private.place_chain(v_place), 'shown', private.place_chain((select id from shown)),
      'children', (select coalesce(jsonb_agg(jsonb_build_object('name_en', l.name_en, 'name_hi', l.name_hi, 'slug', l.slug, 'dealers', c.n) order by l.name_en), '[]')
        from (select s.location_id, count(*) as n from served s group by 1) c join public.locations l on l.id = c.location_id where l.parent_id = v_place),
      'dealers', (select coalesce(jsonb_agg(x.j order by x.verified desc, x.n desc, x.name), '[]') from (
        select d.name, cardinality(private.live_checks(d)) > 0 as verified, n.n, jsonb_build_object('name', d.name, 'host', h.host, 'logo', d.logo_path is not null, 'version', extract(epoch from d.updated_at)::bigint, 'accent', d.accent, 'live', n.n,
          'verifiedOn', d.verified_on, 'checks', to_jsonb(private.live_checks(d)),
          'places', (select coalesce(jsonb_agg(jsonb_build_object('name_en', q.name_en, 'name_hi', q.name_hi) order by q.level, q.name_en), '[]') from (
            select l.name_en, l.name_hi, l.level from public.tenant_locations tl join public.locations l on l.id = tl.location_id where tl.tenant_id = d.id and l.level = 'city' and l.approval = 'approved' order by l.name_en limit 4) q)) as j
        from dealers d
          join lateral (select m.hostname as host from public.tenant_domains m where m.tenant_id = d.id and m.status = 'live' and m.moved_to is null order by m.error_code is null desc, m.is_primary desc, m.kind desc limit 1) h on true
          cross join lateral (select count(*) as n from live v join here on here.id = v.id where v.tenant_id = d.id) n
        order by verified desc, n.n desc, d.name limit 200) x),
      'plots', (select coalesce(jsonb_agg(x.j order by x.published_at desc), '[]') from (
        select p.published_at, private.public_plot(p) - 'lat' - 'lng' || jsonb_build_object('dealer', jsonb_build_object('name', d.name, 'host', h.host, 'verified', cardinality(private.live_checks(d)) > 0)) as j
        from public.plots p join here on here.id = p.id join dealers d on d.id = p.tenant_id
          join lateral (select m.hostname as host from public.tenant_domains m where m.tenant_id = d.id and m.status = 'live' and m.moved_to is null order by m.error_code is null desc, m.is_primary desc, m.kind desc limit 1) h on true
        order by p.published_at desc limit 300) x)));
end $$;

/* Places and dealers whose name starts like this. Places with a dealer come first. */
create function public.public_dealer_search(p_text text, p_samples boolean) returns jsonb language sql stable security definer set search_path = '' as $$
  -- A range and not "like", so that the index is used although the text is only known when it runs.
  with q as materialized (select lower(btrim(p_text)) as t),
    served as materialized (select s.location_id, count(*) as n from private.dealer_places(p_samples) s group by 1),
    named as materialized (select l.id from q, public.locations l where length(q.t) >= 2 and l.approval = 'approved' and l.is_active and lower(l.name_en) ~>=~ q.t and lower(l.name_en) ~<~ (q.t || chr(65535))
      union select l.id from q, public.locations l where length(q.t) >= 2 and l.approval = 'approved' and l.is_active and l.name_hi ~>=~ q.t and l.name_hi ~<~ (q.t || chr(65535))),
    found as (select l.id, l.level, l.name_en, coalesce(s.n, 0) as n from named x join public.locations l on l.id = x.id left join served s on s.location_id = l.id
      where l.level <> 'country' order by (s.n is null), l.level, lower(l.name_en) = (select t from q) desc, l.name_en limit 12)
  select jsonb_build_object(
    'places', (select coalesce(jsonb_agg(jsonb_build_object('path', private.place_chain(f.id), 'dealers', f.n) order by f.n = 0, f.level, lower(f.name_en) = lower(btrim(p_text)) desc, f.name_en), '[]') from found f),
    'dealers', (select coalesce(jsonb_agg(jsonb_build_object('name', x.name, 'host', x.host, 'verified', x.v) order by x.v desc, x.name), '[]') from (
      select t.name, cardinality(private.live_checks(t)) > 0 as v, (select m.hostname from public.tenant_domains m where m.tenant_id = t.id and m.status = 'live' and m.moved_to is null order by m.error_code is null desc, m.is_primary desc, m.kind desc limit 1) as host
      from private.listed_tenants(p_samples) t where length((select q.t from q)) >= 2 and position((select q.t from q) in lower(t.name)) > 0 order by v desc, t.name limit 10) x where x.host is not null));
$$;

revoke all on function public.verify_tenant(uuid, text[]), public.admin_verification(uuid), public.public_directory(text[], boolean), public.public_dealer_search(text, boolean), private.rera_valid(uuid), private.live_checks(public.tenants), private.name_unverifies(), private.rera_unverifies(), private.listed_tenants(boolean), private.dealer_places(boolean), private.place_chain(uuid) from public, anon, authenticated;
grant execute on function public.verify_tenant(uuid, text[]), public.admin_verification(uuid) to authenticated;
grant execute on function public.verify_tenant(uuid, text[]), public.public_directory(text[], boolean), public.public_dealer_search(text, boolean) to service_role;
