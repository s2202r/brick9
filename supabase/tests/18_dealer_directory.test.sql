-- The dealer list on the platform's website: who is in it, what it says, and who may call a dealer verified.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on all functions in schema pg_temp to authenticated;
create function pg_temp.dealer(p text[], host text) returns jsonb language sql as $$ select d from jsonb_array_elements(public.public_directory(p, true) -> 'dealers') d where d ->> 'host' = host $$;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set OWNER '''40000000-0000-4000-8000-000000000011'''
\set ADMIN '''40000000-0000-4000-8000-000000000001'''
\set NAMUNA '''namuna.localhost'''

select is((select count(*)::int from pg_proc p where p.proname in ('public_directory', 'public_dealer_search') and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))), 0, 'only the server reads the list');
select is(has_function_privilege('anon', 'public.verify_tenant(uuid, text[])', 'execute'), false, 'a visitor cannot verify');
select is(has_function_privilege('anon', 'public.admin_verification(uuid)', 'execute'), false, 'or see what the admin sees');

-- What it says
select is((select array_agg(k order by k) from jsonb_object_keys(pg_temp.dealer('{}', :NAMUNA)) k), array['accent', 'checks', 'host', 'live', 'logo', 'name', 'places', 'rating', 'role', 'verifiedOn', 'version'], 'a dealer has these fields and no others');
select is((select array_agg(distinct k order by k) from jsonb_array_elements(public.public_directory('{}', true) -> 'plots') p, jsonb_object_keys(p) k where k not in (select jsonb_object_keys(public.public_plots(:T) -> 0))), array['dealer'], 'a property says only what the dealer''s own site says, and whose it is');
select is((select count(*)::int from jsonb_array_elements(public.public_directory('{}', true) -> 'plots') p where p ? 'lat' or p ? 'lng'), 0, 'without a point on the map');
select is(jsonb_array_length(public.public_directory('{}', true) -> 'plots'), (select count(*)::int from public.plots p join public.tenants t on t.id = p.tenant_id where p.status = 'published' and t.status <> 'suspended'), 'every live property and no draft');
select is(jsonb_array_length(public.public_directory('{}', false) -> 'dealers'), 0, 'the live site never lists a sample dealer');
select is(public.public_dealer_search('namuna', false) -> 'dealers', '[]'::jsonb, 'nor finds one');

