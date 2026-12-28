-- Property to rent, quotations a customer answers online, and reviews only a customer can write.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create temp table v (k text primary key, id uuid);
grant all on v to authenticated, service_role;
create function pg_temp.g(name text) returns uuid language sql as $$ select id from v where k = name $$;
create function pg_temp.h(token text) returns text language sql as $$ select encode(sha256(convert_to(token, 'UTF8')), 'hex') $$;
create function pg_temp.quote(who uuid, q uuid, r uuid, items text, gst integer, stages text, valid date default current_date + 10, phone text default '+919811100001') returns uuid language sql as $$
  select public.save_quote('50000000-0000-4000-8000-00000000000a', q, r, null, 'Asha', phone, 'Kitchen', 'Rajpur', items::jsonb, gst, stages::jsonb, 'Two weeks', valid) $$;
grant execute on all functions in schema pg_temp to authenticated, service_role;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set OWNER '''40000000-0000-4000-8000-000000000011'''
\set MANAGER '''40000000-0000-4000-8000-000000000012'''
\set AGENT '''40000000-0000-4000-8000-000000000013'''
\set OTHER '''40000000-0000-4000-8000-000000000021'''
\set ADMIN '''40000000-0000-4000-8000-000000000001'''
\set AREA '''10000000-0000-4000-8000-000000000012'''
\set GAJ '''20000000-0000-4000-8000-000000000001'''
\set LINE '''[{"name": "Cabinets", "per": "sqft", "qty": 120.55, "ratePaise": 145033}, {"name": "Visit", "detail": "Twice", "per": "visit", "qty": 2, "ratePaise": 50000, "amountPaise": 1}]'''

-- ------------------------------------------------ rent
select pg_temp.login(:OWNER);
select lives_ok(format('insert into public.plots (tenant_id, location_id, property_type, for_rent, size_entered, size_unit_id, asking_paise, bedrooms, deposit_paise, maintenance_paise, min_months, possession_on) values (%L, %L, ''apartment'', true, 120, %L, 2500000, 2, 5000000, 200000, 11, current_date)', :T, :AREA, :GAJ), 'a flat to rent');
insert into v select 'flat', id from public.plots where tenant_id = :T and for_rent and deposit_paise = 5000000;
select is((select price_paise from public.plots where id = pg_temp.g('flat')), 2500000::bigint, 'its price is one month');
select lives_ok(format('insert into public.plots (tenant_id, location_id, for_rent, size_entered, size_unit_id, asking_paise, min_months) values (%L, %L, true, 500, %L, 900000, 7)', :T, :AREA, :GAJ), 'an empty plot can be let as well');
select is((select price_paise from public.plots where tenant_id = :T and min_months = 7), 900000::bigint, 'by the month, not by the gaj');
select is((select count(*)::int from public.plots where tenant_id = :T and not for_rent and num_nonnulls(deposit_paise, maintenance_paise, min_months) > 0), 0, 'a deposit belongs to a rental');
select lives_ok(format('insert into public.plots (tenant_id, location_id, property_type, for_rent, name, stage, size_entered, size_unit_id, deposit_paise) values (%L, %L, ''project'', true, ''Whole'', ''coming_soon'', 100, %L, 500)', :T, :AREA, :GAJ), 'a whole project');
select is((select for_rent::text || (deposit_paise is null) from public.plots where tenant_id = :T and name = 'Whole'), 'falsetrue', 'is not let, only its units are');
reset role;
select is(private.paper_kinds('apartment', true), array['title'], 'a rental needs the ownership paper only');
select ok(cardinality(private.paper_kinds('apartment', false)) > 1, 'a sale needs more');

