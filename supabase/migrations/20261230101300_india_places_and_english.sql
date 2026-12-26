-- English is the first language now. What somebody chose stays chosen.
alter table public.push_subscriptions alter column lang set default 'en';
alter table public.tenants alter column languages set default '{en}';
alter table public.tenant_settings alter column headline_template set default '[Your property in {city}: ]see it before you buy it';
update public.tenant_settings set headline_template = default where headline_template = '[{city} mein ]apni property, dekh kar lijiye';
-- A buyer who never chose a language gets messages in English too.
do $$
declare v text := pg_get_functiondef('public.claim_messages(text[], integer)'::regprocedure);
begin
  if position('coalesce(l.lang, ''hi-Latn'')' in v) = 0 then raise exception 'claim_messages has changed'; end if;
  execute replace(v, 'coalesce(l.lang, ''hi-Latn'')', 'coalesce(l.lang, ''en'')');
end $$;

-- ---------------------------------------------------------------- all states, districts, cities and areas of a country
/* Adds a long list of places at once: [state, district, city, city address, [areas]]. What is there already is kept, with its name and id.
   Only for the database owner (scripts/load-places.mjs): the row triggers would write one audit row per village, so this writes one for all. */
create function private.load_places(p_country_slug text, p_rows jsonb) returns integer language plpgsql security definer set search_path = '' as $$
declare v_n integer; v_all integer := 0; p_country uuid;
begin
  select id into strict p_country from public.locations where level = 'country' and slug = p_country_slug;
  create temp table if not exists new_places (state text, district text, city text, address text, areas jsonb, state_id uuid, district_id uuid, city_id uuid) on commit drop;
  truncate pg_temp.new_places;
  insert into pg_temp.new_places select r ->> 0, r ->> 1, r ->> 2, r ->> 3, r -> 4 from jsonb_array_elements(p_rows) r;
  alter table public.locations disable trigger user;

  insert into public.locations (level, parent_id, name_en, slug) select 'state', p_country, min(n.state), private.slugify(n.state) from pg_temp.new_places n
    group by private.slugify(n.state) on conflict (parent_id, slug) where approval = 'approved' do nothing;
  get diagnostics v_n = row_count; v_all := v_all + v_n;
  update pg_temp.new_places n set state_id = l.id from public.locations l where l.parent_id = p_country and l.approval = 'approved' and l.slug = private.slugify(n.state);

  insert into public.locations (level, parent_id, name_en, slug) select 'district', n.state_id, min(n.district), private.slugify(n.district) from pg_temp.new_places n
    group by n.state_id, private.slugify(n.district) on conflict (parent_id, slug) where approval = 'approved' do nothing;
  get diagnostics v_n = row_count; v_all := v_all + v_n;
  update pg_temp.new_places n set district_id = l.id from public.locations l where l.parent_id = n.state_id and l.approval = 'approved' and l.slug = private.slugify(n.district);

  -- A city somebody added earlier may have another address; its name tells.
  insert into public.locations (level, parent_id, name_en, slug)
    select 'city', n.district_id, n.city, case when exists (select 1 from public.locations o where o.level = 'city' and o.approval = 'approved' and o.slug = n.address) then n.address || '-' || private.slugify(n.district) else n.address end
    from pg_temp.new_places n where not exists (select 1 from public.locations l where l.parent_id = n.district_id and l.approval = 'approved' and lower(l.name_en) = lower(n.city))
    on conflict do nothing;
  get diagnostics v_n = row_count; v_all := v_all + v_n;
  update pg_temp.new_places n set city_id = l.id from public.locations l where l.parent_id = n.district_id and l.approval = 'approved' and lower(l.name_en) = lower(n.city);

  insert into public.locations (level, parent_id, name_en, slug)
    select 'area', n.city_id, min(a), private.slugify(a) from pg_temp.new_places n, jsonb_array_elements_text(n.areas) a
    where n.city_id is not null and private.slugify(a) <> '' group by n.city_id, private.slugify(a) on conflict (parent_id, slug) where approval = 'approved' do nothing;
  get diagnostics v_n = row_count; v_all := v_all + v_n;

  alter table public.locations enable trigger user;
  perform private.audit(null, 'load_places', 'locations', p_country, jsonb_build_object('added', v_all));
  return v_all;
end $$;
revoke all on function private.load_places(text, jsonb) from public, anon, authenticated;
