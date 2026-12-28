-- Contractors, designers, advisers and small developers: what a business does, paid time for a trade, the list by place and an enquiry for a service.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.trade(s text) returns uuid language sql stable as $$ select id from public.trades where slug = s $$;
create function pg_temp.balance(t uuid) returns integer language sql security definer as $$ select coalesce(sum(delta), 0)::int from public.credit_ledger where tenant_id = t $$;
create function pg_temp.people(tr text, p text[]) returns integer language sql security definer as $$ select jsonb_array_length(public.public_professionals(tr, p, true) -> 'people') $$;
grant execute on all functions in schema pg_temp to authenticated;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set OWNER '''40000000-0000-4000-8000-000000000011'''
\set MANAGER '''40000000-0000-4000-8000-000000000012'''
\set AGENT '''40000000-0000-4000-8000-000000000013'''
\set BOWNER '''40000000-0000-4000-8000-000000000021'''
\set ADMIN '''40000000-0000-4000-8000-000000000001'''
\set HERE '''{uttarakhand,dehradun,dehradun}'''

select is((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('save_trade', 'save_trade_credits', 'save_business', 'publish_trade', 'hide_trade', 'renew_trade', 'trade_quote', 'public_work_photo', 'public_professionals', 'public_professional_search', 'create_tenant') and has_function_privilege('anon', p.oid, 'execute')), 0, 'a visitor calls none of these');
select is((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('public_work_photo', 'public_professionals', 'public_professional_search', 'create_tenant') and has_function_privilege('authenticated', p.oid, 'execute')), 0, 'and these only the server');
select is((select count(*)::int from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname in ('set_business', 'spend_trade', 'own_trade') and has_function_privilege('authenticated', p.oid, 'execute')), 0, 'nobody reaches the helpers that write');

-- What a business does
select pg_temp.login(:MANAGER);
select throws_ok(format('select public.save_business(%L, %L, %L)', :T, 'dealer', '{}'), '42501', null, 'a manager does not decide what the business is');
select pg_temp.login(:BOWNER);
select throws_ok(format('select public.save_business(%L, %L, %L)', :T, 'dealer', '{}'), '42501', null, 'nor does somebody from another business');
select pg_temp.login(:OWNER);
select throws_ok(format('select public.save_business(%L, null, %L)', :T, '{}'), '23514', 'nothing_offered', 'a business does something');
select throws_ok(format('select public.save_business(%L, %L, %L)', :T, 'admin', '{}'), '22023', 'bad_value', 'only two ways to sell property');
select throws_ok(format('select public.save_business(%L, null, array[%L]::uuid[])', :T, pg_temp.trade('painter')), '23514', 'property_live', 'not while property is on the website');
select throws_ok(format('select public.save_business(%L, %L, (select array_agg(id) from (select id from public.trades limit 9) x))', :T, 'dealer'), '23514', 'too_many_trades', 'eight at most');
select lives_ok(format('select public.save_business(%L, %L, array[%L, %L]::uuid[])', :T, 'developer', pg_temp.trade('interior-designer'), pg_temp.trade('painter')), 'a developer who also designs and paints');
select is((select count(*)::int from public.tenant_trades where tenant_id = :T), 2, 'two trades');
select lives_ok(format('select public.save_business(%L, %L, array[%L]::uuid[])', :T, 'developer', pg_temp.trade('interior-designer')), 'an unused one goes away');
select is((select count(*)::int from public.tenant_trades where tenant_id = :T), 1, 'one is left');
select throws_ok($$update public.tenants set property_role = 'dealer'$$, '42501', null, 'the column is not written directly');
select throws_ok($$update public.tenant_trades set shown = true$$, '42501', null, 'nor is what visitors see');
select throws_ok($$insert into public.trade_periods (tenant_id) values (null)$$, '42501', null, 'or the paid time');
reset role;
select is(public.resolve_host('namuna.localhost') ->> 'sells', 'developer', 'the website knows');
select is((select d ->> 'role' from jsonb_array_elements(public.public_directory(:HERE, true) -> 'dealers') d where d ->> 'host' = 'namuna.localhost'), 'developer', 'and so does the list of dealers');