update public.plots set status = 'published', published_at = now() where id = pg_temp.g('flat');
select is((select (private.public_plot(p) ->> 'forRent')::boolean from public.plots p where p.id = pg_temp.g('flat')), true, 'the website knows it is to rent');
select is((select (private.public_plot(p) ->> 'depositPaise')::bigint from public.plots p where p.id = pg_temp.g('flat')), 5000000::bigint, 'and the deposit');
select throws_ok(format('update public.plots set for_rent = false, deposit_paise = null, maintenance_paise = null, min_months = null where id = %L', pg_temp.g('flat')), '23514', null, 'live, it does not turn into a sale');

insert into public.leads (id, tenant_id, name, source) values ('b2000000-0000-4000-8000-000000000001', :T, 'Renter', 'walk_in');
insert into public.lead_contacts (tenant_id, lead_id, phone) values (:T, 'b2000000-0000-4000-8000-000000000001', '+919811100009');
update public.tenant_rates set rent_buyer_bps = 5000, rent_seller_bps = 10000 where tenant_id = :T;
select pg_temp.login(:OWNER);
insert into v select 'deal', public.create_deal(:T, 'b2000000-0000-4000-8000-000000000001', pg_temp.g('flat'), 2400000);
select is((select buyer_due_paise from public.deal_terms where deal_id = pg_temp.g('deal')), 1200000::bigint, 'the fee is half of one month');
select is((select status::text from public.plots where id = pg_temp.g('flat')), 'sold', 'taken');
select is((select (public.report(:T, 30) ->> 'rented')::int), 1, 'the report counts it as rented');
select is((select (public.report(:T, 30) ->> 'soldPaise')::bigint), (select coalesce(sum(price_paise), 0)::bigint from public.deals where tenant_id = :T and status = 'active' and not for_rent), 'and never adds a rent to the sales');
select pg_temp.login(:AGENT);
select throws_ok(format('select public.end_tenancy(%L, %L)', :T, pg_temp.g('deal')), '42501', null, 'an agent does not end a tenancy');
select pg_temp.login(:OTHER);
select throws_ok(format('select public.end_tenancy(%L, %L)', :T, pg_temp.g('deal')), '42501', null, 'nor does another business');
select pg_temp.login(:MANAGER);
select lives_ok(format('select public.end_tenancy(%L, %L)', :T, pg_temp.g('deal')), 'the office does');
select is((select status::text from public.plots where id = pg_temp.g('flat')), 'paused', 'and the flat is free again');
select throws_ok(format('select public.end_tenancy(%L, %L)', :T, pg_temp.g('deal')), '23514', 'deal_wrong_step', 'once');

-- ------------------------------------------------ who reaches what
reset role;
select is((select array_agg(p.proname::text order by 1) from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in ('save_quote', 'send_quote', 'move_quote', 'quote_page', 'answer_quote', 'review_page', 'save_review', 'issue_review_link', 'answer_review', 'admin_reviews', 'hide_review') and has_function_privilege('authenticated', p.oid, 'execute')),
  array['admin_reviews', 'answer_review', 'hide_review', 'issue_review_link', 'move_quote', 'save_quote', 'send_quote'], 'the customer''s side is only for the server');
select is((select count(*)::int from pg_proc p where p.proname in ('save_quote', 'send_quote', 'move_quote', 'quote_page', 'answer_quote', 'review_page', 'save_review', 'issue_review_link', 'answer_review', 'admin_reviews', 'hide_review', 'customer_link', 'review_source', 'rating') and has_function_privilege('anon', p.oid, 'execute')), 0, 'visitors reach nothing');

