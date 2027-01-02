begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create temporary table who as select m.user_id as id, m.tenant_id from public.memberships m where m.role = 'owner' and m.tenant_id = '50000000-0000-4000-8000-00000000000a';
insert into auth.users (id, aud, role, email, email_confirmed_at) values ('49000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'owner@example.com', now());

select public.start_own_email(id, 'owner@example.com', 'right') from who;
select is(public.check_own_email(id, 'wrong'), null, 'a wrong code opens nothing') from who;
select ok(exists(select 1 from auth.users where email = 'owner@example.com'), 'and makes no room');
select is(public.check_own_email(id, 'right'), 'owner@example.com', 'the right one gives the address') from who;
select ok(not exists(select 1 from auth.users where email = 'owner@example.com'), 'an unused account with that address makes room');
select throws_ok(format('select public.finish_own_email(%L)', id), 'not_allowed', 'nothing is taken over before the address is confirmed') from who;
update auth.users u set email = 'owner@example.com', email_confirmed_at = now() from who where u.id = who.id;
select public.finish_own_email(id) from who;
select is((select m.email from public.memberships m join who on m.user_id = who.id and m.tenant_id = who.tenant_id), 'owner@example.com', 'the team knows the address');
select ok(public.may_receive_email_code('owner@example.com', tenant_id), 'so a login code may go there') from who;
select ok(exists(select 1 from public.audit_log a join who on a.tenant_id = who.tenant_id and a.actor_user_id = who.id where a.action = 'login_email'), 'it is in the log, without the address');

select public.start_own_email(id, 'new@example.com', 'right') from who;
do $$ begin for i in 1..5 loop perform public.check_own_email(id, 'wrong') from who; end loop; end $$;
select is(public.check_own_email(id, 'right'), null, 'after five wrong tries the right code is refused too') from who;
select public.start_own_email(id, 'new@example.com', 'right') from who;
update public.login_email_codes set expires_at = now();
select is(public.check_own_email(id, 'right'), null, 'an old code is refused') from who;

create temporary table other as select u.id from auth.users u join public.memberships m on m.user_id = u.id where u.id not in (select id from who) limit 1;
update auth.users u set email = 'taken@example.com', email_confirmed_at = now(), phone = null from other where u.id = other.id;
select public.start_own_email(id, 'taken@example.com', 'right') from who;
select throws_ok(format('select public.check_own_email(%L, %L)', id, 'right'), 'email_taken', 'an account that is in a team keeps its address') from who;
select ok(exists(select 1 from auth.users u join other on u.id = other.id), 'and is still there');

select ok(not has_table_privilege('authenticated', 'public.login_email_codes', 'select') and not has_table_privilege('anon', 'public.login_email_codes', 'select'), 'nobody reads the codes');
select ok(not has_function_privilege('authenticated', 'public.start_own_email(uuid, text, text)', 'execute') and not has_function_privilege('authenticated', 'public.check_own_email(uuid, text)', 'execute') and not has_function_privilege('authenticated', 'public.finish_own_email(uuid)', 'execute'), 'only the server calls them');
select * from finish();
rollback;
