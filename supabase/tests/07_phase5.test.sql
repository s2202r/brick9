-- Credits, paid periods, payments, invoices, sign-up, suspension, support access and what the platform admin can never see.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.nobody() returns void language sql as $$ select set_config('request.jwt.claims', '', true) $$;
\set A '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set ADMIN '''40000000-0000-4000-8000-000000000001'''
\set OWNER_A '''40000000-0000-4000-8000-000000000011'''
\set MANAGER_A '''40000000-0000-4000-8000-000000000012'''
\set AGENT_A '''40000000-0000-4000-8000-000000000013'''
\set OWNER_B '''40000000-0000-4000-8000-000000000021'''
create temp table v (k text primary key, id uuid, t text);
grant all on v to authenticated;
create function pg_temp.g(p text) returns uuid language sql as $$ select id from v where k = p $$;
create function pg_temp.bal(t uuid) returns integer language sql security definer as $$ select private.credit_balance(t) $$;
create function pg_temp.entries(t uuid) returns bigint language sql security definer as $$ select count(*) from public.credit_ledger where tenant_id = t $$;
grant execute on function pg_temp.login(uuid), pg_temp.nobody(), pg_temp.g(text), pg_temp.bal(uuid), pg_temp.entries(uuid) to authenticated;

-- Two draft plots for B, ready except for what each test removes.
insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise, land_use, inside_municipal, rera_not_needed_reason)
  select :B, '10000000-0000-4000-8000-000000000111', n, '20000000-0000-4000-8000-000000000002', 100000, 'residential', true, 'x' from unnest(array[900, 901, 902, 903, 904]) n;
insert into v select 'p' || (size_entered::int - 899), id from public.plots where tenant_id = :B and size_entered between 900 and 904;
insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on)
  select :B, v.id, c, 'x', 'x', :OWNER_B, current_date from v, unnest(array['layout_approval', 'title']) c where v.k like 'p_';

-- ------------------------------------------------ publishing spends a credit, once, or not at all
select is(pg_temp.bal(:B), 3, 'B starts with three free credits');
select pg_temp.login(:OWNER_B);
select is(public.publish_quote(:B, pg_temp.g('p1')) ->> 'enough', 'true', 'the quote says there is enough');
select lives_ok(format('select public.publish_plot(%L, %L)', :B, pg_temp.g('p1')), 'publishing works');
select is(pg_temp.bal(:B), 2, 'and costs one credit');
select is((select round(extract(epoch from ends_at - starts_at) / 86400)::int from public.listing_periods where plot_id = pg_temp.g('p1')), 30, 'for thirty days');
insert into v select 'end', null, ends_at::text from public.listing_periods where plot_id = pg_temp.g('p1');
select public.set_plot_status(:B, pg_temp.g('p1'), 'paused');
select lives_ok(format('select public.publish_plot(%L, %L)', :B, pg_temp.g('p1')), 'a paused listing comes back');
select is(pg_temp.bal(:B), 2, 'at no cost while its time runs');
select is((select max(ends_at)::text from public.listing_periods where plot_id = pg_temp.g('p1')), (select t from v where k = 'end'), 'and pausing did not make it longer');
select throws_ok(format('select public.publish_plot(%L, %L)', :B, pg_temp.g('p1')), '23514', 'plot_wrong_status', 'a live plot is not published twice');
select throws_ok(format('select public.renew_listing(%L, %L)', :B, pg_temp.g('p1')), '23514', 'renew_too_early', 'renewing early is refused');

update public.plots set land_use = null where id = pg_temp.g('p2');
insert into v select 'before', null, pg_temp.entries(:B)::text;
select throws_ok(format('select public.publish_plot(%L, %L)', :B, pg_temp.g('p2')), '23514', 'plot_not_ready', 'an unready plot is refused');
select is(pg_temp.entries(:B)::text, (select t from v where k = 'before'), 'and spends nothing');
select public.publish_plot(:B, pg_temp.g('p3'));
select public.publish_plot(:B, pg_temp.g('p4'));
select is(pg_temp.bal(:B), 0, 'three publishes use three credits');
select is(public.publish_quote(:B, pg_temp.g('p5')) ->> 'enough', 'false', 'the quote says so before the button is pressed');
select throws_ok(format('select public.publish_plot(%L, %L)', :B, pg_temp.g('p5')), '23514', 'no_credits', 'a fourth is refused');
select is((select status::text from public.plots where id = pg_temp.g('p5')), 'draft', 'and the plot stays a draft');
select is(pg_temp.bal(:B), 0, 'the balance never goes below zero');

-- A failure after the debit takes the debit back with it.
reset role;
insert into public.credit_ledger (tenant_id, kind, delta, note) values (:B, 'adjust', 1, 'test');
create function pg_temp.boom() returns trigger language plpgsql as $$ begin if new.status = 'published' then raise exception 'boom'; end if; return new; end $$;
create trigger zz_boom before update on public.plots for each row execute function pg_temp.boom();
select pg_temp.login(:OWNER_B);
select throws_ok(format('select public.publish_plot(%L, %L)', :B, pg_temp.g('p5')), 'boom', 'when the last step fails');
select is(pg_temp.bal(:B), 1, 'the credit is still there');
select is((select count(*) from public.listing_periods where plot_id = pg_temp.g('p5')), 0::bigint, 'and no period was made');
reset role;
drop trigger zz_boom on public.plots;

-- ------------------------------------------------ one property swapped for another
select pg_temp.login(:OWNER_B);
select public.set_plot_status(:B, pg_temp.g('p1'), 'paused');
select public.set_plot_status(:B, pg_temp.g('p1'), 'draft');
update public.plots set size_entered = 950 where id = pg_temp.g('p1');
reset role;
insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on) select :B, pg_temp.g('p1'), k, 'x', 'x', :OWNER_B, current_date from unnest(array['layout_approval', 'title']) k;
select pg_temp.login(:OWNER_B);
select is(public.publish_quote(:B, pg_temp.g('p1')) ->> 'otherLand', 'false', 'a corrected size alone is the same property');
select lives_ok(format('select public.publish_plot(%L, %L)', :B, pg_temp.g('p1')), 'so it goes live again');
select is(pg_temp.bal(:B), 1, 'at no cost');
select public.set_plot_status(:B, pg_temp.g('p1'), 'paused');
select public.set_plot_status(:B, pg_temp.g('p1'), 'draft');
update public.plots set size_entered = 2000, location_id = '10000000-0000-4000-8000-000000000112' where id = pg_temp.g('p1');
reset role;
insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on) select :B, pg_temp.g('p1'), k, 'x', 'x', :OWNER_B, current_date from unnest(array['layout_approval', 'title']) k;
select pg_temp.login(:OWNER_B);
select throws_ok(format('select public.publish_plot(%L, %L)', :B, pg_temp.g('p1')), '23514', 'other_land', 'another area, size and place asks first');
select is(pg_temp.bal(:B), 1, 'asking costs nothing');
select lives_ok(format('select public.publish_plot(%L, %L, true)', :B, pg_temp.g('p1')), 'once confirmed it publishes');
select is(pg_temp.bal(:B), 0, 'with a new credit');
select is((select count(*) from public.listing_periods where plot_id = pg_temp.g('p1') and ended_at is null and ends_at > now()), 1::bigint, 'and one running period');

-- ------------------------------------------------ a tenant that is not billed
select pg_temp.login(:OWNER_A);
select is(public.publish_quote(:A, (select id from public.plots where tenant_id = :A and status = 'draft' limit 1)) ->> 'exempt', 'true', 'the first tenant is not billed');
reset role;
insert into v select 'ax', id from public.plots where tenant_id = :A and status = 'draft' limit 1;
update public.plots set land_use = 'residential', inside_municipal = true, rera_not_needed_reason = 'x' where id = pg_temp.g('ax');
insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on) select :A, pg_temp.g('ax'), k, 'x', 'x', :OWNER_A, current_date from unnest(array['layout_approval', 'title']) k on conflict do nothing;
select pg_temp.login(:MANAGER_A);
select lives_ok(format('select public.publish_plot(%L, %L)', :A, pg_temp.g('ax')), 'their manager publishes with no credits');
select is((select count(*) from public.credit_ledger), 0::bigint, 'a manager cannot read billing');
select is((select count(*) from public.listing_periods where plot_id = pg_temp.g('ax')), 1::bigint, 'but sees how long a listing runs');
select throws_ok(format('select public.start_payment(%L, 1)', :A), '42501', 'not_allowed', 'and cannot buy');
select pg_temp.login(:AGENT_A);
select throws_ok(format('select public.publish_quote(%L, %L)', :A, pg_temp.g('ax')), '42501', 'not_allowed', 'an agent gets no quote');
select is((select count(*) from public.listing_periods), 0::bigint, 'nor periods, which hold the exact point');
reset role;
select is((select kind || delta from public.credit_ledger where plot_id = pg_temp.g('ax')), 'exempt0', 'the ledger has a zero-price entry');
select throws_ok('update public.credit_ledger set delta = 5', '42501', null, 'the ledger cannot be edited');
select throws_ok('delete from public.credit_ledger', '42501', null, 'or emptied');

-- ------------------------------------------------ warnings, renewal, expiry
delete from public.alerts where tenant_id = :B;
update public.listing_periods set starts_at = now() - interval '26 days', ends_at = now() + interval '4 days' where plot_id = pg_temp.g('p3');
select private.run_listing_periods();
select private.run_listing_periods();
select is((select array_agg(kind) from public.alerts where tenant_id = :B), array['listing_ending'], 'five days before, one warning');
update public.listing_periods set ends_at = now() + interval '20 hours' where plot_id = pg_temp.g('p3');
select private.run_listing_periods();
select is((select count(*) from public.alerts where tenant_id = :B and kind = 'listing_last_day'), 1::bigint, 'one day before, another');
select pg_temp.login(:OWNER_B);
select throws_ok(format('select public.renew_listing(%L, %L)', :B, pg_temp.g('p3')), '23514', 'no_credits', 'renewing needs a credit');
reset role;
insert into public.credit_ledger (tenant_id, kind, delta, note) values (:B, 'adjust', 2, 'test');
insert into v select 'old', null, ends_at::text from public.listing_periods where plot_id = pg_temp.g('p3');
select pg_temp.login(:OWNER_B);
select lives_ok(format('select public.renew_listing(%L, %L)', :B, pg_temp.g('p3')), 'with one it works');
select is((select max(starts_at)::text from public.listing_periods where plot_id = pg_temp.g('p3')), (select t from v where k = 'old'), 'and the new time starts where the old ends');
select throws_ok(format('select public.renew_listing(%L, %L)', :B, pg_temp.g('p3')), '23514', 'renew_too_early', 'a second tap does not pay twice');
select is(pg_temp.bal(:B), 1, 'one credit went');
reset role;
update public.listing_periods set starts_at = now() - interval '40 days', ends_at = now() - interval '1 minute' where plot_id = pg_temp.g('p4');
insert into v select 'papers', null, count(*)::text from public.plot_checks where plot_id = pg_temp.g('p4');
select private.run_listing_periods();
select is((select status::text from public.plots where id = pg_temp.g('p4')), 'paused', 'when the time is up it leaves the public site');
select is((select status::text from public.plots where id = pg_temp.g('p3')), 'published', 'the renewed one stays');
select is((select count(*)::text from public.plot_checks where plot_id = pg_temp.g('p4')), (select t from v where k = 'papers'), 'and its data stays');
select ok(not exists (select 1 from jsonb_array_elements(public.public_plots(:B)) x where x ->> 'id' = pg_temp.g('p4')::text), 'the public list no longer has it');
select pg_temp.login(:OWNER_B);
select public.publish_plot(:B, pg_temp.g('p4'));
select is(pg_temp.bal(:B), 0, 'bringing it back costs a credit');

-- ------------------------------------------------ prices and buying
select throws_ok(format('select public.start_payment(%L, 5)', :B), '23514', 'buying_closed', 'nothing can be bought before the platform sets a price');
select throws_ok($$ select public.save_billing_settings(100, 30, 3, 0, 'X', '{}') $$, '42501', 'not_allowed', 'an owner cannot set it');
select pg_temp.login(:ADMIN);
\set SELLER '''{"name": "Sample Platform", "address": "Sample road 1", "gstin": "05AAAAA0000A1Z5", "stateCode": "05", "sac": "998365"}'''
select throws_ok($$ select public.save_billing_settings(10000, 30, 3, 1800, 'PP', '{"name": "x", "address": "xxxxx", "gstin": "bad", "stateCode": "05", "sac": "998365"}') $$, '22023', 'bad_value', 'a wrong tax number is refused');
select throws_ok($$ select public.save_billing_settings(10000, 30, 3, 1800, 'PP', '{"name": "x"}') $$, '22023', 'bad_value', 'missing details are refused');
select throws_ok($$ select public.save_billing_settings(10000, 30, 3, 1800, 'PP', '{"name": "Sample", "address": "Sample road"}') $$, '22023', 'gst_needs_number', 'no GST can be charged without a GST number');
select lives_ok($$ select public.save_billing_settings(10000, 30, 3, 0, 'PP', '{"name": "Sample", "address": "Sample road", "stateCode": "05", "sac": "998365"}') $$, 'without GST the details can be saved');
select is(public.platform_terms() ->> 'open', 'true', 'and buying opens');
select is(public.platform_terms() -> 'seller', '{"name": "Sample", "address": "Sample road"}'::jsonb, 'with nothing of GST kept');
select lives_ok(format('select public.save_billing_settings(33333, 30, 3, 1800, %L, %L)', 'PP', :SELLER), 'the platform sets the price');
select is(public.platform_terms() ->> 'open', 'true', 'and buying opens');
select pg_temp.login(:OWNER_B);
select throws_ok(format('select public.start_payment(%L, 5)', :B), '23514', 'billing_details_needed', 'an invoice needs a name and address first');
select throws_ok(format('select public.save_billing_details(%L, %L, %L, %L, %L)', :B, 'B', 'Sample road', '23', '05AAAAA0000A1Z5'), '23514', null, 'the tax number must be of the same state');
select lives_ok(format('select public.save_billing_details(%L, %L, %L, %L, null)', :B, 'B Sample', 'Sample road', '23'), 'without a tax number is fine');
select throws_ok(format('select public.start_payment(%L, 0)', :B), '22023', 'bad_value', 'zero credits is refused');
select throws_ok(format('select public.start_payment(%L, 501)', :B), '22023', 'bad_value', 'too many is refused');
insert into v select 'pay1', (public.start_payment(:B, 3) ->> 'id')::uuid;
insert into v select 'pay2', (public.start_payment(:B, 1) ->> 'id')::uuid;
select is((select array[taxable_paise, cgst_paise, sgst_paise, igst_paise, total_paise] from public.payments where id = pg_temp.g('pay1')), array[99999, 0, 0, 18000, 117999]::bigint[], 'another state: one tax, rounded to the paisa');
select throws_ok(format('insert into public.credit_ledger (tenant_id, kind, delta, note) values (%L, %L, 100, %L)', :B, 'adjust', 'mine'), '42501', null, 'an owner cannot write to the ledger');
select throws_ok(format('update public.payments set status = %L', 'paid'), '42501', null, 'or mark a payment as paid');
select throws_ok(format('select public.payment_event(%L, %L, %L, %L, 1, %L)', 'e', 'order.paid', 'o', 'p', 'INR'), '42501', null, 'or pretend to be the payment company');
select throws_ok(format('select public.attach_order(%L, %L)', pg_temp.g('pay1'), 'order_x'), '42501', null, 'or tie a payment to an order');
reset role;
select pg_temp.nobody();
select public.attach_order(pg_temp.g('pay1'), 'order_1');
select public.attach_order(pg_temp.g('pay2'), 'order_2');
select throws_ok(format('select public.attach_order(%L, %L)', pg_temp.g('pay1'), 'order_9'), '22023', 'not_found', 'an order is tied once');

select is(public.payment_event('evt_0', 'payment.failed', 'order_1', 'pay_0', 117999, 'INR'), 'failed', 'a failed try is noted');
select is(pg_temp.bal(:B), 0, 'and adds nothing');
select is(public.payment_event('evt_w', 'payment.captured', 'order_1', 'pay_1', 100, 'INR'), 'wrong_amount', 'a smaller amount is not accepted');
select is(public.payment_event('evt_c', 'payment.captured', 'order_1', 'pay_1', 117999, 'USD'), 'wrong_amount', 'nor another currency');
select is(pg_temp.bal(:B), 0, 'still nothing');
select is(public.payment_event('evt_1', 'order.paid', 'order_1', 'pay_1', 117999, 'INR'), 'done', 'the paid order adds credits');
select is(pg_temp.bal(:B), 3, 'three of them');
select is(public.payment_event('evt_1', 'order.paid', 'order_1', 'pay_1', 117999, 'INR'), 'repeated', 'the same event again');
select is(public.payment_event('evt_2', 'payment.captured', 'order_1', 'pay_1', 117999, 'INR'), 'already', 'another event about the same payment');
select is(public.payment_event('evt_3', 'payment.failed', 'order_1', 'pay_0', 117999, 'INR'), 'failed', 'an old failure that comes late');
select is(public.payment_event('evt_4', 'payment.captured', 'order_1', 'pay_9', 117999, 'INR'), 'second_payment', 'a second payment for one order is put aside for a person');
select is(pg_temp.bal(:B), 3, 'still three');
select is((select status || coalesce(last_problem, '') from public.payments where id = pg_temp.g('pay1')), 'paid', 'and the payment stays paid');
select is(public.payment_event('evt_5', 'payment.captured', 'order_other', 'pay_5', 100, 'INR'), 'unknown_order', 'an order that is not ours is only written down');
select is(public.payment_event('evt_6', 'refund.processed', 'order_1', 'pay_1', 117999, 'INR'), 'refund', 'a refund is put aside for a person');
select throws_ok(format('insert into public.credit_ledger (tenant_id, kind, delta, payment_id) values (%L, %L, 3, %L)', :B, 'purchase', pg_temp.g('pay1')), '23505', null, 'the table itself refuses credits twice for one payment');
select public.payment_event('evt_7', 'payment.captured', 'order_2', 'pay_2', (select total_paise from public.payments where id = pg_temp.g('pay2')), 'INR');
select is((select count(*) from public.invoices where tenant_id = :B), 2::bigint, 'one invoice for each payment');
select is((select array_agg(right(number, 5) order by number) from public.invoices where tenant_id = :B), array['00001', '00002'], 'numbered one after the other');
select matches((select min(number) from public.invoices), '^PP/\d\d-\d\d/00001$', 'with the financial year');
select throws_ok('update public.invoices set total_paise = 1', '42501', null, 'an invoice cannot be changed');
select is((select count(*) from public.alerts where tenant_id = :B and kind = 'credits_added'), 2::bigint, 'the owner is told');

-- Without a GST number: no tax, a plain bill, and a payment begun before keeps the seller and the tax it was made with.
select pg_temp.login(:OWNER_B);
insert into v select 'gst', (public.start_payment(:B, 1) ->> 'id')::uuid;
reset role;
select set_config('app.keep', (select jsonb_object_agg(key, value)::text from public.platform_settings where key in ('seller', 'gst_bps')), true);
update public.platform_settings set value = '{"name": "Plain", "address": "Sample road"}' where key = 'seller';
update public.platform_settings set value = '0' where key = 'gst_bps';
select pg_temp.login(:OWNER_B);
insert into v select 'plain', (public.start_payment(:B, 2) ->> 'id')::uuid;
reset role;
select pg_temp.nobody();
select is((select array[taxable_paise, cgst_paise, sgst_paise, igst_paise, total_paise] from public.payments where id = pg_temp.g('plain')), array[66666, 0, 0, 0, 66666]::bigint[], 'no tax is added');
select public.attach_order(pg_temp.g('gst'), 'order_g'), public.attach_order(pg_temp.g('plain'), 'order_p');
select public.payment_event('evt_g', 'order.paid', 'order_g', 'pay_g', 39333, 'INR'), public.payment_event('evt_p', 'order.paid', 'order_p', 'pay_p', 66666, 'INR');
select results_eq(format('select seller ->> ''name'', seller ? ''gstin'', sac, igst_paise from public.invoices where payment_id in (%L, %L) order by igst_paise', pg_temp.g('plain'), pg_temp.g('gst')),
  $$values ('Plain', false, '', 0::bigint), ('Sample Platform', true, '998365', 6000::bigint)$$, 'each bill names the seller its tax was worked out for');
update public.platform_settings p set value = current_setting('app.keep')::jsonb -> p.key where p.key in ('seller', 'gst_bps');

-- Same state: two halves.
select pg_temp.login(:OWNER_A);
select public.save_billing_details(:A, 'A Sample', 'Sample road', '05', '05AAAAA0000A1Z5');
insert into v select 'pay3', (public.start_payment(:A, 2) ->> 'id')::uuid;
select is((select array[taxable_paise, cgst_paise, sgst_paise, igst_paise, total_paise] from public.payments where id = pg_temp.g('pay3')), array[66666, 6000, 6000, 0, 78666]::bigint[], 'the same state: two equal halves');

-- ------------------------------------------------ sign-up
reset role;
select pg_temp.nobody();
\set NEW '''40000000-0000-4000-8000-0000000000e1'''
insert into auth.users (id, phone, phone_confirmed_at) values (:NEW, '919000000091', now());
insert into auth.users (id, phone) values ('40000000-0000-4000-8000-0000000000e2', '919000000092');
select throws_ok($$ select public.create_tenant('40000000-0000-4000-8000-0000000000e2', 'X', 'X', 'xx-one', '#123456', null, 'en', 'localhost', '1') $$, '42501', 'not_allowed', 'an unproved phone cannot open a business');
select throws_ok(format('select public.create_tenant(%L, %L, %L, %L, %L, null, %L, %L, %L)', :NEW, 'X', 'X', s, '#123456', 'en', 'localhost', '1'), code, msg, 'address ' || s) from (values ('admin', '22023', 'slug_not_possible'), ('a--b', '22023', 'slug_not_possible'), ('Bad', '22023', 'slug_not_possible'), ('namuna', '23505', 'slug_taken')) x (s, code, msg);
insert into v select 'new', public.create_tenant(:NEW, 'New Person', 'New Plots', 'new-plots', '#123456', '+919000000091', 'en', 'localhost', '1');
select is(pg_temp.bal(pg_temp.g('new')), 3, 'a new business has the free credits');
select is(pg_temp.bal(public.create_tenant(:NEW, 'New Person', 'Second', 'second-plots', '#123456', null, 'en', 'localhost', '1')), 0, 'a second one by the same person has none');
select public.create_tenant(:NEW, 'New Person', 'Third', 'third-plots', '#123456', null, 'en', 'localhost', '1');
select throws_ok(format('select public.create_tenant(%L, %L, %L, %L, %L, null, %L, %L, %L)', :NEW, 'X', 'X', 'fourth-plots', '#123456', 'en', 'localhost', '1'), '23514', 'too_many_tenants', 'a fourth is refused');
select is((public.resolve_host('new-plots.localhost')) ->> 'status', 'onboarding', 'its own address works at once');
select pg_temp.login(:NEW);
select is(jsonb_array_length(public.my_tenants()), 3, 'the person sees their businesses');
select is(public.my_tenants() @> '[{"host": "new-plots.localhost", "role": "owner"}]', true, 'as the owner, with the address');
select is(public.setup_progress(pg_temp.g('new')), '{"areas": false, "brand": false, "details": false, "plot": false, "published": false, "slots": false, "domain": false, "service": false, "serviceLive": false}'::jsonb, 'nothing is ticked yet');
select throws_ok(format('select public.create_tenant(%L, %L, %L, %L, %L, null, %L, %L, %L)', :NEW, 'X', 'X', 'by-hand', '#123456', 'en', 'evil.example', '1'), '42501', null, 'nobody can call this for themselves');
select public.claim_domain(pg_temp.g('new'), 'new-plots.example');
reset role;
select public.set_domain_status(pg_temp.g('new'), 'new-plots.example', 'live', null, '[]');
select is((select status::text from public.tenants where id = pg_temp.g('new')), 'active', 'a working domain ends the setting-up stage');

-- ------------------------------------------------ suspension
select pg_temp.login(:OWNER_B);
select throws_ok(format('select public.suspend_tenant(%L, true, %L)', :A, 'rival'), '42501', 'not_allowed', 'a rival cannot suspend');
select pg_temp.login(:ADMIN);
select throws_ok(format('select public.suspend_tenant(%L, true, %L)', :A, ''), '22023', 'reason_needed', 'a reason is needed');
select lives_ok(format('select public.suspend_tenant(%L, true, %L)', :A, 'Test reason'), 'the platform suspends A');
select throws_ok(format('select public.suspend_tenant(%L, true, %L)', :A, 'Test reason'), '22023', 'not_found', 'once');
reset role;
insert into v select 'lead', id from public.leads where tenant_id = :A limit 1;
insert into v select 'aplot', id from public.plots where tenant_id = :A and status = 'published' limit 1;
insert into public.lead_contacts (lead_id, tenant_id, phone) select pg_temp.g('lead'), :A, '+919000000077' where pg_temp.g('lead') is not null on conflict do nothing;
select pg_temp.login(:OWNER_A);
select throws_ok(format('update public.plots set description = %L where id = %L', 'x', pg_temp.g('aplot')), '23514', 'tenant_suspended', 'a suspended owner cannot change a plot');
select throws_ok(format('select public.set_plot_status(%L, %L, %L)', :A, pg_temp.g('aplot'), 'paused'), '23514', 'tenant_suspended', 'or its status');
select throws_ok(format('select public.claim_domain(%L, %L)', :A, 'x.example'), '23514', 'tenant_suspended', 'or add a domain');
select throws_ok(format('select public.start_payment(%L, 1)', :A), '23514', 'tenant_suspended', 'or be asked for money');
select cmp_ok((select count(*) from public.plots where tenant_id = :A), '>', 0::bigint, 'but still reads their plots');
select lives_ok('select count(*) from public.leads', 'and leads');
select lives_ok(format('select public.log_export(%L)', :A), 'and takes the data away');
select is((select detail ->> 'reason' from public.audit_log where tenant_id = :A and action = 'suspend'), 'Test reason', 'and reads why');
reset role;
select pg_temp.nobody();
insert into public.privacy_requests (id, tenant_id, kind, phone) values ('78000000-0000-4000-8000-000000000001', :A, 'erase', '+919000000070');
insert into public.leads (id, tenant_id, name, source) values ('78000000-0000-4000-8000-000000000002', :A, 'Erase Me', 'website');
insert into public.lead_contacts (lead_id, tenant_id, phone) values ('78000000-0000-4000-8000-000000000002', :A, '+919000000070');
select pg_temp.login(:OWNER_A);
select is(public.erase_buyer(:A, '78000000-0000-4000-8000-000000000001'), true, 'a buyer can still be forgotten');
select throws_ok(format('update public.plots set description = %L where id = %L', 'x', pg_temp.g('aplot')), '23514', 'tenant_suspended', 'which does not open a door for anything else');
select pg_temp.login(:OWNER_B);
select lives_ok(format('update public.plots set description = %L where tenant_id = %L and status = %L', 'x', :B, 'draft'), 'other tenants are not affected');
select pg_temp.login(:ADMIN);
select lives_ok(format('select public.suspend_tenant(%L, false, null)', :A), 'the platform lifts it');
select pg_temp.login(:OWNER_A);
select lives_ok(format('update public.plots set description = %L where id = %L', 'x', pg_temp.g('aplot')), 'and work goes on');

-- ------------------------------------------------ the trust rule
reset role;
select pg_temp.nobody();
insert into public.leads (id, tenant_id, name, source, note) values ('78000000-0000-4000-8000-000000000003', :A, 'Zorawar Secretlead', 'website', 'Secretnote');
insert into public.lead_contacts (lead_id, tenant_id, phone) values ('78000000-0000-4000-8000-000000000003', :A, '+919876501234');
insert into public.plot_locations (plot_id, tenant_id, lat, lng) values (pg_temp.g('aplot'), :A, 30.123456, 77.654321) on conflict (plot_id) do update set lat = 30.123456, lng = 77.654321;
insert into public.plot_private (plot_id, tenant_id, seller_name, seller_phone) values (pg_temp.g('aplot'), :A, 'Secretseller', '+919876505678') on conflict (plot_id) do update set seller_name = 'Secretseller', seller_phone = '+919876505678';

-- Every table, column by column, and every function an admin may call, looked through for the planted words.
create function pg_temp.leaks(p text) returns boolean language sql as $$ select p ~* 'zorawar|secretnote|secretseller|9876501234|9876505678|30\.1234|77\.6543' $$;
grant execute on function pg_temp.leaks(text) to authenticated;
create function pg_temp.admin_reads() returns table (tbl text, col text, rows bigint, leak boolean) language plpgsql as $$
declare c record;
begin
  for c in select k.table_name t, k.column_name n from information_schema.columns k where k.table_schema = 'public' loop
    if not has_column_privilege('public.' || quote_ident(c.t), c.n, 'select') then continue; end if;
    return query execute format('select %L, %L, count(*), coalesce(bool_or(pg_temp.leaks(%I::text)), false) from public.%I', c.t, c.n, c.n, c.t);
  end loop;
end $$;
select ok(exists (select 1 from pg_temp.admin_reads() where leak), 'the search finds the words when run without limits');
grant execute on function pg_temp.admin_reads() to authenticated;
select pg_temp.login(:ADMIN);
select is((select array_agg(tbl || '.' || col) from pg_temp.admin_reads() where leak), null, 'the platform admin finds them in no table');
select is((select array_agg(distinct tbl order by tbl) from pg_temp.admin_reads() where rows > 0 and tbl in ('leads', 'lead_contacts', 'lead_events', 'plots', 'plot_locations', 'plot_private', 'listing_periods', 'visits', 'visit_locations', 'deals', 'message_outbox', 'privacy_requests', 'memberships')), null, 'and reads no row of anybody''s work');
select ok(not pg_temp.leaks(public.admin_tenants()::text), 'nor in the list of tenants');
select cmp_ok((select (x ->> 'leads')::int from jsonb_array_elements(public.admin_tenants()) x where x ->> 'id' = :A), '>', 0, 'which has counts');
select throws_ok(format('select public.reveal_phone(%L, %L, %L)', :A, '78000000-0000-4000-8000-000000000003', 'call'), '42501', null, 'nor by asking for the phone');
select throws_ok(format('select public.%s(%L, %L)', f, :A, '78000000-0000-4000-8000-000000000003'), '42501', null, 'nor through ' || f) from unnest(array['export_buyer', 'plot_missing', 'publish_quote']) f;
select throws_ok(format('select public.support_view(%L)', :A), '42501', 'no_support_access', 'support access is shut');
select throws_ok(format('select public.grant_support(%L, 24, %L)', :A, 'let me in'), '42501', 'not_allowed', 'and the platform cannot open it');
select pg_temp.login(:MANAGER_A);
select throws_ok(format('select public.grant_support(%L, 24, %L)', :A, 'please help'), '42501', 'not_allowed', 'nor can a manager');
select pg_temp.login(:OWNER_A);
select throws_ok(format('select public.grant_support(%L, 9999, %L)', :A, 'please help'), '22023', 'bad_value', 'not even an owner for ever');
select public.grant_support(:A, 1, 'please help');
select pg_temp.login(:ADMIN);
select ok((select public.support_view(:A)) ? 'plots', 'an owner can, for an hour');
select ok(not pg_temp.leaks(public.support_view(:A)::text), 'and even then no name, phone or exact place');
select throws_ok(format('select public.support_view(%L)', :B), '42501', 'no_support_access', 'one tenant''s yes is not another''s');
select is((select array_agg(tbl) from pg_temp.admin_reads() where leak), null, 'the tables stay shut too');
select pg_temp.login(:OWNER_A);
select is((select count(*) from public.audit_log where tenant_id = :A and entity = 'support_grants' and action = 'view'), 2::bigint, 'every look is written where the owner reads it');
reset role;
update public.support_grants set expires_at = now() - interval '1 second' where tenant_id = :A;
select pg_temp.login(:ADMIN);
select throws_ok(format('select public.support_view(%L)', :A), '42501', 'no_support_access', 'when the hour is over it is shut');
select pg_temp.login(:OWNER_A);
select public.grant_support(:A, 24, 'please help');
select public.revoke_support(:A);
select pg_temp.login(:ADMIN);
select throws_ok(format('select public.support_view(%L)', :A), '42501', 'no_support_access', 'or sooner, when the owner says so');

-- ------------------------------------------------ the platform's other tools
select throws_ok(format('select public.adjust_credits(%L, -100, %L)', :B, 'mistake'), '23514', 'not_enough_credits', 'a correction cannot go below zero');
select throws_ok(format('select public.adjust_credits(%L, 1, %L)', :B, ''), '22023', 'reason_needed', 'and needs a reason');
select public.adjust_credits(:B, 2, 'goodwill');
reset role;
select pg_temp.nobody();
select throws_ok(format('select public.report_abuse(%L, %L, null, %L, %L, null)', :A, 'udaharan.localhost', 'fake', 'xxx'), '42501', 'not_allowed', 'a report comes from the tenant''s own site');
select public.report_abuse(:A, 'namuna.localhost', 'p-999', 'fake', 'This is not real', '+919000000066');
select is((select plot_code from public.abuse_reports), null, 'a plot that is not there is not written down');
select pg_temp.login(:OWNER_A);
select is((select count(*) from public.abuse_reports), 0::bigint, 'the tenant is not told');
select pg_temp.login(:ADMIN);
select lives_ok($$ select public.close_report((select id from public.abuse_reports), 'Looked into') $$, 'the platform answers it');
reset role;
update public.abuse_reports set closed_at = now() - interval '91 days';
select private.run_listing_periods();
select is((select contact from public.abuse_reports), null, 'and forgets who reported it after ninety days');

-- Nothing in this phase is open to people who are not signed in.
select is((select array_agg(p.proname::text order by p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')), array['phone_formats', 'platform_identity', 'resolve_host'], 'anonymous callers have the same functions as before, and the platform''s public name');
select * from finish();
rollback;