-- ------------------------------------------------ writing a quotation
select pg_temp.login(:AGENT);
select throws_ok(format('select pg_temp.quote(null, null, null, %L, 0, ''[]'')', :LINE), '42501', null, 'an agent writes no quotation');
select pg_temp.login(:MANAGER);
insert into v select 'q1', pg_temp.quote(null, null, null, :LINE, 1800, '[{"name": "Start", "bps": 3333}, {"name": "Middle", "bps": 3333}, {"name": "End", "bps": 3334}]');
select is((select subtotal_paise from public.quotes where id = pg_temp.g('q1')), 17483728 + 100000::bigint, 'the database works the amounts out, whatever the screen says');
select is((select gst_paise from public.quotes where id = pg_temp.g('q1')), round(17583728 * 0.18)::bigint, 'and the tax');
select is((select sum((s ->> 'amountPaise')::bigint)::bigint from public.quotes, jsonb_array_elements(stages) s where id = pg_temp.g('q1')), (select total_paise from public.quotes where id = pg_temp.g('q1')), 'the parts add up to the whole');
select throws_ok(format('select pg_temp.quote(null, null, null, %L, 0, ''[{"name": "Start", "bps": 5000}]'')', :LINE), '22023', 'bad_value', 'half of the money is not a plan');
select throws_ok('select pg_temp.quote(null, null, null, ''[]'', 0, ''[]'')', '22023', 'bad_value', 'no work, no quotation');
select throws_ok('select pg_temp.quote(null, null, null, ''[{"name": "x", "per": "job", "qty": 1, "ratePaise": -5}]'', 0, ''[]'')', '22023', 'bad_value', 'no minus');
select throws_ok(format('select pg_temp.quote(null, null, null, %L, 0, ''[]'', current_date - 5)', :LINE), '22023', 'bad_value', 'not out of date from the start');
select throws_ok(format('update public.quotes set total_paise = 1 where id = %L', pg_temp.g('q1')), '42501', null, 'nobody writes to the table');
select lives_ok(format('select pg_temp.quote(null, %L, null, %L, 0, ''[]'')', pg_temp.g('q1'), :LINE), 'a draft can change');
select is((select total_paise from public.quotes where id = pg_temp.g('q1')), 17583728::bigint, 'and its sum with it');
set local role service_role;
select is(public.quote_page(:T, 'key-1'), null, 'no link, no page');
select pg_temp.login(:OTHER);
select throws_ok(format('select public.send_quote(%L, %L, %L)', :T, pg_temp.g('q1'), pg_temp.h('key-1')), '42501', null, 'another business does not send it');
select pg_temp.login(:MANAGER);
select is(public.send_quote(:T, pg_temp.g('q1'), pg_temp.h('key-1')), '+919811100001', 'the office sends it to the customer''s phone');
select throws_ok(format('select pg_temp.quote(null, %L, null, %L, 0, ''[]'')', pg_temp.g('q1'), :LINE), '23514', 'quote_sent', 'once sent it never changes');
select throws_ok(format('select public.move_quote(%L, %L, ''deleted'')', :T, pg_temp.g('q1')), '23514', 'quote_wrong_step', 'and is not deleted');

-- ------------------------------------------------ the customer
set local role service_role;
select is(public.quote_page(:T, 'key-1') ->> 'totalPaise', '17583728', 'the key opens the page');
select ok(not (public.quote_page(:T, 'key-1') ? 'phone'), 'without the phone number');
select is(public.quote_page(:B, 'key-1'), null, 'not on another business''s site');
select is(public.quote_page(:T, 'key-2'), null, 'nor with another key');
select is(public.review_page(:T, 'key-1'), null, 'no review before a yes');
select throws_ok(format('select public.answer_quote(%L, ''key-1'', true, 5, ''Yes'', null)', :T), '22023', 'bad_value', 'nobody agrees to a number they did not see');
select throws_ok(format('select public.answer_quote(%L, ''key-1'', true, 17583728, '''', null)', :T), '22023', 'bad_value', 'or to nothing');
select lives_ok(format('select public.answer_quote(%L, ''key-1'', true, 17583728, ''Yes, for 1,75,837.28'', null)', :T), 'the customer says yes');
select lives_ok(format('select public.answer_quote(%L, ''key-1'', true, 17583728, ''Again'', null)', :T), 'a second press changes nothing');
select throws_ok(format('select public.answer_quote(%L, ''key-1'', false, 17583728, '''', null)', :T), '23514', 'quote_wrong_step', 'and a yes stays a yes');
reset role;
select is((select accepted_text || flagged from public.quotes where id = pg_temp.g('q1')), 'Yes, for 1,75,837.28false', 'the words are kept');
select is((select count(*)::int from public.alerts where tenant_id = :T and kind = 'quote_yes'), 1, 'the office hears of it once');

