-- The platform's name and addresses: who may set them, and that no broker can take them.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on all functions in schema pg_temp to authenticated;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set OWNER '''40000000-0000-4000-8000-000000000011'''
\set ADMIN '''40000000-0000-4000-8000-000000000001'''

select pg_temp.login(:OWNER);
select throws_ok($$ select public.save_platform_name('Mine') $$, '42501', 'not_allowed', 'a broker cannot name the platform');
select throws_ok($$ select public.claim_platform_domain('mine.example') $$, '42501', 'not_allowed', 'or give it an address');
select throws_ok($$ select public.make_platform_main(null) $$, '42501', 'not_allowed', 'or choose the main one');
select throws_ok($$ select public.set_broker_domain('mine.example', true, null) $$, '42501', 'not_allowed', 'or decide where brokers live');
select throws_ok(format('select public.set_address_problem(%L, %L, null)', :T, 'namuna.preview.localhost'), '42501', null, 'or call a broken address fine');
select throws_ok($$ select public.remove_platform_domain('mine.example') $$, '42501', 'not_allowed', 'or remove one');
select throws_ok($$ insert into public.platform_domains (hostname) values ('mine.example') $$, '42501', null, 'not in the table either');
reset role;

select pg_temp.login(:ADMIN);
select throws_ok($$ select public.save_platform_name('  ') $$, '22023', 'bad_value', 'an empty name is refused');
select throws_ok($$ select public.save_platform_name('<b>x') $$, '22023', 'bad_value', 'and one with code in it');
select lives_ok($$ select public.save_platform_name(' Sample Name ') $$, 'the admin names the platform');
select throws_ok($$ select public.claim_platform_domain('no spaces.in') $$, '22023', 'domain_invalid', 'an address must be one');
select throws_ok($$ select public.claim_platform_domain('namuna.localhost') $$, '23505', 'domain_taken', 'a broker''s address cannot be taken');
select lives_ok($$ select public.claim_platform_domain('www.platform.example') $$, 'the admin asks for an address');
select throws_ok($$ select public.make_platform_main('www.platform.example') $$, '23514', 'domain_not_live', 'it cannot be the main one before it works');
select throws_ok($$ select public.set_broker_domain('www.platform.example', true, null) $$, '23514', 'domain_not_live', 'nor can brokers live under it');
select throws_ok($$ select public.set_platform_domain_status('www.platform.example', 'live', null, '[]') $$, '42501', null, 'and nobody can just say it works');
select is(public.platform_identity(), '{"name": "Sample Name", "hosts": [], "main": null, "brokers": null}'::jsonb, 'until it works, visitors are not told');
reset role;
select public.set_platform_domain_status('www.platform.example', 'live', null, '[]');

select pg_temp.login(:ADMIN);
select lives_ok($$ select public.make_platform_main('www.platform.example') $$, 'then it can');
select is((select count(*)::int from public.platform_domains), 1, 'the admin sees it');
select lives_ok($$ select public.set_broker_domain('www.platform.example', false, '{"type": "CNAME", "name": "*", "value": "x"}') $$, 'the DNS line is kept first');
select is(public.platform_identity() -> 'brokers', 'null'::jsonb, 'which switches nothing on');
select lives_ok($$ select public.set_broker_domain('www.platform.example', true, null) $$, 'then brokers may live under it');
select is(public.platform_identity() ->> 'brokers', 'platform.example', 'without the www');
select is((select broker_record ->> 'name' from public.platform_domains), '*', 'and the line stays');
reset role;
set local role anon;
select is(public.platform_identity() ->> 'main', 'www.platform.example', 'and everybody is told');
select throws_ok('select 1 from public.platform_domains', '42501', null, 'but nobody reads the table');
reset role;
select pg_temp.login(:OWNER);
select is((select count(*)::int from public.platform_domains), 0, 'nor does a broker');
select throws_ok(format('select public.claim_domain(%L, %L)', :T, h), '23505', 'domain_taken', h || ' is not for a broker') from unnest(array['www.platform.example', 'platform.example', 'login.platform.example']) h;
select lives_ok(format('select public.claim_domain(%L, ''otherplatform.example'')', :T), 'a name that only ends alike is fine');
reset role;

select lives_ok(format('insert into public.tenant_domains (tenant_id, hostname, kind, status) values (%L, ''anna.platform.example'', ''preview'', ''live'')', :T), 'the platform itself gives names under it');
select throws_ok(format('insert into public.tenant_domains (tenant_id, hostname, kind, status) values (%L, ''www.platform.example'', ''preview'', ''live'')', :T), '23505', 'domain_taken', 'but never its own');
select public.set_address_problem(:T, 'anna.platform.example', 'dns_missing');
select is(public.resolve_host('anna.platform.example') ->> 'tenantId', :T, 'a noted problem does not close the address');
delete from public.tenant_domains where hostname = 'anna.platform.example';

-- An older broker moves.
\set AGENT '''40000000-0000-4000-8000-000000000013'''
select hostname as old_main from public.tenant_domains where tenant_id = :T and is_primary \gset
select pg_temp.login(:AGENT);
select throws_ok(format('select public.prepare_address_move(%L)', :T), '42501', 'not_allowed', 'an agent cannot move the business');
reset role;
select pg_temp.login('40000000-0000-4000-8000-000000000021');
select throws_ok(format('select public.prepare_address_move(%L)', :T), '42501', 'not_allowed', 'nor another broker');
reset role;
select pg_temp.login(:OWNER);
select is(public.prepare_address_move(:T), 'namuna.platform.example', 'the owner asks, and the name is made here');
select is(public.prepare_address_move(:T), 'namuna.platform.example', 'asking twice is no problem');
select throws_ok(format('select public.finish_address_move(%L, ''namuna.platform.example'')', :T), '42501', null, 'but only the server says that it opens');
reset role;
select is(public.resolve_host('namuna.preview.localhost') -> 'movedTo', 'null'::jsonb, 'until then the old address goes on');
select throws_ok(format('select public.finish_address_move(%L, ''udaharan.localhost'')', :T), '22023', 'not_found', 'never to another broker''s address');
select public.finish_address_move(:T, 'namuna.platform.example');
select is(public.resolve_host('namuna.preview.localhost') ->> 'movedTo', 'namuna.platform.example', 'then it sends visitors on');
select is(public.resolve_host('namuna.platform.example') -> 'movedTo', 'null'::jsonb, 'the new one does not');
select is((select hostname from public.tenant_domains where tenant_id = :T and is_primary), :'old_main', 'a domain of their own stays the main one');
select public.set_address_problem(:T, 'namuna.platform.example', 'dns_missing');
select is(public.resolve_host('namuna.preview.localhost') -> 'movedTo', 'null'::jsonb, 'if the new one breaks, the old one answers again');
select is(public.resolve_host('udaharan.localhost') -> 'movedTo', 'null'::jsonb, 'another broker is not touched');

select public.set_platform_domain_status('www.platform.example', 'live', 'dns_changed', '[]');
select is(public.platform_identity() -> 'main', 'null'::jsonb, 'nobody is sent to an address whose DNS broke');
select pg_temp.login(:ADMIN);
select lives_ok($$ select public.make_platform_main(null) $$, 'the admin goes back to the first address');
select lives_ok($$ select public.remove_platform_domain('www.platform.example') $$, 'and removes the other');
reset role;
select is((select count(*)::int from public.audit_log where entity in ('platform_domains', 'platform_name')), 7, 'every change is in the log');
select * from finish();
rollback;