-- Services and work
select pg_temp.login(:AGENT);
select throws_ok(format('insert into public.offerings (tenant_id, trade_id, name) values (%L, %L, %L)', :T, pg_temp.trade('interior-designer'), 'Kitchen'), '42501', null, 'an agent does not set prices');
select throws_ok(format('select public.publish_trade(%L, %L)', :T, pg_temp.trade('interior-designer')), '42501', null, 'or publish');
select pg_temp.login(:MANAGER);
select throws_ok(format('select public.publish_trade(%L, %L)', :T, pg_temp.trade('interior-designer')), '23514', 'trade_needs_service', 'nothing to show yet');
select lives_ok(format('insert into public.offerings (tenant_id, trade_id, name, price_paise, price_unit) values (%L, %L, %L, 150000, %L)', :T, pg_temp.trade('interior-designer'), 'Kitchen', 'sqft'), 'a manager adds a service');
select throws_ok(format('insert into public.offerings (tenant_id, trade_id, name) values (%L, %L, %L)', :T, pg_temp.trade('painter'), 'Paint'), '23503', null, 'not for a trade the business does not have');
select lives_ok(format('insert into public.works (tenant_id, trade_id, title, photos, permitted_at) values (%L, %L, %L, array[%L], now())', :T, pg_temp.trade('interior-designer'), 'Sample kitchen', '50000000-0000-4000-8000-00000000000a/aaaaaaaa-0000-4000-8000-000000000001.webp'), 'and work with a photo');
select throws_ok(format('insert into public.works (tenant_id, trade_id, title, photos, permitted_at) values (%L, %L, %L, array[%L], now())', :T, pg_temp.trade('interior-designer'), 'Stolen', '50000000-0000-4000-8000-00000000000b/aaaaaaaa-0000-4000-8000-000000000001.webp'), '23514', null, 'never a photo of another business');
reset role;
select is(public.public_site(:T) -> 'trades', '[]'::jsonb, 'visitors see nothing before it is published');
select is(public.public_site(:T) -> 'works', '[]'::jsonb, 'and no work');
select is(pg_temp.people(null, '{}'), 0, 'nor is anybody in the list');
select is((select public.public_work_photo(:T, w.id, 1) from public.works w where w.tenant_id = :T), null, 'the photo stays shut');