-- a newer quotation takes the place of the old one
select pg_temp.login(:OWNER);
select throws_ok(format('select pg_temp.quote(null, null, %L, %L, 0, ''[]'')', pg_temp.g('q1'), :LINE), '23514', 'quote_wrong_step', 'an accepted one is not replaced');
insert into v select 'q2', pg_temp.quote(null, null, null, :LINE, 0, '[]', phone => '+919811100002');
select lives_ok(format('select public.send_quote(%L, %L, %L)', :T, pg_temp.g('q2'), pg_temp.h('key-2')), 'a second one goes out');
insert into v select 'q3', pg_temp.quote(null, null, pg_temp.g('q2'), :LINE, 500, '[]', phone => '+919811100002');
select is((select status from public.quotes where id = pg_temp.g('q2')), 'sent', 'a draft changes nothing for the customer');
select lives_ok(format('select public.send_quote(%L, %L, %L)', :T, pg_temp.g('q3'), pg_temp.h('key-3')), 'the new one is sent');
select is((select status from public.quotes where id = pg_temp.g('q2')), 'withdrawn', 'and the old one is closed');
reset role;
update public.quotes set valid_until = current_date - 2 where id = pg_temp.g('q3');
set local role service_role;
select throws_ok(format('select public.answer_quote(%L, ''key-3'', true, (public.quote_page(%L, ''key-3'') ->> ''totalPaise'')::bigint, ''Yes'', null)', :T, :T), '23514', 'quote_expired', 'too late is too late');

