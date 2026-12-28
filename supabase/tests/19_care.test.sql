-- Property care: who sees what, the steps of a job, credits, the land owner's page and the visits that make themselves.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.g(k text) returns uuid language sql as $$ select nullif(current_setting('t.' || k, true), '')::uuid $$;
create function pg_temp.keep(k text, v uuid) returns void language sql as $$ select set_config('t.' || k, v::text, true) $$;
grant execute on all functions in schema pg_temp to authenticated;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set OWNER '''40000000-0000-4000-8000-000000000011'''
\set MANAGER '''40000000-0000-4000-8000-000000000012'''
\set AGENT '''40000000-0000-4000-8000-000000000013'''
\set PARTNER '''40000000-0000-4000-8000-000000000021'''
\set ADMIN '''40000000-0000-4000-8000-000000000001'''
\set MAGENT '''60000000-0000-4000-8000-000000000013'''
\set MPARTNER '''60000000-0000-4000-8000-000000000014'''
\set AREA '''10000000-0000-4000-8000-000000000011'''
\set PHONE '''+919811100001'''

select is((select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname like 'care\_%' and c.relkind = 'r' and not c.relrowsecurity), 0, 'every table has row security');
select is((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like '%care%') and has_function_privilege('anon', p.oid, 'execute')), 0, 'a visitor calls nothing directly');
select is((select count(*)::int from pg_proc p where p.pronamespace = 'public'::regnamespace and (p.proname like 'care\_client\_%' or p.proname = 'request_care') and has_function_privilege('authenticated', p.oid, 'execute')), 0, 'and a signed-in user not the ones for visitors');
select is((select count(*)::int from pg_class c where c.relnamespace = 'public'::regnamespace and c.relname like 'care\_%' and c.relkind = 'r' and c.relname <> 'care_services' and has_any_column_privilege('authenticated', c.oid, 'insert, update')), 0, 'only services are written without a function');

-- Services
select pg_temp.login(:MANAGER);
select throws_ok(format('insert into public.care_services (tenant_id, kind, name) values (%L, ''check'', ''Jaanch'')', :T), '42501', null, 'a manager cannot set services');
reset role; select pg_temp.login(:OWNER);
insert into public.care_services (tenant_id, kind, name, price_paise) values (:T, 'check', 'Plot jaanch', 250000);
insert into public.care_services (tenant_id, kind, name, months) values (:T, 'care', 'Dekhbhal', 3);
select throws_ok(format('insert into public.care_services (tenant_id, kind, name) values (%L, ''care'', ''No months'')', :T), '23514', null, 'regular care needs a rhythm');
select throws_ok(format('insert into public.care_services (tenant_id, kind, name) values (%L, ''check'', ''Mine'')', :B), '42501', null, 'nor another dealer''s');
reset role;
select is(jsonb_array_length(public.public_site(:T) -> 'services'), 2, 'the website reads them');

