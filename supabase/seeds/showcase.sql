-- SAMPLE. One listing of every kind for the first sample dealer, to look at the design. None of them exists.
-- Not part of a reset, because the tests count the plots in sample.sql. Run it by hand on a local or test database only; a second run changes nothing.
begin;
do $$
declare
  t constant uuid := '50000000-0000-4000-8000-00000000000a';
  who constant uuid := '40000000-0000-4000-8000-000000000011';
  gaj constant uuid := '20000000-0000-4000-8000-000000000001';
  sqft constant uuid := '20000000-0000-4000-8000-000000000002';
  a1 constant uuid := '10000000-0000-4000-8000-000000000011';
  a2 constant uuid := '10000000-0000-4000-8000-000000000012';
  a3 constant uuid := '10000000-0000-4000-8000-000000000013';
  note constant text := 'SAMPLE: yeh property asli nahi hai.';
  greens uuid; heights uuid; made uuid[]; one uuid; entry uuid;
begin
  if exists (select 1 from public.plots where tenant_id = t and property_type = 'project') then return; end if;
  insert into public.plots (tenant_id, location_id, property_type, name, developer, stage, unit_types, size_entered, size_unit_id, asking_paise, price_to_paise, unit_count, launch_on, possession_on, road_width_m, land_use, inside_municipal, rera_not_needed_reason, description)
    values (t, a1, 'project', 'Namuna Greens', 'Sample Developers', 'new_launch', '{villa,apartment,shop}', 12000, gaj, 420000000, 1850000000, 140, current_date - 20, current_date + 700, 12.19, 'residential', true, 'SAMPLE', note) returning id into greens;
  insert into public.plots (tenant_id, location_id, property_type, name, developer, stage, unit_types, size_entered, size_unit_id, unit_count, launch_on, road_width_m, land_use, inside_municipal, rera_not_needed_reason, description)
    values (t, a3, 'project', 'Udaharan Heights', 'Sample Developers', 'coming_soon', '{apartment}', 6500, gaj, 96, current_date + 60, 9.14, 'residential', true, 'SAMPLE', note) returning id into heights;
  with units as (
    insert into public.plots (tenant_id, location_id, property_type, project_id, size_entered, size_unit_id, asking_paise, bedrooms, bathrooms, floor_no, floors, parking, furnishing, built_sqm, front_m, depth_m, road_width_m, facing, land_use, inside_municipal, rera_not_needed_reason, description) values
      (t, a1, 'villa', greens, 240, gaj, 1650000000, 4, 4, null, 2, 2, 'semi', 297.3, 12.19, 16.46, 9.14, 'east', 'residential', true, 'SAMPLE', note),
      (t, a1, 'apartment', greens, 1180, sqft, 640000000, 3, 2, 5, 9, 1, 'unfurnished', 139.4, null, null, 9.14, 'north_east', 'residential', true, 'SAMPLE', note),
      (t, a2, 'house', null, 150, gaj, 780000000, 3, 3, null, 2, 1, 'semi', 185.8, 9.14, 13.72, 6.10, 'north', 'residential', true, 'SAMPLE', note),
      (t, a1, 'shop', null, 320, sqft, 385000000, null, 1, 0, 2, null, 'unfurnished', null, null, null, 18.29, 'west', 'commercial', true, 'SAMPLE', note),
      (t, a3, 'warehouse', null, 1100, gaj, 2450000000, null, 2, null, 1, 6, null, 743.2, 24.38, 37.80, 12.19, 'south', 'commercial', false, 'SAMPLE', note)
    returning id) select array_agg(id) into made from units;
  made := made || greens || heights;
  insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on)
    select t, p, k, 'SAMPLE', 'sample', who, current_date - 5 from unnest(made) p, unnest(array['layout_approval', 'building_approval', 'title']) k
    where k = any (select unnest(private.paper_kinds(property_type, for_rent)) from public.plots where id = p);
  foreach one in array made loop
    update public.plots set status = 'published', published_at = now() - make_interval(mins => array_position(made, one) * 7) where id = one;
    insert into public.credit_ledger (tenant_id, kind, delta, plot_id, note) values (t, 'opening', 0, one, 'SAMPLE') returning id into entry;
    insert into public.listing_periods (tenant_id, plot_id, ledger_id, starts_at, ends_at, location_id, size_sqm) select t, id, entry, now(), now() + interval '30 days', location_id, size_sqm from public.plots where id = one;
  end loop;
  insert into public.care_services (tenant_id, kind, name, detail, price_paise, months) values
    (t, 'check', 'SAMPLE: Plot ki jaanch', 'Ek visit, aath sawaalon ke jawab, chaar konon ki photo.', 250000, null),
    (t, 'caretaker', 'SAMPLE: Caretaker', 'Wahin rehta hai ya roz aata hai.', 900000, 1),
    (t, 'care', 'SAMPLE: Har mahine dekhbhal', 'Har mahine ek visit, pichhli photo ke saath.', 100000, 1),
    (t, 'work', 'SAMPLE: Tarbandi aur safai', 'Zameen saaf karna, taar lagana, naam ka board.', null, null);
  -- SAMPLE: the same business also designs homes, so that this side has something to show.
  insert into public.tenant_trades (tenant_id, trade_id, shown) select t, id, true from public.trades where slug in ('interior-designer', 'building-contractor');
  insert into public.offerings (tenant_id, trade_id, name, detail, price_paise, price_unit) select t, d.id, v.name, v.detail, v.price, v.per from (values
    ('interior-designer', 'SAMPLE: Modular kitchen', 'Design, material aur lagana. Chimney alag.', 145000::bigint, 'sqft'), ('interior-designer', 'SAMPLE: Poore ghar ka design', '3D drawing aur material ki list.', 2500000, 'room'),
    ('interior-designer', 'SAMPLE: Salaah', 'Ek ghante ki visit.', 150000, 'visit'), ('building-contractor', 'SAMPLE: Ghar banana, material ke saath', 'Neev se finishing tak.', 185000, 'sqft'), ('building-contractor', 'SAMPLE: Marammat', '', null, 'job')) v (slug, name, detail, price, per) join public.trades d on d.slug = v.slug;
  for one in select trade_id from public.tenant_trades where tenant_id = t loop
    insert into public.credit_ledger (tenant_id, kind, delta, trade_id, note) values (t, 'trade', 0, one, 'SAMPLE') returning id into entry;
    insert into public.trade_periods (tenant_id, trade_id, ledger_id, starts_at, ends_at) values (t, one, entry, now(), now() + interval '30 days');
  end loop;
