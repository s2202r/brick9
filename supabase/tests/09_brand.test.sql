-- Tab icon and home page photos: whose folder, who may save, and what the public gets.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.pic(folder text, n int) returns text language sql as $$ select folder || '/00000000-0000-4000-8000-00000000000' || n || '.webp' $$;
grant execute on all functions in schema pg_temp to authenticated;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set OWNER '''40000000-0000-4000-8000-000000000011'''
\set MANAGER '''40000000-0000-4000-8000-000000000012'''
\set ADMIN '''40000000-0000-4000-8000-000000000001'''

select is((select array_agg(r || ' ' || p.proname order by 1) from pg_proc p, unnest(array['anon', 'authenticated']) r where p.pronamespace = 'public'::regnamespace and p.proname in ('platform_look', 'save_platform_look') and has_function_privilege(r, p.oid, 'execute')),
  array['authenticated save_platform_look'], 'only the server reads the platform look, and only a signed-in user may try to save it');

select pg_temp.login(:OWNER);
select lives_ok(format('update public.tenants set hero_paths = array[%L, %L], icon_path = %L, scenery = ''photo'' where id = %L', pg_temp.pic(:T, 1), pg_temp.pic(:T, 2), pg_temp.pic(:T, 3), :T), 'an owner saves photos and an icon');
select throws_ok(format('update public.tenants set hero_paths = array[%L] where id = %L', pg_temp.pic(:B, 1), :T), '23514', null, 'but not another dealer''s picture');
select throws_ok(format('update public.tenants set icon_path = %L where id = %L', pg_temp.pic(:B, 1), :T), '23514', null, 'nor as an icon');
select throws_ok(format('update public.tenants set hero_paths = array_fill(%L::text, array[6]) where id = %L', pg_temp.pic(:T, 1), :T), '23514', null, 'five photos are the most');
select throws_ok(format('update public.tenants set hero_paths = array[null]::text[] where id = %L', :T), '23514', null, 'and none may be empty');
select throws_ok('select public.save_platform_look(''#112233'', null, null, ''{}'')', null, null, 'an owner cannot change the platform''s website');
select throws_ok('insert into storage.objects (bucket_id, name) values (''brand'', ''platform/x.webp'')', '42501', null, 'or put a file in its folder');
reset role;
select pg_temp.login(:MANAGER);
update public.tenants set hero_paths = '{}' where id = :T;
reset role;
select is((select cardinality(hero_paths) from public.tenants where id = :T), 2, 'a manager changes nothing');

select pg_temp.login(:OWNER);
select lives_ok(format('update public.tenants set hero_model = ''one'', hero_plots = array[gen_random_uuid()] where id = %L', :T), 'an owner chooses the 3D picture');
select throws_ok(format('update public.tenants set hero_model = ''video'' where id = %L', :T), '23514', null, 'only a kind that exists');
select throws_ok(format('update public.tenants set hero_plots = array_fill(gen_random_uuid(), array[7]) where id = %L', :T), '23514', null, 'and six listings at most');
update public.tenants set hero_model = 'off' where id = :B;
reset role;
select is((select hero_model from public.tenants where id = :B), 'town', 'another dealer''s picture stays');
select pg_temp.login(:MANAGER);
update public.tenants set hero_model = 'off' where id = :T;
reset role;
select is(public.public_site(:T) ->> 'heroModel', 'one', 'a manager does not change it, and the website learns the choice');
select is((public.public_site(:T) ->> 'slides')::int, 2, 'the website learns how many photos there are');
select ok((public.public_site(:T) ->> 'hasIcon')::boolean and public.public_site(:T)::text !~ '\.webp', 'and that there is an icon, but no file name');
select is(array[public.public_brand_image(:T, 'hero-2'), public.public_brand_image(:T, 'icon'), public.public_brand_image(:T, 'hero-3'), public.public_brand_image(:T, 'hero-x')], array[pg_temp.pic(:T, 2), pg_temp.pic(:T, 3), null, null], 'each address leads to its own picture or to nothing');
update public.tenants set scenery = 'hills' where id = :T;
select is((public.public_site(:T) ->> 'slides')::int, 0, 'with a drawn view chosen there are no photos');

