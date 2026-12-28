-- Every kind of property, projects with their units, and what an agent may do with a draft.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.touched(stmt text) returns bigint language plpgsql as $$ declare n bigint; begin execute stmt; get diagnostics n = row_count; return n; end $$;
create temp table v (k text primary key, id uuid);
grant all on v to authenticated;
create function pg_temp.g(name text) returns uuid language sql as $$ select id from v where k = name $$;
grant execute on all functions in schema pg_temp to authenticated;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set OWNER '''40000000-0000-4000-8000-000000000011'''
\set MANAGER '''40000000-0000-4000-8000-000000000012'''
\set AGENT '''40000000-0000-4000-8000-000000000013'''
\set OTHER '''40000000-0000-4000-8000-000000000021'''
\set AREA '''10000000-0000-4000-8000-000000000012'''
\set BAREA '''10000000-0000-4000-8000-000000000111'''
\set GAJ '''20000000-0000-4000-8000-000000000001'''
\set SQFT '''20000000-0000-4000-8000-000000000002'''

-- ------------------------------------------------ an agent's own draft
select pg_temp.login(:AGENT);
select lives_ok(format('insert into public.plots (tenant_id, location_id, property_type, name, stage, size_entered, size_unit_id) values (%L, %L, ''project'', ''Test Greens'', ''coming_soon'', 5000, %L)', :T, :AREA, :GAJ), 'an agent drafts a coming-soon project without a price');
insert into v select 'project', id from public.plots where name = 'Test Greens';
select lives_ok(format('insert into public.plots (tenant_id, location_id, property_type, project_id, size_entered, size_unit_id, asking_paise, bedrooms) values (%L, %L, ''villa'', %L, 240, %L, 1650000000, 4)', :T, :AREA, pg_temp.g('project'), :GAJ), 'and a villa inside it');
insert into v select 'villa', id from public.plots where project_id = pg_temp.g('project');
select is((select price_paise from public.plots where id = pg_temp.g('villa')), 1650000000::bigint, 'a villa has its whole price, not a rate');
select is((select created_by from public.plots where id = pg_temp.g('villa')), :AGENT::uuid, 'the database writes down who added it');
select is((select status::text from public.plots where id = pg_temp.g('villa')), 'draft', 'as a draft');
select throws_ok(format('insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise, created_by) values (%L, %L, 100, %L, 100, %L)', :T, :AREA, :GAJ, :OWNER), '42501', null, 'nobody says who they are');
select throws_ok(format('insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise, status) values (%L, %L, 100, %L, 100, ''published'')', :T, :AREA, :GAJ), '42501', null, 'or that it is live');
select throws_ok(format('insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise) values (%L, %L, 1000, %L, 100)', :B, :BAREA, :SQFT), '42501', null, 'or that it belongs to another dealer');
select is(pg_temp.touched(format('update public.plots set asking_paise = 1700000000 where id = %L', pg_temp.g('villa'))), 1::bigint, 'the agent corrects their own draft');
select lives_ok(format('insert into public.plot_locations (tenant_id, plot_id, lat, lng) values (%L, %L, 30.37, 77.93)', :T, pg_temp.g('villa')), 'and marks its place');
select throws_ok(format('insert into public.plot_private (tenant_id, plot_id, seller_name) values (%L, %L, ''X'')', :T, pg_temp.g('villa')), '42501', null, 'but never the seller');
select throws_ok(format('insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on) values (%L, %L, ''title'', ''x'', ''x'', %L, current_date)', :T, pg_temp.g('villa'), :AGENT), '42501', null, 'or a paper as checked');
select throws_ok(format('select public.publish_plot(%L, %L)', :T, pg_temp.g('villa')), '42501', null, 'and cannot publish');
select is(pg_temp.touched(format('update public.plots set description = ''x'' where tenant_id = %L and status = ''published''', :T)), 0::bigint, 'a live listing is out of reach');
reset role;
select pg_temp.login(:MANAGER);
insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise) values (:T, :AREA, 77, :GAJ, 100);
insert into v select 'managers', id from public.plots where size_entered = 77;
select is((select count(*) from public.plots where id = pg_temp.g('villa')), 1::bigint, 'the manager sees the agent''s draft');
select lives_ok(format('update public.plots set description = ''Checked by the manager'' where id = %L', pg_temp.g('villa')), 'and may finish it');
reset role;
select pg_temp.login(:AGENT);
select is((select count(*) from public.plots where id = pg_temp.g('managers')), 0::bigint, 'an agent does not see somebody else''s draft');
select throws_ok(format('insert into public.plot_locations (tenant_id, plot_id, lat, lng) values (%L, %L, 30.37, 77.93)', :T, pg_temp.g('managers')), '42501', null, 'or give it a place');
select throws_ok(format('select public.plot_missing(%L, %L)', :T, pg_temp.g('managers')), '42501', 'not_allowed', 'or ask what it still needs');
reset role;
insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on) values (:T, pg_temp.g('villa'), 'title', 'x', 'x', :OWNER, current_date);
select pg_temp.login(:AGENT);
update public.plots set description = 'New words' where id = pg_temp.g('villa');
reset role; select is((select count(*) from public.plot_checks where plot_id = pg_temp.g('villa')), 1::bigint, 'new words leave a checked paper alone');
select pg_temp.login(:AGENT);
update public.plots set size_entered = 250 where id = pg_temp.g('villa');
reset role; select is((select count(*) from public.plot_checks where plot_id = pg_temp.g('villa')), 0::bigint, 'another size needs the papers looked at again');
select pg_temp.login(:OTHER);
select is((select count(*) from public.plots where id = pg_temp.g('villa') and tenant_id = :T and created_by <> :OTHER::uuid), 0::bigint, 'an agent of two dealers does not see a colleague''s draft');
reset role;

