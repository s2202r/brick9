-- A listing may go live without a paper when the owner says so, and the public page never claims a check that was not made.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
\set A '''50000000-0000-4000-8000-00000000000a'''
\set OWNER_A '''40000000-0000-4000-8000-000000000011'''
\set MANAGER_A '''40000000-0000-4000-8000-000000000012'''
\set OWNER_B '''40000000-0000-4000-8000-000000000021'''
insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise, land_use, inside_municipal, rera_not_needed_reason)
  values (:A, '10000000-0000-4000-8000-000000000011', 777, '20000000-0000-4000-8000-000000000002', 100000, 'residential', true, 'x');
create temp table p as select id, code from public.plots where tenant_id = :A and size_entered = 777;
grant select on p to authenticated;
select pg_temp.login(:OWNER_B);
select throws_ok(format('select public.skip_plot_paper(%L, %L, ''title'')', :A, (select id from p)), '42501', 'not_allowed', 'another business cannot');
reset role; select pg_temp.login(:MANAGER_A);
select throws_ok(format('select public.skip_plot_paper(%L, %L, ''title'')', :A, (select id from p)), '42501', 'not_allowed', 'a manager cannot');
reset role; select pg_temp.login(:OWNER_A);
select throws_ok(format('select public.publish_plot(%L, %L)', :A, (select id from p)), '23514', 'plot_not_ready', 'silence is not enough');
select throws_ok(format('select public.skip_plot_paper(%L, %L, ''rera'')', :A, (select id from p)), '42501', 'not_allowed', 'only papers can be left out this way');
select lives_ok(format('select public.skip_plot_paper(%L, %L, ''title'')', :A, (select id from p)), 'the owner says the title paper is not needed');
select is(public.plot_missing(:A, (select id from p)), array['layout_approval'], 'only the other one is still missing');
select public.skip_plot_paper(:A, (select id from p), 'layout_approval');
select lives_ok(format('select public.publish_plot(%L, %L)', :A, (select id from p)), 'and it goes live');
reset role;
select is(public.public_plot(:A, (select code from p)) -> 'papers', '[]'::jsonb, 'the public page names no checked paper');
select is(public.public_plot(:A, (select code from p)) ->> 'checkedOn', null, 'and no date');
select is((select count(*) from public.audit_log where action = 'skip_check'), 2::bigint, 'who said so is kept');
update public.plot_checks set document_path = 'x', checked_on = current_date - 2 where plot_id = (select id from p) and kind = 'title';
select is(public.public_plot(:A, (select code from p)) -> 'papers', '["title"]'::jsonb, 'a document put on file later counts as checked');
select pg_temp.login(:OWNER_A);
select public.skip_plot_paper(:A, (select id from p), 'title');
reset role;
select is((select not_needed from public.plot_checks where plot_id = (select id from p) and kind = 'title'), false, 'a checked paper is not unmarked');
select * from finish();
rollback;