-- A request from the website
select pg_temp.keep('check', (select id from public.care_services where kind = 'check')); select pg_temp.keep('care', (select id from public.care_services where kind = 'care'));
select throws_ok(format('select public.request_care(%L, ''udaharan.localhost'', %L, ''Dev'', %L, %L, ''plot'', ''Plot 7'', '''', ''yes'')', :T, pg_temp.g('check'), :PHONE, :AREA), '42501', 'not_allowed', 'the address must be this dealer''s');
select throws_ok(format('select public.request_care(%L, ''udaharan.localhost'', %L, ''Dev'', %L, null, ''plot'', ''Plot 7'', '''', ''yes'')', :B, pg_temp.g('check'), :PHONE), '22023', 'not_found', 'and the service too');
select lives_ok(format('select public.request_care(%L, ''namuna.localhost'', %L, ''Dev'', %L, %L, ''plot'', ''Plot 7'', ''Near the well'', ''yes'')', :T, pg_temp.g('check'), :PHONE, :AREA), 'a land owner asks for a check');
select lives_ok(format('select public.request_care(%L, ''namuna.localhost'', %L, ''Other name'', %L, null, ''plot'', ''Plot 7'', '''', ''yes'')', :T, pg_temp.g('care'), :PHONE), 'and for regular care');
select results_eq('select name from public.care_clients', array['Dev'], 'one number is one person, and a visitor cannot rename them');
select is((select count(*)::int from public.alerts where kind = 'care_request'), 2, 'the office hears of both');
select is((select count(*)::int from public.care_links), 0, 'no page opens for an unproven number');
select pg_temp.keep('job', (select id from public.care_jobs)); select pg_temp.keep('property', (select property_id from public.care_jobs)); select pg_temp.keep('client', (select id from public.care_clients));

-- Price and yes
select pg_temp.login(:AGENT);
select is((select count(*)::int from public.care_jobs) + (select count(*)::int from public.care_properties) + (select count(*)::int from public.care_clients), 0, 'an agent sees nothing without a job');
select throws_ok(format('select public.quote_care_job(%L, %L, 250000, '''')', :T, pg_temp.g('job')), '42501', 'not_allowed', 'and sets no price');
reset role; select pg_temp.login(:PARTNER);
select is((select count(*)::int from public.care_jobs) + (select count(*)::int from public.care_clients) + (select count(*)::int from public.care_services), 0, 'another dealer sees nothing');
select throws_ok(format('select public.quote_care_job(%L, %L, 250000, '''')', :B, pg_temp.g('job')), '42501', 'not_allowed', 'and cannot reach the job through their own business');
reset role; select pg_temp.login(:MANAGER);
select throws_ok(format('select public.assign_care_job(%L, %L, %L, current_date + 1)', :T, pg_temp.g('job'), :MAGENT), '23514', 'care_wrong_step', 'no work before a yes');
select public.quote_care_job(:T, pg_temp.g('job'), 250000, 'Visit and report');
select throws_ok(format('select public.accept_care_job(%L, %L, '' '')', :T, pg_temp.g('job')), '23514', 'reason_needed', 'a yes by phone is written down');
select is(public.issue_care_link(:T, pg_temp.g('client'), encode(sha256('token-one'::bytea), 'hex')), :PHONE, 'the office makes the link');
reset role;
select is(public.care_client_page(:B, 'token-one'), null, 'the link opens nothing at another dealer');
select is(public.care_client_page(:T, 'token-two'), null, 'and nothing with another word');
select is(jsonb_path_query_first(public.care_client_page(:T, 'token-one'), '$.properties[*].jobs[*] ? (@.status == "quoted").pricePaise')::int, 250000, 'the land owner reads the price');
select throws_ok(format('select public.care_client_answer(%L, ''token-one'', ''job'', %L, true, 200000, ''ok'')', :T, pg_temp.g('job')), '23514', 'care_changed', 'a price that is not the shown one is refused');
select throws_ok(format('select public.care_client_answer(%L, ''nope'', ''job'', %L, true, 250000, ''ok'')', :T, pg_temp.g('job')), '42501', 'not_allowed', 'so is a wrong key');
select lives_ok(format('select public.care_client_answer(%L, ''token-one'', ''job'', %L, true, 250000, ''I agree'')', :T, pg_temp.g('job')), 'yes');
select results_eq('select accepted_by, accepted_text from public.care_bills', $$values ('client', 'I agree')$$, 'the words are kept');

-- Papers, credits and the agent
insert into storage.objects (bucket_id, name) select 'care', :T || '/' || pg_temp.g('property') || '/' || f from unnest(array['paper-10000000-0000-4000-8000-0000000000aa.pdf', 'paper-10000000-0000-4000-8000-0000000000ab.pdf', 'photo-10000000-0000-4000-8000-0000000000a1.webp', 'photo-10000000-0000-4000-8000-0000000000a2.webp', 'photo-10000000-0000-4000-8000-0000000000a3.webp', 'photo-10000000-0000-4000-8000-0000000000a4.webp', 'photo-10000000-0000-4000-8000-0000000000a5.webp']) f;
select set_config('t.dir', :T || '/' || pg_temp.g('property') || '/', true);
select pg_temp.login(:OWNER);
select throws_ok(format('select public.assign_care_job(%L, %L, %L, current_date + 1)', :T, pg_temp.g('job'), :MAGENT), '23514', 'care_needs_ownership', 'nobody goes without a paper that shows the owner');
select throws_ok(format('select public.add_care_paper(%L, %L, ''ownership'', %L)', :T, pg_temp.g('property'), current_setting('t.dir') || 'photo-10000000-0000-4000-8000-0000000000a1.webp'), '22023', 'bad_value', 'a photo is not a paper');
select public.add_care_paper(:T, pg_temp.g('property'), 'ownership', current_setting('t.dir') || 'paper-10000000-0000-4000-8000-0000000000aa.pdf');
reset role; update public.tenants set billing_exempt = false where id = :T;
insert into public.credit_ledger (tenant_id, kind, delta, note) select :T, 'adjust', -private.credit_balance(:T), 'test' where private.credit_balance(:T) <> 0;
select pg_temp.login(:OWNER);
select throws_ok(format('select public.assign_care_job(%L, %L, %L, current_date + 1)', :T, pg_temp.g('job'), :MAGENT), '23514', 'care_no_credits', 'without credits no job starts');
select throws_ok(format('select public.save_care_credits(0, 0, 0)'), '42501', 'not_allowed', 'and a dealer cannot change what it costs');
reset role; select pg_temp.login(:ADMIN); select public.save_care_credits(2, 1, 0);
select is((select count(*)::int from public.care_jobs) + (select count(*)::int from public.care_clients) + (select count(*)::int from public.care_bills), 0, 'the platform sees no job, person or price');
reset role; insert into public.credit_ledger (tenant_id, kind, delta, note) values (:T, 'adjust', 3, 'test');
select pg_temp.login(:OWNER);
select throws_ok(format('select public.assign_care_job(%L, %L, %L, current_date - 1)', :T, pg_temp.g('job'), :MAGENT), '23514', 'care_date_wrong', 'not for yesterday');
select throws_ok(format('select public.assign_care_job(%L, %L, ''60000000-0000-4000-8000-000000000021'', current_date + 1)', :T, pg_temp.g('job')), '42501', 'not_allowed', 'nor to another dealer''s person');
select lives_ok(format('select public.assign_care_job(%L, %L, %L, current_date + 1)', :T, pg_temp.g('job'), :MPARTNER), 'the job is given');
select lives_ok(format('select public.assign_care_job(%L, %L, %L, current_date + 1)', :T, pg_temp.g('job'), :MAGENT), 'and then to somebody else');
reset role;
select is(private.credit_balance(:T), 1::int::bigint::int, 'the credits go once, as many as the admin set');
select is((select count(*)::int from public.alerts where kind = 'care_assigned'), 2, 'both people heard');

-- On the land
select pg_temp.login(:PARTNER);
select is((select count(*)::int from public.care_jobs) + (select count(*)::int from public.care_properties), 0, 'the first one no longer sees it');
reset role; select pg_temp.login(:AGENT);
select is((select label from public.care_properties), 'Plot 7', 'the agent sees the land');
select is((select count(*)::int from public.care_clients) + (select count(*)::int from public.care_bills) + (select count(*)::int from public.care_papers) + (select count(*)::int from public.care_receipts), 0, 'but not the person, the price or the ownership paper');
select is((select count(*)::int from storage.objects where bucket_id = 'care' and name like '%paper-%'), 0, 'nor its file');
select public.start_care_job(:T, pg_temp.g('job'));
select throws_ok(format('select public.add_care_photo(%L, %L, ''corner1'', %L)', :T, pg_temp.g('job'), current_setting('t.dir') || 'photo-10000000-0000-4000-8000-0000000000a1.webp'), '23514', 'care_not_there', 'no photo before arriving');
select is(public.care_arrive(:T, pg_temp.g('job'), 30.30, 78.03, 80) ->> 'why', 'weak_gps', 'a vague place does not count');
select is((public.care_arrive(:T, pg_temp.g('job'), 30.30, 78.03, 12) ->> 'ok')::boolean, true, 'a good one does');
select throws_ok(format('select public.care_place_reason(%L, %L, ''no signal'')', :T, pg_temp.g('job')), '42501', 'not_allowed', 'an agent cannot excuse the place');
select throws_ok(format('select public.submit_care_job(%L, %L)', :T, pg_temp.g('job')), '23514', 'care_answers_missing', 'an empty report is refused');
select throws_ok(format('select public.save_care_report(%L, %L, ''[{"item":"legal_title","answer":"ok"}]'', '''')', :T, pg_temp.g('job')), '22023', 'bad_value', 'only the known questions');
select public.save_care_report(:T, pg_temp.g('job'), (select jsonb_agg(jsonb_build_object('item', i, 'answer', case when i = 'occupied' then 'problem' else 'ok' end, 'note', '')) from unnest(array['same_plot', 'road', 'occupied', 'boundary', 'size', 'layout', 'around', 'risks']) i), 'Seen');
select throws_ok(format('select public.submit_care_job(%L, %L)', :T, pg_temp.g('job')), '23514', 'care_answers_missing', 'a problem needs words');
select public.save_care_report(:T, pg_temp.g('job'), '[{"item":"occupied","answer":"problem","note":"Bricks lie there"}]', 'Seen');
select throws_ok(format('select public.submit_care_job(%L, %L)', :T, pg_temp.g('job')), '23514', 'care_photos_missing', 'and the corners are needed');
select public.add_care_photo(:T, pg_temp.g('job'), 'corner' || n, current_setting('t.dir') || 'photo-10000000-0000-4000-8000-0000000000a' || n || '.webp') from generate_series(1, 4) n;
select throws_ok(format('select public.add_care_photo(%L, %L, ''road'', %L)', :T, pg_temp.g('job'), current_setting('t.dir') || 'photo-10000000-0000-4000-8000-0000000000ff.webp'), '22023', 'bad_value', 'a file that is not there is refused');
select lives_ok(format('select public.submit_care_job(%L, %L)', :T, pg_temp.g('job')), 'handed in');
select throws_ok(format('select public.save_care_report(%L, %L, ''[]'', ''Changed'')', :T, pg_temp.g('job')), '23514', 'care_wrong_step', 'after that the agent changes nothing');
select throws_ok(format('select public.send_care_report(%L, %L)', :T, pg_temp.g('job')), '42501', 'not_allowed', 'and does not send it');
reset role;
select is(jsonb_path_query_first(public.care_client_page(:T, 'token-one'), '$.properties[*].jobs[*] ? (@.status == "submitted").report'), 'null'::jsonb, 'the land owner sees nothing of it yet');
select is(public.care_client_file(:T, 'token-one', (select id from public.care_photos limit 1)), null, 'nor a photo');
select pg_temp.login(:MANAGER);
select public.return_care_job(:T, pg_temp.g('job'), 'Which bricks?');
reset role; select pg_temp.login(:AGENT); select public.submit_care_job(:T, pg_temp.g('job'));
reset role; select pg_temp.login(:MANAGER); select public.send_care_report(:T, pg_temp.g('job'));
select throws_ok(format('select public.save_care_report(%L, %L, ''[]'', ''Changed'')', :T, pg_temp.g('job')), '23514', 'care_wrong_step', 'a sent report never changes');
select throws_ok(format('select public.remove_care_photo(%L, %L, (select id from public.care_photos limit 1))', :T, pg_temp.g('job')), '23514', 'care_wrong_step', 'nor its photos');
select throws_ok('update public.care_jobs set summary = ''x''', '42501', null, 'nor through the table');
select is((select lat from public.care_properties where id = pg_temp.g('property')), 30.30::double precision, 'the first visit gives the land its point');
reset role;
select is(jsonb_array_length(jsonb_path_query_first(public.care_client_page(:T, 'token-one'), '$.properties[*].jobs[*] ? (@.status == "sent").report.photos')), 4, 'now the land owner has it');
select isnt(public.care_client_file(:T, 'token-one', (select id from public.care_photos limit 1)), null, 'with the photos');
select is(jsonb_path_exists(public.care_client_page(:T, 'token-one'), '$.**.arrived_lat') or jsonb_path_exists(public.care_client_page(:T, 'token-one'), '$.**.path'), false, 'and no point or file name in it');
select pg_temp.login(:AGENT);
select is((select count(*)::int from public.care_properties) + (select count(*)::int from public.care_photos), 0, 'the agent''s work is over, and the land is out of sight');