select pg_temp.login(:ADMIN);
select lives_ok(format('select public.save_platform_look(''#112233'', %L, null, array[%L])', pg_temp.pic('platform', 1), pg_temp.pic('platform', 2)), 'the admin sets the platform''s look');
select throws_ok(format('select public.save_platform_look(''#112233'', null, null, array[%L])', pg_temp.pic(:T, 1)), '22023', 'bad_value', 'but not with a dealer''s picture');
select throws_ok('select public.save_platform_look(''red;}'', null, null, ''{}'')', '22023', 'bad_value', 'and not with something that is no colour');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''brand'', %L)', pg_temp.pic(:T, 9)), '42501', null, 'the admin puts nothing in a dealer''s folder');
reset role;
select is(public.platform_look() - 'version' - 'scene' - 'tagline' - 'showName', jsonb_build_object('accent', '#112233', 'logo', pg_temp.pic('platform', 1), 'icon', null, 'slides', jsonb_build_array(pg_temp.pic('platform', 2))), 'and the website reads it back');
select is((select count(*)::int from public.audit_log a where a.entity = 'platform_look' and a::text like '%#112233%'), 1, 'the change is in the log');

-- The land and the weather round the town.
select is(public.platform_look() #>> '{scene,home,land}', 'valley', 'until the admin chooses, the platform stands in a valley');
select pg_temp.login(:OWNER);
select lives_ok(format('update public.tenants set hero_land = ''mountains'', hero_weather = ''snow'', head_land = ''desert'', head_weather = ''hot'' where id = %L', :T), 'an owner chooses land and weather');
select throws_ok(format('update public.tenants set hero_land = ''moon'' where id = %L', :T), '23514', null, 'only a land that exists');
select throws_ok(format('update public.tenants set head_weather = null where id = %L', :T), '23514', null, 'and never half a choice');
select throws_ok('select public.save_platform_scene(''{"home": {"land": "city", "weather": "clear"}}'')', null, null, 'an owner does not choose for the platform');
update public.tenants set hero_land = 'forest' where id = :B;
select pg_temp.login(:MANAGER);
update public.tenants set hero_land = 'city' where id = :T;
reset role;
select is((select hero_land from public.tenants where id = :B), 'city', 'another dealer''s land stays');
select is(public.public_site(:T) -> 'scene', '{"home": {"land": "mountains", "weather": "snow"}, "head": {"land": "desert", "weather": "hot"}}'::jsonb, 'a manager does not change it, and the website learns the choice');
select is(public.public_site(:B) -> 'scene' -> 'head', 'null'::jsonb, 'without an own choice the other pages follow the home page');
select pg_temp.login(:ADMIN);
select throws_ok('select public.save_platform_scene(''{"home": {"land": "city"}}'')', '22023', 'bad_value', 'half a choice is refused');
select throws_ok('select public.save_platform_scene(''{"home": {"land": "city", "weather": "rain"}, "head": {"land": "x", "weather": "rain"}}'')', '22023', 'bad_value', 'and so is an unknown land');
select lives_ok('select public.save_platform_scene(''{"home": {"land": "city", "weather": "rain", "more": 1}, "head": null}'')', 'the admin chooses for the platform');
reset role;
select is(public.platform_look() -> 'scene', '{"home": {"land": "city", "weather": "rain"}, "head": null}'::jsonb, 'and nothing else is kept');

-- The line under the logo, and whether the name stands beside it.
select pg_temp.login(:OWNER);
select lives_ok(format('update public.tenants set tagline = ''Homes in the hills'', show_name = false where id = %L', :T), 'an owner writes a tagline and hides the name');
select throws_ok(format('update public.tenants set tagline = repeat(''x'', 61) where id = %L', :T), '23514', null, 'a tagline is short');
select throws_ok(format('update public.tenants set tagline = ''<b>'' where id = %L', :T), '23514', null, 'and plain words');
update public.tenants set tagline = 'Not mine' where id = :B;
select throws_ok('select public.save_platform_tagline(''x'', true)', null, null, 'an owner does not write the platform''s');
select pg_temp.login(:MANAGER);
update public.tenants set tagline = 'Manager' where id = :T;
reset role;
select is((select tagline from public.tenants where id = :B), '', 'another dealer''s stays empty');
select is((select jsonb_build_array(r -> 'tagline', r -> 'showName') from (select public.resolve_host(d.hostname) r from public.tenant_domains d where d.tenant_id = :T limit 1) x), '["Homes in the hills", false]'::jsonb, 'a manager does not change it, and the website reads it');
select is(public.platform_look() -> 'showName', 'true'::jsonb, 'the platform shows its name until told otherwise');
select pg_temp.login(:ADMIN);
select lives_ok('select public.save_platform_tagline(''Property near you'', false)', 'the admin writes the platform''s');
select throws_ok('select public.save_platform_tagline(null, true)', '22023', 'bad_value', 'but not nothing at all');
reset role;
select is(public.platform_look() ->> 'tagline', 'Property near you', 'and its website reads it');
select ok(not has_function_privilege('anon', 'public.save_platform_tagline(text, boolean)', 'execute'), 'a visitor may not even try');
select * from finish();
rollback;
