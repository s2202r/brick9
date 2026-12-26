-- Locations, invites and plots.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
-- These tests build their own live plots.
delete from public.plot_checks where reference = 'SAMPLE';
alter table public.credit_ledger disable trigger append_only;
delete from public.listing_periods;
delete from public.credit_ledger where plot_id is not null;
alter table public.credit_ledger enable trigger append_only;
delete from public.plots where rera_not_needed_reason = 'SAMPLE';
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.loc(p_slug text, p_level text) returns uuid language sql security definer as $$
  select id from public.locations where slug = p_slug and level::text = p_level order by (approval = 'approved') desc limit 1 $$;
grant execute on function pg_temp.loc(text, text) to authenticated;
\set A '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set IN '''10000000-0000-4000-8000-000000000001'''

-- import
select pg_temp.login('40000000-0000-4000-8000-000000000011');
select throws_ok($$select public.import_locations('10000000-0000-4000-8000-000000000001', '[]', true)$$, '42501', null, 'an owner cannot import locations');
reset role;
select pg_temp.login('40000000-0000-4000-8000-000000000001');
\set ROWS '''[{"state":"Testland","district":"Alpha","city":"Alpha","area":"North End"},{"state":"testland","district":"Alpha","city":"alpha","area":"north  end"}]'''
select is(public.import_locations(:IN, :ROWS, false) #>> '{rows,0,status}', 'new', 'preview: first row is new');
select is(public.import_locations(:IN, :ROWS, false) #>> '{rows,1,status}', 'duplicate', 'preview: same place in other letters is a duplicate');
select is(pg_temp.loc('testland', 'state'), null, 'preview saves nothing');
select is(public.import_locations(:IN, '[{"state":"Testland","district":"Alpha","city":"Alpha","area":"Ok"},{"state":"Testland","district":"Alpha","city":"","area":"Bad"}]', true) ->> 'committed', 'false', 'one bad row stops the whole import');
select is(pg_temp.loc('testland', 'state'), null, 'and nothing from it is saved');
select is(public.import_locations(:IN, :ROWS, true) ->> 'committed', 'true', 'import saves');
select isnt(pg_temp.loc('north-end', 'area'), null, 'the area exists');
select lives_ok($$select public.import_locations('10000000-0000-4000-8000-000000000001', '[{"state":"Otherland","district":"Alpha","city":"Alpha","area":"X"},{"state":"Otherland","district":"Alpha","city":"Plots","area":"X"}]', true)$$, 'a second city with the same name imports');
select isnt(pg_temp.loc('alpha-otherland', 'city'), null, 'and its address carries the state');
select isnt(pg_temp.loc('plots-otherland', 'city'), null, 'a city cannot take one of the app''s own addresses');
select throws_ok($$insert into public.locations (level, parent_id, name_en, slug) values ('area', '10000000-0000-4000-8000-000000000001', 'X', '')$$, '23514', 'wrong_parent_level', 'an area cannot hang from a country');
reset role;

-- a new area is usable at once
insert into public.tenant_locations (tenant_id, location_id) values (:A, pg_temp.loc('alpha', 'city'));
insert into public.tenant_locations (tenant_id, location_id) values (:A, pg_temp.loc('north-end', 'area'));
select pg_temp.login('40000000-0000-4000-8000-000000000012');
select lives_ok($$insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise) values ('50000000-0000-4000-8000-00000000000a', pg_temp.loc('north-end', 'area'), 120.5, '20000000-0000-4000-8000-000000000001', 1000001)$$, 'a plot can use the new area');
select results_eq($$select size_sqm, price_paise from public.plots where location_id = pg_temp.loc('north-end', 'area')$$, $$values (100.7533::numeric, 120500121::bigint)$$, 'size and price are worked out by the database');
select throws_ok($$insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise) values ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000111', 1, '20000000-0000-4000-8000-000000000001', 1)$$, '23514', 'location_not_available', 'a plot cannot use an area the tenant does not serve');
reset role;

-- requests
select pg_temp.login('40000000-0000-4000-8000-000000000011');
select is(public.request_area(:A, '10000000-0000-4000-8000-000000000004', 'Bhauwala') ->> 'existing', 'true', 'asking for an existing area just adds it');
select is(public.request_area(:A, '10000000-0000-4000-8000-000000000004', 'New Mohalla') ->> 'existing', 'false', 'a missing area is created');
select lives_ok($$insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise) values ('50000000-0000-4000-8000-00000000000a', pg_temp.loc('new-mohalla', 'area'), 1, '20000000-0000-4000-8000-000000000001', 100)$$, 'and works at once for that tenant');
select throws_ok($$select public.request_area('50000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000104', 'X')$$, '42501', null, 'an owner cannot request for another tenant');
select throws_ok('select requested_by_tenant_id from public.locations', '42501', null, 'who requested an area is not readable');
reset role;
select pg_temp.login('40000000-0000-4000-8000-000000000021');
select is((select count(*)::int from public.locations where slug = 'new-mohalla'), 1, 'an agent of A sees the pending area') ;
reset role;
delete from public.memberships where tenant_id = :A and user_id = '40000000-0000-4000-8000-000000000021';
select pg_temp.login('40000000-0000-4000-8000-000000000021');
select is((select count(*)::int from public.locations where slug = 'new-mohalla'), 0, 'another tenant does not see it');
reset role;

-- switching off, deleting, merging
select pg_temp.login('40000000-0000-4000-8000-000000000001');
select throws_ok($$delete from public.locations where slug = 'bhauwala'$$, '23503', null, 'a location in use cannot be deleted');
update public.locations set is_active = false where slug = 'testland';
reset role;
select throws_ok($$insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise) values ('50000000-0000-4000-8000-00000000000a', pg_temp.loc('north-end', 'area'), 1, '20000000-0000-4000-8000-000000000001', 1)$$, '23514', 'location_not_available', 'switching off a state hides its areas from new plots');
select lives_ok($$update public.plots set description = 'still works' where location_id = pg_temp.loc('north-end', 'area')$$, 'an existing plot there still works');
update public.locations set is_active = true where slug = 'testland';

create temp table before as select (select count(*) from public.plots) n, pg_temp.loc('new-mohalla', 'area') src;
select pg_temp.login('40000000-0000-4000-8000-000000000001');
select lives_ok($$select public.merge_location(pg_temp.loc('new-mohalla', 'area'), pg_temp.loc('kalyanpur', 'area'))$$, 'a pending area merges into an approved one');
reset role;
select is((select count(*)::int from public.plots p, before b where p.location_id = b.src), 0, 'its plots moved');
select is((select count(*) from public.plots), (select n from before), 'none were lost');

update public.tenant_locations set is_default = false where tenant_id = :A;
update public.tenant_locations set is_default = true where tenant_id = :A and location_id = pg_temp.loc('alpha', 'city');
select pg_temp.login('40000000-0000-4000-8000-000000000001');
select lives_ok($$select public.merge_location(pg_temp.loc('alpha', 'city'), pg_temp.loc('alpha-otherland', 'city'))$$, 'a whole city merges');
reset role;
select is((select parent_id from public.locations where slug = 'north-end' and level = 'area'), pg_temp.loc('alpha-otherland', 'city'), 'its areas moved across');
select is((select location_id from public.tenant_locations where tenant_id = :A and is_default), pg_temp.loc('alpha-otherland', 'city'), 'the default city follows the merge');
select is((select to_location_id from public.location_redirects where city_slug = 'alpha' and area_slug = 'north-end'), pg_temp.loc('north-end', 'area'), 'old area addresses redirect');
select is((select to_location_id from public.location_redirects where city_slug = 'alpha' and area_slug = ''), pg_temp.loc('alpha-otherland', 'city'), 'old city address redirects');
select is((select count(*)::int from public.plots p join public.locations l on l.id = p.location_id where l.approval = 'merged'), 0, 'no plot is left on a merged location');

-- units: nearest place wins
insert into public.land_units (location_id, code, name_en, sqm_factor) values
  ('10000000-0000-4000-8000-000000000002', 'bigha', 'bigha', 756), ('10000000-0000-4000-8000-000000000003', 'bigha', 'bigha', 800);
select is((select sqm_factor from public.units_for_location('10000000-0000-4000-8000-000000000012') where code = 'bigha'), 800::numeric, 'the district''s bigha beats the state''s');
select is((select count(*)::int from public.units_for_location('10000000-0000-4000-8000-000000000111') where code = 'bigha'), 0, 'another state does not get it');
select is((select code from public.units_for_location('10000000-0000-4000-8000-000000000012') where is_default), 'gaj', 'the default unit comes from the country');

-- invites
select pg_temp.login('40000000-0000-4000-8000-000000000011');
select lives_ok($$select public.create_invite('50000000-0000-4000-8000-00000000000a', '+919000000031', 'New', 'agent', encode(extensions.digest('tok', 'sha256'), 'hex'))$$, 'owner invites');
select throws_ok($$select public.create_invite('50000000-0000-4000-8000-00000000000a', '+919000000033', 'New', 'owner', 'h')$$, '23514', null, 'an invite cannot make an owner');
reset role;
insert into auth.users (id, phone, phone_confirmed_at) values ('40000000-0000-4000-8000-000000000031', '919000000031', now()), ('40000000-0000-4000-8000-000000000032', '919000000032', now());
select pg_temp.login('40000000-0000-4000-8000-000000000032');
select throws_ok($$select public.accept_invite('50000000-0000-4000-8000-00000000000a', 'tok')$$, '42501', 'invite_other_phone', 'a forwarded link does not work for another number');
reset role;
update public.invites set expires_at = now() - interval '1 second' where phone = '+919000000031';
select pg_temp.login('40000000-0000-4000-8000-000000000031');
select throws_ok($$select public.accept_invite('50000000-0000-4000-8000-00000000000a', 'tok')$$, '22023', 'invite_expired', 'an expired invite is refused');
select throws_ok($$select public.accept_invite('50000000-0000-4000-8000-00000000000b', 'tok')$$, '22023', 'invite_invalid', 'an invite works only on its own tenant');
reset role;
select is((select count(*)::int from public.invites where expires_at > created_at + interval '48 hours'), 0, 'invites last 48 hours at most');
update public.invites set expires_at = now() + interval '1 hour' where phone = '+919000000031';
select pg_temp.login('40000000-0000-4000-8000-000000000031');
select lives_ok($$select public.accept_invite('50000000-0000-4000-8000-00000000000a', 'tok')$$, 'the right person joins');
select throws_ok($$select public.accept_invite('50000000-0000-4000-8000-00000000000a', 'tok')$$, '22023', 'invite_used', 'and only once');
reset role;

-- login helpers
select ok(public.may_receive_code('+919000000013', :A), 'a member gets a code');
select ok(not public.may_receive_code('+919000000013', :B), 'not on another tenant''s site');
select ok(not public.may_receive_code('+919000000013', null), 'not on the platform site');
select is((select array_agg(public.take_rate_limit('k', 2, 86400)) from generate_series(1, 3)), array[true, true, false], 'the third hit is refused');

-- hosts
select is(public.resolve_host('namuna.localhost') ->> 'name', 'Namuna Plots', 'a live host resolves');
select is(public.resolve_host('nobody.localhost'), null, 'an unknown host does not');
update public.tenant_domains set status = 'waiting_dns' where hostname = 'namuna.localhost';
select is(public.resolve_host('namuna.localhost'), null, 'a domain that is not live does not');

select * from finish();
rollback;