-- Money
reset role; select pg_temp.login(:OWNER);
select is((select due_paise from public.care_dues(:T) where job_id = pg_temp.g('job')), 250000::bigint, 'the price is due');
select public.add_care_cost(:T, pg_temp.g('job'), 'Taxi', 50000, null);
select is((select due_paise from public.care_dues(:T) where job_id = pg_temp.g('job')), 250000::bigint, 'a cost does not count before a yes');
reset role;
select public.care_client_answer(:T, 'token-one', 'cost', (select id from public.care_costs), true, 50000, '');
select pg_temp.login(:OWNER);
select throws_ok(format('select public.remove_care_cost(%L, (select id from public.care_costs))', :T), '23514', 'care_wrong_step', 'a cost with a yes stays');
select public.add_care_receipt(:T, pg_temp.g('job'), 300000, 'upi', current_date - 1, '');
select throws_ok(format('select public.add_care_receipt(%L, %L, -400000, ''upi'', current_date - 1, ''wrong'')', :T, pg_temp.g('job')), '22023', 'bad_value', 'no more goes back than came');
select throws_ok(format('select public.add_care_receipt(%L, %L, -1000, ''upi'', current_date - 1, '''')', :T, pg_temp.g('job')), '23514', null, 'a correction says why');
select is((select due_paise from public.care_dues(:T) where job_id = pg_temp.g('job')), 0::bigint, 'paid');
reset role;
select throws_ok('delete from public.care_receipts', '42501', null, 'receipts are never removed');

-- Visits that make themselves
select pg_temp.keep('plan', (select id from public.care_plans)); select pg_temp.keep('land', (select property_id from public.care_plans));
select pg_temp.login(:OWNER);
select public.save_care_plan(:T, pg_temp.g('land'), pg_temp.g('plan'), 'care', 'Dekhbhal', 3, 100000, current_date + 3);
reset role;
select is((select count(*)::int from public.care_jobs where kind = 'care'), 0, 'an offer makes no visit');
select public.care_client_answer(:T, 'token-one', 'plan', pg_temp.g('plan'), true, 100000, 'I agree');
select results_eq('select status, due_on from public.care_jobs where kind = ''care''', $$values ('accepted', current_date + 3)$$, 'a yes makes the first');
select is((select next_on from public.care_plans), (current_date + 3 + interval '3 months')::date, 'and sets the next');
update public.care_plans set next_on = current_date;
select private.make_care_jobs();
select is((select count(*)::int from public.care_jobs where kind = 'care'), 1, 'a visit still open does not get a second one behind it');
update public.care_jobs set due_on = current_date - 3 where kind = 'care';
select private.make_care_jobs(); select private.make_care_jobs();
select is((select count(*)::int from public.alerts where kind = 'care_late'), 1, 'a late one is told once');
update public.care_jobs set status = 'cancelled' where kind = 'care';
select private.make_care_jobs();
select is((select count(*)::int from public.care_jobs where kind = 'care' and status = 'accepted'), 1, 'then the next one comes');
select pg_temp.login(:OWNER);
select public.save_care_plan(:T, pg_temp.g('land'), pg_temp.g('plan'), 'care', 'Dekhbhal', 3, 120000, current_date + 60);
select is((select status from public.care_plans), 'offered', 'a new price needs a new yes');
select public.move_care_plan(:T, pg_temp.g('plan'), 'active', 'On the phone');
select throws_ok(format('select public.assign_care_job(%L, (select id from public.care_jobs where kind = ''care'' and status = ''accepted''), %L, current_date + 1)', :T, :MAGENT), '23514', 'care_needs_ownership', 'each land needs its own paper');
select public.cancel_care_job(:T, (select id from public.care_jobs where kind = 'care' and status = 'accepted'), 'test');

-- Another job, without credits, agreed by phone
select pg_temp.keep('work', public.new_care_job(:T, pg_temp.g('property'), 'work', 'Tarbandi', '', 900000, ''));
select public.accept_care_job(:T, pg_temp.g('work'), 'Call today');
select throws_ok(format('select public.assign_care_job(%L, %L, %L, current_date + 1)', :T, pg_temp.g('work'), :MAGENT), '23514', 'care_needs_permission', 'a yes by phone needs a signed paper');
select public.add_care_paper(:T, pg_temp.g('property'), 'permission', current_setting('t.dir') || 'paper-10000000-0000-4000-8000-0000000000ab.pdf');
select public.assign_care_job(:T, pg_temp.g('work'), :MAGENT, current_date + 1);
reset role;
select is((select count(*)::int from public.credit_ledger where care_job_id = pg_temp.g('work')), 0, 'work at zero credits leaves no line');
select pg_temp.login(:AGENT); select public.start_care_job(:T, pg_temp.g('work'));
select is(public.care_arrive(:T, pg_temp.g('work'), 30.31, 78.03, 12) ->> 'why', 'too_far', 'a known point is checked');
reset role; select pg_temp.login(:MANAGER);
select lives_ok(format('select public.care_place_reason(%L, %L, ''No signal in the valley'')', :T, pg_temp.g('work')), 'the office may go on with a reason');

-- Selling, and the end of a link
reset role;
select public.care_client_sell(:T, 'token-one', pg_temp.g('property'), 'yes'); select public.care_client_sell(:T, 'token-one', pg_temp.g('property'), 'yes');
select is((select count(*)::int from public.enquiries where phone = :PHONE), 1, 'a wish to sell arrives once');
select pg_temp.login(:OWNER);
select public.close_care_links(:T, pg_temp.g('client'));
reset role;
select is(public.care_client_page(:T, 'token-one'), null, 'a closed link opens nothing');

-- Forgetting the person
insert into public.privacy_requests (id, tenant_id, name, phone, kind) values ('a1000000-0000-4000-8000-000000000001', :T, 'Dev', :PHONE, 'erase');
select pg_temp.login(:OWNER);
select is(jsonb_array_length(public.export_buyer(:T, 'a1000000-0000-4000-8000-000000000001') -> 'propertyCare'), 2, 'a copy of the details has both lands');
select throws_ok(format('select public.erase_buyer(%L, ''a1000000-0000-4000-8000-000000000001'')', :T), '23514', 'care_open', 'not while a job runs');
select public.cancel_care_job(:T, pg_temp.g('work'), 'test');
select is((select count(*)::int from public.care_files_of(:T, 'a1000000-0000-4000-8000-000000000001')), 7, 'their files are listed for removal');
select ok(public.erase_buyer(:T, 'a1000000-0000-4000-8000-000000000001'), 'then the person is forgotten');
reset role;
select results_eq('select name, phone from public.care_clients', $$values ('—', null::text)$$, 'without a name or number');
select is((select count(*)::int from public.care_photos) + (select count(*)::int from public.care_papers) + (select count(*)::int from public.care_properties where label <> '—' or lat is not null or details <> '' or consent <> '') + (select count(*)::int from public.care_answers where note <> ''), 0, 'photos, papers, place and notes are gone');
select is((select count(*)::int from public.care_receipts), 1, 'the money stays on record');

-- A flat: other questions, two photos, and a caretaker
select pg_temp.login(:OWNER);
select pg_temp.keep('flat', public.add_care_property(:T, 'Asha', '+919811100002', null, 'apartment', 'Flat 4B', '', null, null));
select throws_ok(format('select public.add_care_property(%L, ''Asha'', ''+919811100002'', null, ''project'', ''All'', '''', null, null)', :T), '23514', null, 'a whole project is not a property to look after');
select pg_temp.keep('fcheck', public.new_care_job(:T, pg_temp.g('flat'), 'check', 'Jaanch', '', 100000, ''));
reset role;
insert into storage.objects (bucket_id, name) select 'care', :T || '/' || pg_temp.g('flat') || '/' || f from unnest(array['photo-10000000-0000-4000-8000-0000000000b1.webp', 'photo-10000000-0000-4000-8000-0000000000b2.webp']) f;
update public.care_jobs set status = 'started', agent_membership_id = :MAGENT, arrived_at = now() where id = pg_temp.g('fcheck');
select pg_temp.login(:AGENT);
select throws_ok(format('select public.save_care_report(%L, %L, ''[{"item":"boundary","answer":"ok"}]'', '''')', :T, pg_temp.g('fcheck')), '22023', 'bad_value', 'a flat has no boundary to look at');
select public.save_care_report(:T, pg_temp.g('fcheck'), (select jsonb_agg(jsonb_build_object('item', i, 'answer', 'ok', 'note', '')) from unnest(array['same_plot', 'occupied', 'building', 'doors', 'utilities', 'notices', 'size', 'layout', 'around', 'risks']) i), '');
select public.add_care_photo(:T, pg_temp.g('fcheck'), 'front', :T || '/' || pg_temp.g('flat') || '/photo-10000000-0000-4000-8000-0000000000b1.webp');
select throws_ok(format('select public.submit_care_job(%L, %L)', :T, pg_temp.g('fcheck')), '23514', 'care_photos_missing', 'the door is needed');
reset role; select pg_temp.login(:OWNER);
select throws_ok(format('select public.save_care_property(%L, %L, null, ''plot'', ''Flat 4B'', '''', null, null)', :T, pg_temp.g('flat')), '23514', 'care_answering', 'the kind stays while somebody answers');
reset role; select pg_temp.login(:AGENT);
select public.add_care_photo(:T, pg_temp.g('fcheck'), 'door', :T || '/' || pg_temp.g('flat') || '/photo-10000000-0000-4000-8000-0000000000b2.webp');
select lives_ok(format('select public.submit_care_job(%L, %L)', :T, pg_temp.g('fcheck')), 'then it is complete');
select throws_ok(format('select public.save_caretaker(%L, null, ''Ram'', ''+919811100003'', '''', null)', :T), '42501', 'not_allowed', 'an agent keeps no caretakers');
reset role; select pg_temp.login(:OWNER);
select public.save_caretaker(:T, null, 'Ram', '+919811100003', '', current_date - 1);
select public.save_care_plan(:T, pg_temp.g('flat'), null, 'caretaker', 'Caretaker', 1, 900000, current_date + 20);
select throws_ok(format('select public.save_care_plan(%L, %L, null, ''caretaker'', ''Caretaker'', 3, 900000, current_date + 20)', :T, pg_temp.g('flat')), '23514', null, 'a caretaker is paid by the month');
select public.set_plan_caretaker(:T, (select id from public.care_plans where kind = 'caretaker'), (select id from public.care_caretakers), 'live_in');
select throws_ok(format('select public.set_plan_caretaker(%L, %L, (select id from public.care_caretakers), ''day'')', :T, pg_temp.g('plan')), '23514', 'care_wrong_step', 'plain visits have none');
select throws_ok(format('select public.remove_caretaker(%L, (select id from public.care_caretakers))', :T), '23514', 'caretaker_busy', 'one at work is not removed');
select public.issue_care_link(:T, (select client_id from public.care_properties where id = pg_temp.g('flat')), encode(sha256('token-two'::bytea), 'hex'));
reset role;
select is(jsonb_path_query_first(public.care_client_page(:T, 'token-two'), '$.properties[0].plans[0]') - 'id' - 'next' - 'name' - 'status', '{"kind": "caretaker", "hours": "live_in", "months": 1, "caretaker": "Ram", "pricePaise": 900000}'::jsonb, 'the owner reads who it is, and no number');
select pg_temp.login(:AGENT); select is((select count(*)::int from public.care_caretakers), 0, 'an agent sees no caretaker');
reset role; select pg_temp.login(:PARTNER); select is((select count(*)::int from public.care_caretakers), 0, 'nor another dealer');
reset role; select pg_temp.login(:OWNER);
select public.move_care_plan(:T, (select id from public.care_plans where kind = 'caretaker'), 'ended', '');
select public.remove_caretaker(:T, (select id from public.care_caretakers));
select results_eq('select name, phone from public.care_caretakers', $$values ('—', null::text)$$, 'then the details go');
reset role;

-- Suspended: reading goes on, writing stops
update public.tenants set status = 'suspended' where id = :T;
select pg_temp.login(:OWNER);
select throws_ok(format('select public.new_care_job(%L, %L, ''work'', ''Board'', '''', 1000, '''')', :T, pg_temp.g('property')), '23514', 'tenant_suspended', 'a suspended dealer starts nothing');
select isnt((select count(*)::int from public.care_jobs), 0, 'but still reads');
reset role;
select * from finish();
rollback;