-- Places
select is((select jsonb_agg(c ->> 'slug') from jsonb_array_elements(public.public_directory('{}', true) -> 'children') c), '["madhya-pradesh", "uttarakhand"]'::jsonb, 'only states with a dealer are offered');
select is(jsonb_array_length(public.public_directory('{uttarakhand,dehradun,dehradun}', true) -> 'dealers'), 1, 'a city has its own dealers');
select is(public.public_directory('{uttarakhand,dehradun,dehradun}', true) -> 'path', public.public_directory('{uttarakhand,dehradun,dehradun}', true) -> 'shown', 'and is shown itself');
select is(public.public_directory('{uttarakhand,indore}', true), null, 'a place is found only under its own state');
select is(public.public_directory('{nowhere}', true), null, 'and not at all when it does not exist');
insert into public.locations (id, level, parent_id, name_en, slug) select 'aa000000-0000-4000-8000-000000000001', 'district', s.id, 'Emptyplace', 'emptyplace' from public.locations s where s.level = 'state' and s.slug = 'uttarakhand';
select is(public.public_directory('{uttarakhand,emptyplace}', true) #>> '{shown,0,slug}', 'uttarakhand', 'with nobody in a place, the nearest bigger one is shown');
select is(jsonb_array_length(public.public_directory('{uttarakhand,emptyplace}', true) -> 'path'), 2, 'and the answer still says what was asked');
select is(public.public_dealer_search('EMPTYPL', true) #>> '{places,0,path,1,slug}', 'emptyplace', 'search finds a place by its beginning');
select is(public.public_dealer_search('%%', true), '{"places": [], "dealers": []}'::jsonb, 'a percent sign finds nothing');
select is(public.public_dealer_search('__', true), '{"places": [], "dealers": []}'::jsonb, 'nor does an underscore');
select is(public.public_dealer_search('n', true), '{"places": [], "dealers": []}'::jsonb, 'nor one letter');
select is(public.public_dealer_search('muna', true) #>> '{dealers,0,host}', 'namuna.localhost', 'a dealer is found by any part of the name');

-- Verified
select pg_temp.login(:OWNER);
select throws_ok(format('select public.verify_tenant(%L, ''{identity}'')', :T), '42501', 'not_allowed', 'a dealer cannot verify');
select throws_ok(format('select public.admin_verification(%L)', :T), '42501', 'not_allowed', 'nor open the admin''s view');
select throws_ok(format('update public.tenants set verified_checks = ''{identity}'', verified_on = current_date where id = %L', :T), '42501', null, 'nor write it in the table');
reset role;
select pg_temp.login(:ADMIN);
select throws_ok(format('select public.verify_tenant(%L, ''{government}'')', :T), '22023', 'bad_value', 'only things that can be checked');
select lives_ok(format('select public.verify_tenant(%L, ''{identity,rera,identity}'')', :T), 'the admin verifies');
select throws_ok($$ select public.verify_tenant('50000000-0000-4000-8000-0000000000ff', '{identity}') $$, '22023', 'not_found', 'only a business that exists');
select is(public.admin_verification(:T) -> 'checks', '["identity", "rera"]'::jsonb, 'and sees it, each once');
reset role;
select is((select count(*)::int from public.audit_log where tenant_id = :T and action = 'verify'), 1, 'it is written down');
select is(pg_temp.dealer('{}', :NAMUNA) -> 'checks', '["identity", "rera"]'::jsonb, 'buyers see what was checked');
select is(pg_temp.dealer('{}', :NAMUNA) ->> 'verifiedOn', (private.local_now(:T))::date::text, 'and when');
select is(public.public_directory('{}', true) #>> '{dealers,0,host}', 'namuna.localhost', 'verified dealers come first');
update public.tenant_rera_registrations set valid_until = '2020-01-01' where tenant_id = :T;
select is(pg_temp.dealer('{}', :NAMUNA) -> 'checks', '["identity"]'::jsonb, 'a RERA number that ran out no longer counts');
select pg_temp.login(:ADMIN);
select throws_ok(format('select public.verify_tenant(%L, ''{rera}'')', :T), '23514', 'rera_missing', 'and cannot be confirmed');
reset role;
update public.tenant_rera_registrations set valid_until = null where tenant_id = :T;
select is(pg_temp.dealer('{}', :NAMUNA) -> 'checks', '["identity", "rera"]'::jsonb, 'renewing the same number brings it back');
update public.tenant_rera_registrations set number = 'SAMPLE-CHANGED' where tenant_id = :T;
select is(pg_temp.dealer('{}', :NAMUNA) -> 'checks', '["identity"]'::jsonb, 'another number has to be checked again');
select pg_temp.login(:OWNER);
select lives_ok(format('update public.tenants set accent = ''#123456'' where id = %L', :T), 'another colour');
reset role;
select is((select verified_checks from public.tenants where id = :T), '{identity}', 'changes nothing');
select pg_temp.login(:OWNER);
select lives_ok(format('update public.tenants set name = ''Somebody Else'' where id = %L', :T), 'another name');
reset role;
select is((select verified_on from public.tenants where id = :T), null, 'has to be checked again');

-- Leaving the list
select pg_temp.login(:OWNER);
select lives_ok(format('update public.tenants set in_directory = false where id = %L', :T), 'the owner switches it off');
reset role;
select is(pg_temp.dealer('{}', :NAMUNA), null, 'and is gone');
select is((select count(*)::int from jsonb_array_elements(public.public_directory('{}', true) -> 'plots') p where p #>> '{dealer,host}' = :NAMUNA), 0, 'with every property');
select is(public.public_dealer_search('somebody', true) -> 'dealers', '[]'::jsonb, 'also from the search');
update public.tenants set in_directory = true where id = :T;
select isnt(pg_temp.dealer('{}', :NAMUNA), null, 'switched on again');
update public.tenants set status = 'suspended' where id = :T;
select is(pg_temp.dealer('{}', :NAMUNA), null, 'a suspended dealer is not shown');
select * from finish();
rollback;
