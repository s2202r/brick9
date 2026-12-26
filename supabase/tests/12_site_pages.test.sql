-- Menu pages, testimonials, jobs and what visitors send.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
grant execute on all functions in schema pg_temp to authenticated;
\set A '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set OWNER '''40000000-0000-4000-8000-000000000011'''
\set MANAGER '''40000000-0000-4000-8000-000000000012'''
\set AGENT '''40000000-0000-4000-8000-000000000013'''
\set AREA '''10000000-0000-4000-8000-000000000012'''

select is((select array_agg(r || ' ' || p.proname order by 1) from pg_proc p, unnest(array['anon', 'authenticated']) r where p.pronamespace = 'public'::regnamespace and p.proname in ('send_enquiry', 'close_enquiry', 'enquiry_to_lead', 'export_buyer', 'erase_buyer') and has_function_privilege(r, p.oid, 'execute')),
  array['authenticated close_enquiry', 'authenticated enquiry_to_lead', 'authenticated erase_buyer', 'authenticated export_buyer'], 'visitors reach the form only through the server');
select ok(not has_function_privilege('authenticated', 'private.export_buyer(uuid, uuid)', 'execute') and not has_function_privilege('authenticated', 'private.enquiry_for(uuid, uuid)', 'execute'), 'the parts behind them are closed');

select pg_temp.login(:OWNER);
select lives_ok(format('insert into public.site_items (tenant_id, kind, title, body, permitted_at) values (%L, ''testimonial'', ''Sample Buyer'', ''Sample words'', now())', :A), 'an owner adds a customer''s words');
select throws_ok(format('insert into public.site_items (tenant_id, kind, title, body) values (%L, ''testimonial'', ''Sample Buyer'', ''Sample words'')', :A), '23514', null, 'but not without saying that the customer agreed');
select lives_ok(format('insert into public.site_items (tenant_id, kind, title, body) values (%L, ''job'', ''Sample Job'', ''Sample work'')', :A), 'and a job');
select throws_ok(format('insert into public.site_items (tenant_id, kind, title, body) values (%L, ''job'', ''Sample Job'', ''Sample work'')', :B), '42501', null, 'not on another broker''s site');
select throws_ok(format('update public.tenant_settings set site_pages = array[''casino''] where tenant_id = %L', :A), '23514', null, 'only pages that exist');
reset role;
select pg_temp.login(:MANAGER);
select throws_ok(format('insert into public.site_items (tenant_id, kind, title, body) values (%L, ''job'', ''Sample Job'', ''Sample work'')', :A), '42501', null, 'a manager does not write the website');
reset role;

select is(jsonb_array_length(public.public_site(:A) -> 'jobs') || '/' || jsonb_array_length(public.public_site(:A) -> 'testimonials') || '/' || jsonb_array_length(public.public_site(:B) -> 'jobs'), '1/1/0', 'the website gets its own jobs and words');
select cmp_ok(jsonb_array_length(public.public_site(:A) -> 'units'), '>=', 3, 'and the units for the converter');

select lives_ok(format('select public.send_enquiry(%L, ''namuna.localhost'', ''requirement'', ''Sample Asker'', ''+919000000071'', ''villa'', %L, 5000000000, null, ''near a road'', ''I agree'')', :A, :AREA), 'a visitor sends a need');
select lives_ok(format('select public.send_enquiry(%L, ''namuna.localhost'', ''job'', ''Sample Worker'', ''+919000000072'', null, null, null, (select id from public.site_items where kind = ''job'' and tenant_id = %L), '''', ''I agree'')', :A, :A), 'or asks for a job');
select throws_ok(format('select public.send_enquiry(%L, ''udaharan.localhost'', ''requirement'', ''Sample Asker'', ''+919000000071'', null, null, null, null, '''', ''I agree'')', :A), '42501', null, 'not from another site');
select throws_ok(format('select public.send_enquiry(%L, ''udaharan.localhost'', ''job'', ''Sample Worker'', ''+919000000071'', null, null, null, (select id from public.site_items where kind = ''job'' and tenant_id = %L), '''', ''I agree'')', :B, :A), '22023', null, 'nor for another broker''s job');
update public.tenant_settings set site_pages = array['careers'] where tenant_id = :A;
select throws_ok(format('select public.send_enquiry(%L, ''namuna.localhost'', ''property'', ''Sample Asker'', ''+919000000071'', null, null, null, null, '''', ''I agree'')', :A), '42501', null, 'a page that is off takes nothing');
select is((select count(*)::int from public.alerts where tenant_id = :A and kind = 'enquiry'), 2, 'the office is told each time');

select pg_temp.login(:AGENT);
select is((select count(*)::int from public.enquiries), 0, 'an agent does not see them');
select throws_ok(format('select public.close_enquiry(%L, gen_random_uuid())', :A), '42501', null, 'or close them');
reset role;
select pg_temp.login(:MANAGER);
select is((select count(*)::int from public.enquiries), 2, 'a manager does');
select ok((public.enquiry_to_lead(:A, (select id from public.enquiries where kind = 'requirement'), :AREA) ->> 'lead') is not null, 'and turns a need into a lead');
select throws_ok(format('select public.enquiry_to_lead(%L, (select id from public.enquiries where kind = ''requirement''), %L)', :A, :AREA), '23514', null, 'once');
select throws_ok(format('select public.enquiry_to_lead(%L, (select id from public.enquiries where kind = ''job''), %L)', :A, :AREA), '23514', null, 'and never a job');
select lives_ok(format('select public.close_enquiry(%L, (select id from public.enquiries where kind = ''job''))', :A), 'the rest are closed');
reset role;
select is((select count(*)::int from public.consents c join public.enquiries e on e.lead_id = c.lead_id where c.wording = 'I agree'), 1, 'the lead keeps what the buyer agreed to');

insert into public.privacy_requests (id, tenant_id, kind, name, phone) values ('00000000-0000-4000-8000-0000000000e1', :A, 'copy', 'x', '+919000000072'), ('00000000-0000-4000-8000-0000000000e2', :A, 'erase', 'x', '+919000000072');
select pg_temp.login(:OWNER);
select is(public.export_buyer(:A, '00000000-0000-4000-8000-0000000000e1') -> 'sentFromWebsite' -> 0 ->> 'job', 'Sample Job', 'a copy of one''s details includes what was sent');
select is(public.erase_buyer(:A, '00000000-0000-4000-8000-0000000000e2'), true, 'and deleting them deletes it');
reset role;
select is((select count(*)::int from public.enquiries where tenant_id = :A and phone = '+919000000072'), 0, 'nothing is left');
update public.enquiries set handled_at = now() - interval '181 days' where tenant_id = :A;
select private.delete_old_enquiries();
select is((select count(*)::int from public.enquiries where tenant_id = :A), 0, 'finished ones go after 180 days');

update public.tenants set status = 'suspended' where id = :A;
select throws_ok(format('select public.send_enquiry(%L, ''namuna.localhost'', ''job'', ''Sample Worker'', ''+919000000072'', null, null, null, (select id from public.site_items where kind = ''job'' and tenant_id = %L), '''', ''I agree'')', :A, :A), '42501', null, 'a suspended broker gets none');
select * from finish();
rollback;