-- ------------------------------------------------ what each kind needs
select pg_temp.login(:OWNER);
select throws_ok(format('insert into public.plots (tenant_id, location_id, property_type, size_entered, size_unit_id) values (%L, %L, ''shop'', 300, %L)', :T, :AREA, :SQFT), '23514', 'price_needed', 'a shop needs a price');
select throws_ok(format('insert into public.plots (tenant_id, location_id, size_entered, size_unit_id) values (%L, %L, 300, %L)', :T, :AREA, :SQFT), '23514', 'price_needed', 'a plot needs a rate');
select throws_ok(format('insert into public.plots (tenant_id, location_id, property_type, size_entered, size_unit_id) values (%L, %L, ''project'', 300, %L)', :T, :AREA, :SQFT), '23514', null, 'a project needs a name');
select throws_ok(format('update public.plots set property_type = ''plot'', rate_paise = 100 where id = %L', pg_temp.g('project')), '23514', 'project_has_units', 'a project with units stays a project');
select ok(public.plot_missing(:T, pg_temp.g('villa')) @> array['layout_approval', 'building_approval', 'title'] or public.plot_missing(:T, pg_temp.g('villa')) @> array['building_approval', 'title'], 'a building needs its own approval seen');
select ok(not public.plot_missing(:T, pg_temp.g('managers')) @> array['building_approval'], 'bare land does not');
reset role;
select pg_temp.login(:OTHER);
select throws_ok(format('insert into public.plots (tenant_id, location_id, property_type, project_id, size_entered, size_unit_id, asking_paise) values (%L, %L, ''villa'', %L, 1000, %L, 100000)', :B, :BAREA, pg_temp.g('project'), :SQFT), null, null, 'a unit cannot join another dealer''s project');
reset role;

-- ------------------------------------------------ the website
select is(public.public_plot(:T, (select code from public.plots where id = pg_temp.g('villa'))), null, 'a draft is not on the website');
create function pg_temp.live(p uuid) returns void language plpgsql as $$
begin
  update public.plots set rera_not_needed_reason = 'SAMPLE', land_use = 'residential', inside_municipal = true where id = p;
  insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on)
    select tenant_id, p, k, 'x', 'x', '40000000-0000-4000-8000-000000000011', current_date - 3 from public.plots, unnest(private.paper_kinds(property_type, for_rent)) k where id = p;
  update public.plots set status = 'published', published_at = now() where id = p;
end $$;
select pg_temp.live(pg_temp.g('villa'));
select is(public.public_plot(:T, (select code from public.plots where id = pg_temp.g('villa'))) -> 'project', 'null'::jsonb, 'a draft project''s name stays inside');
select pg_temp.live(pg_temp.g('project'));
select is(public.public_plot(:T, (select code from public.plots where id = pg_temp.g('villa'))) -> 'project' ->> 'name', 'Test Greens', 'a live one is named on its unit');
select is(public.public_plot(:T, (select code from public.plots where id = pg_temp.g('project'))) ->> 'pricePaise', null, 'a project without a price says none');
select is(public.public_plot(:T, (select code from public.plots where id = pg_temp.g('villa'))) ->> 'checkedOn', (current_date - 3)::text, 'the date is when all its papers had been seen');
select throws_ok(format('insert into public.deals (tenant_id, plot_id) values (%L, %L)', :T, pg_temp.g('project')), '23514', 'project_not_sold', 'a whole project is not sold');
select pg_temp.login(:AGENT);
select is(pg_temp.touched(format('update public.plots set asking_paise = 1 where id = %L', pg_temp.g('villa'))), 0::bigint, 'once live, the agent who drafted it cannot change it');
reset role;
select * from finish();
rollback;