-- ------------------------------------------------ reviews
select is(public.review_page(:T, 'key-1') ->> 'name', 'Asha', 'who said yes may write');
select throws_ok(format('select public.save_review(%L, ''key-1'', 5, ''Great'', ''Owner'', ''ok'', %L)', :T, :OWNER), '23514', 'review_own', 'somebody of the team may not, even with the link');
select throws_ok(format('select public.save_review(%L, ''nothing'', 5, ''Great'', ''X Y'', ''ok'', null)', :T), '42501', null, 'nor somebody without a key');
select throws_ok(format('select public.save_review(%L, ''key-1'', 6, ''Great'', ''X Y'', ''ok'', null)', :T), '23514', null, 'five stars at most');
select lives_ok(format('select public.save_review(%L, ''key-1'', 2, ''Came late'', ''Asha'', ''ok'', null)', :T), 'a customer writes');
select lives_ok(format('select public.save_review(%L, ''key-1'', 3, ''Came late, good work'', ''Asha'', ''ok'', null)', :T), 'and changes it');
select is(jsonb_array_length(public.public_site(:T) -> 'reviews'), 1, 'one person, one review');
select is(public.public_site(:T) -> 'rating', '{"n": 1, "stars": 3.0}'::jsonb, 'the average is worked out from what is there');
select ok(position('9811100001' in public.public_site(:T)::text) = 0, 'no phone number on the website');
select is(public.public_site(:B) -> 'rating', 'null'::jsonb, 'no review, no number');
reset role;
insert into v select 'r', id from public.reviews where tenant_id = :T;
select pg_temp.login(:OWNER);
select throws_ok(format('update public.reviews set stars = 5 where id = %L', pg_temp.g('r')), '42501', null, 'the business does not change it');
select throws_ok(format('delete from public.reviews where id = %L', pg_temp.g('r')), '42501', null, 'or delete it');
select throws_ok(format('select public.hide_review(%L, ''Bad for us'')', pg_temp.g('r')), '42501', null, 'or hide it');
select throws_ok('select * from public.admin_reviews()', '42501', null, 'or read those of others');
select lives_ok(format('select public.answer_review(%L, %L, ''Sorry for the delay'', null)', :T, pg_temp.g('r')), 'but answers');
select lives_ok(format('select public.answer_review(%L, %L, null, ''Not our customer'')', :T, pg_temp.g('r')), 'or asks the platform to look');
select pg_temp.login(:OTHER);
select throws_ok(format('select public.answer_review(%L, %L, ''x'', null)', :B, pg_temp.g('r')), '42501', null, 'nobody answers for another business');
select pg_temp.login(:ADMIN);
select is((select count(*)::int from public.reviews), 0, 'the platform reads no table');
select is((select asked_text from public.admin_reviews() where id = pg_temp.g('r')), 'Not our customer', 'only the public words and the question');
select lives_ok(format('select public.hide_review(%L, ''Private details'')', pg_temp.g('r')), 'it hides with a reason');
set local role service_role;
select is(jsonb_array_length(public.public_site(:T) -> 'reviews'), 0, 'then it is off the website');
select is(public.public_site(:T) -> 'rating', 'null'::jsonb, 'and out of the average');
select is(public.review_page(:T, 'key-1') #>> '{review,reason}', 'Private details', 'the customer reads why');
select pg_temp.login(:ADMIN);
select lives_ok(format('select public.hide_review(%L, '''')', pg_temp.g('r')), 'and it can come back');

-- after a deal
select pg_temp.login(:AGENT);
select throws_ok(format('select public.issue_review_link(%L, %L, %L)', :T, pg_temp.g('deal'), pg_temp.h('key-d')), '42501', null, 'an agent makes no link');
select pg_temp.login(:MANAGER);
select is(public.issue_review_link(:T, pg_temp.g('deal'), pg_temp.h('key-d')), '+919811100009', 'the office asks after a deal');
set local role service_role;
select lives_ok(format('select public.save_review(%L, ''key-d'', 5, '''', ''Renter'', ''ok'', null)', :T), 'the renter writes');
select is(public.public_site(:T) -> 'rating', '{"n": 2, "stars": 4.0}'::jsonb, 'two people, one average');
select is(public.quote_page(:T, 'key-d'), null, 'a review link opens no quotation');
reset role;
update auth.users set phone = '919811100009' where id = :AGENT;
set local role service_role;
select throws_ok(format('select public.save_review(%L, ''key-d'', 5, ''x'', ''Renter'', ''ok'', null)', :T), '23514', 'review_own', 'a number from the team writes nothing');

-- ------------------------------------------------ a person's own details
reset role;
insert into public.privacy_requests (id, tenant_id, kind, phone) values ('b1000000-0000-4000-8000-000000000001', :T, 'erase', '+919811100001');
select pg_temp.login(:OWNER);
select is(public.export_buyer(:T, 'b1000000-0000-4000-8000-000000000001') #>> '{quotations,0,work}', 'Kitchen', 'a copy holds the quotation');
select is(public.export_buyer(:T, 'b1000000-0000-4000-8000-000000000001') #>> '{review,stars}', '3', 'and the review');
select throws_ok(format('select public.erase_buyer(%L, ''b1000000-0000-4000-8000-000000000001'')', :T), '23514', 'quote_open', 'not while the work runs');
select lives_ok(format('select public.move_quote(%L, %L, ''done'')', :T, pg_temp.g('q1')), 'the work is done');
select ok(public.erase_buyer(:T, 'b1000000-0000-4000-8000-000000000001'), 'then the person is forgotten');
select is((select customer_name || coalesce(phone, '-') || title || place || accepted_text || (items #>> '{0,name}') from public.quotes where id = pg_temp.g('q1')), '—-——', 'nothing says who it was');
select is((select total_paise from public.quotes where id = pg_temp.g('q1')), 17583728::bigint, 'the sum stays for the books');
select is((select count(*)::int from public.reviews where id = pg_temp.g('r')), 0, 'the review is gone');
set local role service_role;
select is(public.quote_page(:T, 'key-1'), null, 'and so is the page');
select * from finish();
rollback;