-- Paid time
update public.tenants set billing_exempt = false where id = :T;
insert into public.credit_ledger (tenant_id, kind, delta, note) select :T, 'adjust', -pg_temp.balance(:T), 'test' where pg_temp.balance(:T) <> 0;
select pg_temp.login(:MANAGER);
select throws_ok(format('select public.publish_trade(%L, %L)', :T, pg_temp.trade('interior-designer')), '23514', 'trade_no_credits', 'no credit, no place on the website');
select is(public.trade_quote(:T) -> 'enough', 'false'::jsonb, 'and the screen says so before');
reset role;
insert into public.credit_ledger (tenant_id, kind, delta, note) values (:T, 'adjust', 3, 'test');
select pg_temp.login(:MANAGER);
select lives_ok(format('select public.publish_trade(%L, %L)', :T, pg_temp.trade('interior-designer')), 'with credits it goes on');
select is(pg_temp.balance(:T), 2, 'for one credit');
select lives_ok(format('select public.hide_trade(%L, %L)', :T, pg_temp.trade('interior-designer')), 'it can be taken off');
select is(pg_temp.people('interior-designer', :HERE), 0, 'then it is in no list');
select lives_ok(format('select public.publish_trade(%L, %L)', :T, pg_temp.trade('interior-designer')), 'and put back');
select is(pg_temp.balance(:T), 2, 'without paying twice');
select throws_ok(format('select public.renew_trade(%L, %L)', :T, pg_temp.trade('interior-designer')), '23514', 'renew_too_early', 'more days only near the end');
reset role;
select is(public.public_site(:T) #>> '{trades,0,offerings,0,name}', 'Kitchen', 'visitors see the service');
select is(jsonb_array_length(public.public_site(:T) -> 'works'), 1, 'and the work');
select is(public.public_site(:T) #> '{works,0,photos}', '1'::jsonb, 'as a number of photos, never a path');
select isnt((select public.public_work_photo(:T, w.id, 1) from public.works w where w.tenant_id = :T), null, 'the photo opens');
select is((select public.public_work_photo(:B, w.id, 1) from public.works w where w.tenant_id = :T), null, 'but not on the website of another business');

-- The list by place
select is(pg_temp.people('interior-designer', :HERE), 1, 'found in the city');
select is(pg_temp.people(null, '{uttarakhand}'), 1, 'and in the state');
select is(pg_temp.people('painter', '{}'), 0, 'but not under another trade');
select is(pg_temp.people(null, '{madhya-pradesh}'), 0, 'nobody in another state');
insert into public.locations (id, level, parent_id, name_en, slug) select 'aa000000-0000-4000-8000-000000000001', 'district', s.id, 'Emptyplace', 'emptyplace' from public.locations s where s.level = 'state' and s.slug = 'uttarakhand';
select is(pg_temp.people(null, '{uttarakhand,emptyplace}'), 1, 'a place without anybody shows the nearest bigger one');
select is(public.public_professionals(null, '{uttarakhand,emptyplace}', true) #>> '{shown,0,slug}', 'uttarakhand', 'and says which');
select is(public.public_professionals('nonsense', '{}', true), null, 'an unknown trade is no page');
select is(jsonb_array_length(public.public_professionals(null, '{}', false) -> 'people'), 0, 'a sample is never on the live list');
select is((select array_agg(k order by k) from jsonb_object_keys(public.public_professionals(null, '{}', true) #> '{people,0}') k), array['accent', 'checks', 'host', 'logo', 'name', 'offerings', 'places', 'rating', 'trades', 'verifiedOn', 'version', 'works'], 'a card has these fields and no others');
select is(jsonb_array_length(public.public_professional_search('namuna', null, true) -> 'people'), 1, 'found by name');
select is(jsonb_array_length(public.public_professional_search('namuna', null, false) -> 'people'), 0, 'not on the live site');
update public.tenants set in_directory = false where id = :T;
select is(pg_temp.people(null, '{}'), 0, 'the owner can leave the list');
update public.tenants set in_directory = true where id = :T;

-- Somebody asks
select lives_ok(format('select public.send_enquiry(%L, %L, %L, %L, %L, null, null, null, (select id from public.offerings where tenant_id = %L), %L, %L)', :T, 'namuna.localhost', 'service', 'Dev', '+919811100077', :T, 'x', 'yes'), 'a visitor asks for a service');
select ok((select job_title = 'Kitchen' from public.enquiries where tenant_id = :T and kind = 'service'), 'the office sees which');
select throws_ok(format('select public.send_enquiry(%L, %L, %L, %L, %L, null, null, null, %L, %L, %L)', :B, 'udaharan.localhost', 'service', 'Dev', '+919811100077', pg_temp.trade('interior-designer'), 'x', 'yes'), null, null, 'not one that this business does not offer');

-- The end of the paid time
update public.trade_periods set starts_at = now() - interval '40 days', ends_at = now() + interval '2 days' where tenant_id = :T;
select private.run_trade_periods();
select is((select count(*)::int from public.alerts where tenant_id = :T and kind = 'trade_ending'), 1, 'a warning before the end');
select pg_temp.login(:MANAGER);
select lives_ok(format('select public.renew_trade(%L, %L)', :T, pg_temp.trade('interior-designer')), 'more days');
select is(pg_temp.balance(:T), 1, 'for one more credit');
reset role;
update public.trade_periods set starts_at = now() - interval '80 days', ends_at = now() - interval '1 minute' where tenant_id = :T;
select is(public.public_site(:T) -> 'trades', '[]'::jsonb, 'it is gone the minute the time ends');
select private.run_trade_periods();
select is((select shown from public.tenant_trades where tenant_id = :T), false, 'and marked so');
select is((select count(*)::int from public.alerts where tenant_id = :T and kind = 'trade_ended'), 1, 'the office hears of it');
select pg_temp.login(:OWNER);
select throws_ok(format('select public.save_business(%L, %L, %L)', :T, 'dealer', '{}'), '23514', 'trade_in_use', 'a trade with a history stays on record');

-- A business that sells no property
reset role;
update public.tenants set property_role = null where id = :B;
select is((select count(*)::int from jsonb_array_elements(public.public_directory('{}', true) -> 'dealers') d where d ->> 'host' like 'udaharan%'), 0, 'is no dealer');
select throws_ok(format('update public.plots set status = %L where tenant_id = %L and status = %L', 'published', :B, 'draft'), '42501', 'not_allowed', 'and publishes no property');

-- The platform
select pg_temp.login(:OWNER);
select throws_ok($$select public.save_trade(null, 'x', 'Xx', '', 1, true)$$, '42501', null, 'an owner does not add trades');
select throws_ok('select public.save_trade_credits(0)', '42501', null, 'or set the price');
select pg_temp.login(:ADMIN);
select lives_ok($$select public.save_trade(null, 'pest-control', 'Pest control', '', 200, true)$$, 'the admin adds one');
select lives_ok('select public.save_trade_credits(4)', 'and sets the price');
select throws_ok('select public.save_trade_credits(-1)', '22023', 'bad_value', 'never below nothing');
select is(public.platform_terms() -> 'trade', '4'::jsonb, 'the price page says it');
select is((select count(*)::int from public.offerings) + (select count(*)::int from public.works) + (select count(*)::int from public.tenant_trades), 0, 'the admin reads no service of a business');
select is((select x -> 'trades' from jsonb_array_elements(public.admin_tenants()) x where x ->> 'id' = :T), '["Interior designer"]'::jsonb, 'only which trades it has');

-- Signing up
reset role;
select throws_ok(format('select public.create_tenant(%L, %L, %L, %L, %L, null, %L, %L, %L, null, %L)', :AGENT, 'X', 'Xyz', 'no-trade', '#123456', 'en', 'localhost', '1', '{}'), '23514', 'nothing_offered', 'a service business names its trade');
select lives_ok(format('select public.create_tenant(%L, %L, %L, %L, %L, null, %L, %L, %L, null, array[%L]::uuid[])', :AGENT, 'X', 'Xyz', 'a-painter', '#123456', 'en', 'localhost', '1', pg_temp.trade('painter')), 'a painter signs up');
select is((select property_role from public.tenants where slug = 'a-painter'), null, 'and sells no property');
select is((select count(*)::int from public.tenant_trades o join public.tenants t on t.id = o.tenant_id where t.slug = 'a-painter'), 1, 'with one trade');
select * from finish();
rollback;
