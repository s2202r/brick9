-- Login with an email address, and the platform's own provider keys.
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
\set MANAGER '''40000000-0000-4000-8000-000000000012'''
\set ADMIN '''40000000-0000-4000-8000-000000000001'''
\set ANU '''40000000-0000-4000-8000-0000000000f1'''
\set EVE '''40000000-0000-4000-8000-0000000000f2'''
insert into auth.users (id, instance_id, aud, role, email, email_confirmed_at) values (:ANU, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'anu@example.com', now());
insert into auth.users (id, instance_id, aud, role, email) values (:EVE, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'eve@example.com');

select is((select array_agg(r || ' ' || p.proname order by 1) from pg_proc p, unnest(array['anon', 'authenticated']) r where p.pronamespace = 'public'::regnamespace
    and p.proname in ('may_receive_email_code', 'refuse_password_login', 'save_integration', 'set_integration', 'integration_secret', 'active_integrations', 'create_invite') and has_function_privilege(r, p.oid, 'execute')),
  array['authenticated create_invite', 'authenticated save_integration', 'authenticated set_integration'], 'a browser can reach only these');

-- ------------------------------------------------ email
select is(public.may_receive_email_code('anu@example.com', :T), false, 'a stranger gets no code');
select pg_temp.login(:MANAGER);
select throws_ok(format('select public.create_invite(%L, null, ''Anu'', ''agent'', ''h'', ''anu@example.com'')', :T), '42501', null, 'a manager cannot invite');
reset role; select pg_temp.login(:OWNER);
select lives_ok(format('select public.create_invite(%L, null, ''Anu'', ''agent'', encode(extensions.digest(''mail'', ''sha256''), ''hex''), ''anu@example.com'')', :T), 'the owner invites by email');
select throws_ok(format('select public.create_invite(%L, null, ''Anu'', ''agent'', ''h2'')', :T), '23514', null, 'an invite names a number or an address');
reset role;
select is(public.may_receive_email_code('anu@example.com', :T), true, 'an invited address gets a code');
select is(public.may_receive_email_code('anu@example.com', '50000000-0000-4000-8000-00000000000b'), false, 'but not on another dealer''s site');
select is(public.may_receive_email_code('anu@example.com', null), false, 'or for the platform admin');
select pg_temp.login(:EVE);
select throws_ok(format('select public.accept_invite(%L, ''mail'')', :T), '42501', 'not_allowed', 'an address nobody confirmed opens nothing');
reset role;
update auth.users set email_confirmed_at = now() where id = :EVE;
select pg_temp.login(:EVE);
select throws_ok(format('select public.accept_invite(%L, ''mail'')', :T), '42501', 'invite_other_phone', 'a forwarded link does not work for another address');
reset role; select pg_temp.login(:ANU);
select lives_ok(format('select public.accept_invite(%L, ''mail'')', :T), 'the right person joins');
reset role;
select is((select row(phone, email, role)::text from public.memberships where user_id = :ANU), '(,anu@example.com,agent)', 'known by their address, with no phone');
update public.memberships set status = 'disabled' where user_id = :ANU;
select is(public.may_receive_email_code('anu@example.com', :T), false, 'and gets no code once removed');
select lives_ok($$ select public.create_tenant('40000000-0000-4000-8000-0000000000f1', 'Anu', 'Anu Homes', 'anu-homes', '#123456', null, 'en', 'localhost', '1') $$, 'a business opens with an email alone');
select is(public.refuse_password_login('{"authentication_method": "password"}') -> 'error' ->> 'http_code', '403', 'a password never opens a session');
select is(public.refuse_password_login('{"authentication_method": "otp", "claims": {}}'), '{"authentication_method": "otp", "claims": {}}', 'a code does');

-- ------------------------------------------------ keys
select pg_temp.login(:OWNER);
select throws_ok($$ select public.save_integration('sms', 'msg91', '{}', '{"key": "secret-key-1234"}', array['key']) $$, '42501', 'not_allowed', 'a dealer cannot set the platform''s keys');
select throws_ok($$ select public.set_integration('sms', false) $$, '42501', 'not_allowed', 'or switch them off');
reset role; select pg_temp.login(:ADMIN);
select throws_ok($$ select public.save_integration('sms', 'msg91', '{}', '{"key": " "}', array['key']) $$, '23514', 'key_needed', 'a key is needed the first time');
select lives_ok($$ select public.save_integration('sms', 'msg91', '{"template": "t1"}', '{"key": "secret-key-1234"}', array['key']) $$, 'the admin saves a key');
select is((select row(provider, hints ->> 'key', is_active)::text from public.integrations where kind = 'sms'), '(msg91,1234,t)', 'and sees only its last four characters');
select throws_ok('select public.integration_secret(''sms'')', '42501', null, 'the key itself cannot be read back');
select throws_ok('select * from vault.decrypted_secrets', '42501', null, 'not even around the side');
select throws_ok('update public.integrations set is_active = false', '42501', null, 'and the table is not written directly');
select lives_ok($$ select public.save_integration('sms', 'msg91', '{"template": "t2"}', '{}', array['key']) $$, 'an empty key keeps the saved one');
reset role;
select is(public.integration_secret('sms'), '{"provider": "msg91", "config": {"template": "t2"}, "secrets": {"key": "secret-key-1234"}}', 'the server has it');
select ok(not exists (select 1 from public.audit_log where detail::text like '%secret-key%'), 'the key is not in the audit log');
select pg_temp.login(:ADMIN);
select throws_ok($$ select public.save_integration('sms', 'fast2sms', '{}', '{}', array['key']) $$, '23514', 'key_needed', 'one company''s key is not carried to another');
select lives_ok($$ select public.set_integration('sms', false) $$, 'the admin switches it off');
reset role;
select is(public.integration_secret('sms'), null, 'and nothing is sent any more');
select is(public.active_integrations(), '{}'::text[], 'nor offered at login');
select pg_temp.login(:OWNER);
select is((select count(*) from public.integrations), 0::bigint, 'a dealer does not see which companies the platform uses');
reset role;
select lives_ok($$ select public.create_tenant('40000000-0000-4000-8000-000000000011', 'X', 'Star', 'star-one', '#123456', null, 'en', 'site-*.example', '1') $$, 'a business opens');
select ok(exists (select 1 from public.tenant_domains where hostname = 'site-star-one.example'), 'the platform may say where the name goes in the address');

-- ------------------------------------------------ the language of the team app
select pg_temp.login(:OWNER);
select lives_ok($$ select public.set_my_language('50000000-0000-4000-8000-00000000000a', 'mr') $$, 'a person chooses their language');
select is((select lang from public.memberships where tenant_id = '50000000-0000-4000-8000-00000000000a' and user_id = (select auth.uid())), 'mr', 'and it stays with them');
reset role;
select is((select count(*) from public.memberships where lang is not null), 1::bigint, 'and with nobody else');
select pg_temp.login(:OWNER);
select throws_ok($$ select public.set_my_language('50000000-0000-4000-8000-00000000000a', 'x; drop') $$, '23514', null, 'only a language code is kept');
reset role; select pg_temp.login(:ADMIN);
select lives_ok($$ select public.save_integration('hosting', 'vercel', '{}', '{"key": "secret-key-9999"}', array['key']) $$, 'the hosting key is kept like the others');
reset role;
select * from finish();
rollback;
