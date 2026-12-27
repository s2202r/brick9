-- What each role can see inside its own tenant, and what the API exposes to people who are not logged in.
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
create function pg_temp.n(q text) returns bigint language plpgsql as $$
declare r bigint; begin execute 'select count(*) from (' || q || ') x' into r; return r; end $$;

grant execute on function pg_temp.n(text) to authenticated;

-- anonymous
select is((select array_agg(c.relname::text) from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'v', 'm', 'p')
  and (has_table_privilege('anon', c.oid, 'select, insert, update, delete, truncate') or has_any_column_privilege('anon', c.oid, 'select, insert, update'))),
  null, 'anonymous has no privilege on any table');
select is((select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')), array['phone_formats', 'platform_identity', 'resolve_host'], 'anonymous can call only three functions');
select is((select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and has_function_privilege('authenticated', p.oid, 'execute') and p.proname in ('take_rate_limit', 'may_receive_code')), null, 'login helpers are server only');
set local role anon;
select throws_ok('select 1 from public.plot_private', '42501', null, 'anonymous cannot reach plot_private');
select throws_ok('select 1 from public.plot_locations', '42501', null, 'anonymous cannot reach plot_locations');
select throws_ok('select 1 from public.leads', '42501', null, 'anonymous cannot reach leads');
select throws_ok('select 1 from public.lead_contacts', '42501', null, 'anonymous cannot reach lead_contacts');
select throws_ok('select 1 from public.visits', '42501', null, 'anonymous cannot reach visits');
reset role;

-- leads: one the agent brought, one company lead given to the agent, one unassigned
insert into public.leads (id, tenant_id, name, source, brought_by_membership_id, owner_membership_id) values
  ('70000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-00000000000a', 'own', 'agent', '60000000-0000-4000-8000-000000000013', '60000000-0000-4000-8000-000000000013'),
  ('70000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-00000000000a', 'company', 'website', null, '60000000-0000-4000-8000-000000000013'),
  ('70000000-0000-4000-8000-000000000003', '50000000-0000-4000-8000-00000000000a', 'unassigned', 'website', null, null);
insert into public.lead_contacts (lead_id, tenant_id, phone)
  select id, tenant_id, '+91900000008' || right(id::text, 1) from public.leads where tenant_id = '50000000-0000-4000-8000-00000000000a';
insert into public.lead_events (tenant_id, lead_id, kind) values
  ('50000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-000000000001', 'created'),
  ('50000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-000000000001', 'duplicate_attempt');

update public.plots set status = 'published' where tenant_id = '50000000-0000-4000-8000-00000000000a';
insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise) values
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000011', 50, '20000000-0000-4000-8000-000000000001', 100);
insert into public.plot_locations (plot_id, tenant_id, lat, lng) select id, tenant_id, 1, 1 from public.plots where tenant_id = '50000000-0000-4000-8000-00000000000a';
insert into public.plot_private (plot_id, tenant_id) select id, tenant_id from public.plots where tenant_id = '50000000-0000-4000-8000-00000000000a';
insert into public.visit_slots (id, tenant_id, starts_at, ends_at, capacity) values ('71000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-00000000000a', '10:00', '11:00', 2);
insert into public.visits (id, tenant_id, lead_id, agent_membership_id, slot_id, visit_date, status) values
  ('72000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-00000000000a', '70000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000013', '71000000-0000-4000-8000-000000000001', current_date, 'awaiting_buyer');
insert into public.visit_plots (tenant_id, visit_id, plot_id, position)
  select tenant_id, '72000000-0000-4000-8000-000000000001', id, 1 from public.plots where tenant_id = '50000000-0000-4000-8000-00000000000a' and status = 'published';

-- agent
select pg_temp.login('40000000-0000-4000-8000-000000000013');
select is(pg_temp.n('select 1 from public.leads'), 2::bigint, 'agent sees only leads they work');
select is(pg_temp.n('select 1 from public.lead_contacts'), 1::bigint, 'agent reads the phone only for the lead they brought');
select is(pg_temp.n('select 1 from public.lead_events'), 1::bigint, 'agent does not see duplicate attempts');
select is(pg_temp.n('select 1 from public.plots'), 1::bigint, 'agent does not see drafts');
select is(pg_temp.n('select 1 from public.plot_private'), 0::bigint, 'agent never sees the seller');
select is(pg_temp.n('select 1 from public.plot_locations'), 0::bigint, 'agent has no exact location before the buyer confirms');
select is(pg_temp.n('select 1 from public.memberships'), 1::bigint, 'agent sees only their own membership');
select is(pg_temp.n('select 1 from public.tenant_rates'), 0::bigint, 'agent does not see rates');
select lives_ok($$insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise) values ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000011', 1, '20000000-0000-4000-8000-000000000001', 1)$$, 'agent can start a draft');
reset role;
update public.visits set status = 'confirmed';
select pg_temp.login('40000000-0000-4000-8000-000000000013');
select is(pg_temp.n('select 1 from public.plot_locations'), 1::bigint, 'agent gets the exact location of that plot after confirmation');
select is(pg_temp.n('select 1 from public.plot_private'), 0::bigint, 'and still not the seller');
reset role;
update public.memberships set status = 'disabled' where id = '60000000-0000-4000-8000-000000000013';
select pg_temp.login('40000000-0000-4000-8000-000000000013');
select is(pg_temp.n('select 1 from public.leads') + pg_temp.n('select 1 from public.plots') + pg_temp.n('select 1 from public.plot_locations'), 0::bigint, 'a disabled agent loses access at once');
reset role;

-- manager
select pg_temp.login('40000000-0000-4000-8000-000000000012');
select is(pg_temp.n('select 1 from public.leads'), 3::bigint, 'manager sees all leads');
select is(pg_temp.n('select 1 from public.tenant_rates'), 0::bigint, 'manager does not see rates');
select throws_ok('update public.plots set price_paise = 1', '42501', null, 'price cannot be sent by a client');
select throws_ok($$update public.plots set status = 'published'$$, '42501', null, 'a plot cannot be published by a direct update');
select throws_ok($$select public.update_member('50000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-000000000012', 'owner', 'active')$$, '42501', null, 'manager cannot promote themselves');
reset role;

-- owner
select pg_temp.login('40000000-0000-4000-8000-000000000011');
select throws_ok('update public.tenants set billing_exempt = true', '42501', null, 'owner cannot exempt themselves from billing');
select throws_ok('select token_hash from public.invites', '42501', null, 'invite hashes are not readable');
select throws_ok($$update public.memberships set role = 'agent'$$, '42501', null, 'roles change only through the function');
select throws_ok($$select public.update_member('50000000-0000-4000-8000-00000000000a', '60000000-0000-4000-8000-000000000011', 'agent', 'active')$$, '23514', 'last_owner', 'the last owner cannot be removed');
select is(pg_temp.n('select 1 from public.state_rules'), 0::bigint, 'an unchecked state rule is not shown to tenants');
reset role;

-- one person, agent in A and owner in B
select pg_temp.login('40000000-0000-4000-8000-000000000021');
select results_eq('select role::text from public.memberships where user_id = auth.uid() order by 1', array['agent', 'owner'], 'one user holds two roles');
select is(pg_temp.n($$select 1 from public.tenant_rates$$), 1::bigint, 'owner rights apply only in B');
select is((select tenant_id from public.tenant_rates), '50000000-0000-4000-8000-00000000000b'::uuid, 'and it is B''s row');
select is(pg_temp.n($$select 1 from public.leads where tenant_id = '50000000-0000-4000-8000-00000000000a'$$), 0::bigint, 'as an agent in A, sees none of A''s other leads');
reset role;

-- append only, even for the server key
select throws_ok('update public.lead_events set kind = ''x''', '42501', null, 'lead events cannot be edited');
select throws_ok('delete from public.lead_events', '42501', null, 'lead events cannot be deleted');
insert into public.audit_log (action, entity) values ('x', 'x');
select throws_ok('update public.audit_log set action = ''y''', '42501', null, 'audit rows cannot be edited');
select throws_ok('delete from public.audit_log', '42501', null, 'audit rows cannot be deleted');

select * from finish();
rollback;