end $$;
-- SAMPLE. Two properties to rent, added on their own so that a database with the listings above gets them too.
do $$
declare t constant uuid := '50000000-0000-4000-8000-00000000000a'; made uuid[]; one uuid; entry uuid;
begin
  if exists (select 1 from public.plots where tenant_id = t and for_rent) then return; end if;
  with units as (
    insert into public.plots (tenant_id, location_id, property_type, for_rent, size_entered, size_unit_id, asking_paise, deposit_paise, maintenance_paise, min_months, possession_on, bedrooms, bathrooms, floor_no, floors, parking, furnishing, road_width_m, facing, land_use, description) values
      (t, '10000000-0000-4000-8000-000000000011', 'apartment', true, 950, '20000000-0000-4000-8000-000000000002', 1800000, 3600000, 150000, 11, current_date + 15, 2, 2, 3, 5, 1, 'semi', 9.14, 'east', 'residential', 'SAMPLE: yeh property asli nahi hai.'),
      (t, '10000000-0000-4000-8000-000000000012', 'shop', true, 260, '20000000-0000-4000-8000-000000000002', 2200000, 6600000, null, 12, null, null, 1, 0, 2, null, 'unfurnished', 18.29, 'north', 'commercial', 'SAMPLE: yeh property asli nahi hai.')
    returning id) select array_agg(id) into made from units;
  insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on) select t, p, 'title', 'SAMPLE', 'sample', '40000000-0000-4000-8000-000000000011', current_date - 5 from unnest(made) p;
  foreach one in array made loop
    update public.plots set status = 'published', published_at = now() where id = one;
    insert into public.credit_ledger (tenant_id, kind, delta, plot_id, note) values (t, 'opening', 0, one, 'SAMPLE') returning id into entry;
    insert into public.listing_periods (tenant_id, plot_id, ledger_id, starts_at, ends_at, location_id, size_sqm) select t, id, entry, now(), now() + interval '30 days', location_id, size_sqm from public.plots where id = one;
  end loop;
end $$;
commit;
