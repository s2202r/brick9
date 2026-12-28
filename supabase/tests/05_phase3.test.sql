-- The public website: what it may read, bookings, the buyer's own changes, and domains.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create temp table v (k text primary key, id uuid);
create function pg_temp.g(p text) returns uuid language sql as $$ select id from v where k = p $$;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set M_AGENT '''60000000-0000-4000-8000-000000000013'''
create function pg_temp.today() returns date language sql as $$ select (private.local_now('50000000-0000-4000-8000-00000000000a'))::date $$;
create function pg_temp.hash(p text) returns text language sql as $$ select encode(extensions.digest(p, 'sha256'), 'hex') $$;
create function pg_temp.book(p_phone text, p_token text, p_slot uuid default pg_temp.g('slot'), p_date date default pg_temp.today() + 1, p_host text default 'namuna.localhost', p_plot uuid default pg_temp.g('plot'), p_outside boolean default null) returns uuid language sql as $$
  select public.book_visit('50000000-0000-4000-8000-00000000000a', p_host, p_phone, 'Web Buyer', p_date, p_slot, 'on_site', array[p_plot], p_outside, pg_temp.hash(p_token), 'shown', '1', 'consent', 'device', false);
$$;
insert into v select 'plot', id from public.plots where tenant_id = :T and status = 'published' order by code limit 1;
insert into v select 'draft', id from public.plots where tenant_id = :T and status = 'draft' limit 1;
insert into v select 'other', id from public.plots where tenant_id = :B and status = 'published' limit 1;
insert into public.plot_locations (plot_id, tenant_id, lat, lng) values (pg_temp.g('plot'), :T, 30.3711111, 77.9311111);
insert into public.plot_private (plot_id, tenant_id, seller_name, seller_phone) values (pg_temp.g('plot'), :T, 'Secret Seller', '+919811111111');
insert into public.visit_slots (id, tenant_id, starts_at, ends_at, capacity) values
  ('71000000-0000-4000-8000-0000000000a1', :T, '10:00', '11:00', 2), ('71000000-0000-4000-8000-0000000000a2', :T, '12:00', '13:00', 5), ('71000000-0000-4000-8000-0000000000b1', :B, '10:00', '11:00', 2);
insert into v values ('slot', '71000000-0000-4000-8000-0000000000a1'), ('slot2', '71000000-0000-4000-8000-0000000000a2'), ('slotB', '71000000-0000-4000-8000-0000000000b1');

-- ------------------------------------------------ who may call
select is((select array_agg(p.proname::text order by p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace
  and (p.proname like 'public\_%' or p.proname in ('book_visit', 'my_visit', 'buyer_reschedule', 'buyer_cancel', 'set_domain_status'))
  and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))), null, 'the website functions are callable only by the server');

-- ------------------------------------------------ public reads
select is(jsonb_array_length(public.public_plots(:T)), (select count(*)::int from public.plots where tenant_id = :T and status = 'published'), 'the list holds exactly the live plots');
select is((select count(*)::int from jsonb_array_elements(public.public_plots(:T)) p join public.plots x on x.id = (p ->> 'id')::uuid where x.tenant_id <> :T or x.status <> 'published'), 0, 'and no draft or other tenant''s plot');
select is((select array_agg(k order by k) from jsonb_object_keys(public.public_plots(:T) -> 0) k),
  array['area', 'bathrooms', 'bedrooms', 'builtSqm', 'city', 'code', 'depositPaise', 'depthM', 'developer', 'facing', 'floorNo', 'floors', 'forRent', 'frontM', 'furnishing', 'id', 'lat', 'launchOn', 'lng', 'maintenancePaise', 'minMonths', 'name', 'parking', 'photo', 'possessionOn', 'pricePaise', 'priceToPaise', 'project', 'publishedAt', 'ratePaise', 'roadM', 'size', 'sqm', 'stage', 'type', 'unit', 'unitCount', 'unitTypes'], 'a listed plot has these fields and no others');
select is((select array_agg(k order by k) from jsonb_object_keys(public.public_plot(:T, (select code from public.plots where id = pg_temp.g('plot')))) k),
  array['area', 'bathrooms', 'bedrooms', 'builtSqm', 'checkedOn', 'city', 'code', 'depositPaise', 'depthM', 'description', 'developer', 'facing', 'floorNo', 'floors', 'forRent', 'frontM', 'furnishing', 'id', 'insideMunicipal', 'landUse', 'lat', 'launchOn', 'lng', 'maintenancePaise', 'minMonths', 'name', 'papers', 'parking', 'photo', 'photos', 'possessionOn', 'pricePaise', 'priceToPaise', 'project', 'publishedAt', 'ratePaise', 'reraNumber', 'reraProject', 'roadM', 'rules', 'size', 'sqm', 'stage', 'state', 'today', 'type', 'unit', 'unitCount', 'unitTypes', 'videos'],
  'nor has a plot page: adding a field must be a decision');
select ok(public.public_plot(:T, (select code from public.plots where id = pg_temp.g('plot')))::text !~ 'Secret|9811111111|30\.3711|77\.9311', 'the seller and the exact place are not in it');
select is(public.public_plot(:T, (select code from public.plots where id = pg_temp.g('draft'))), null, 'a draft has no page');
select is((select count(*)::int from jsonb_array_elements(public.public_site(:T) -> 'cities')), 1, 'the site lists the tenant''s cities');
select ok(public.public_site(:T)::text !~ 'Udaharan|Indore|SAMPLE-B', 'and nothing of another tenant');
insert into public.plot_media (id, tenant_id, plot_id, kind, path) values ('74000000-0000-4000-8000-000000000001', :T, pg_temp.g('plot'), 'photo', 'x'), ('74000000-0000-4000-8000-000000000002', :T, pg_temp.g('draft'), 'photo', 'y');
select is(public.public_photo(:T, '74000000-0000-4000-8000-000000000001'), 'x', 'a live plot''s photo is public');
select is(public.public_photo(:T, '74000000-0000-4000-8000-000000000002'), null, 'a draft''s photo is not');
select is(public.public_photo(:B, '74000000-0000-4000-8000-000000000001'), null, 'and never on another tenant''s site');

-- ------------------------------------------------ rules follow the plot's own state
select is(public.public_plot(:T, (select code from public.plots where id = pg_temp.g('plot'))) -> 'rules', '[]'::jsonb, 'an unchecked rule is not sent');
update public.state_rules set last_checked = current_date where id = '30000000-0000-4000-8000-000000000001';
select is(jsonb_array_length(public.public_plot(:T, (select code from public.plots where id = pg_temp.g('plot'))) -> 'rules'), 1, 'a checked one is');
select is(public.public_plot(:B, (select code from public.plots where id = pg_temp.g('other'))) -> 'rules', '[]'::jsonb, 'but never on a plot in another state');
select ok(not (public.public_plot(:T, (select code from public.plots where id = pg_temp.g('plot'))) -> 'rules' -> 0 ? 'internalNote'), 'without the internal note');

-- ------------------------------------------------ booking: whose lead
insert into v select 'v1', pg_temp.book('+919820000001', 'token-1', p_outside => true);
insert into v select 'l1', lead_id from public.visits where id = pg_temp.g('v1');
select results_eq(format('select source::text, stage::text, owner_membership_id, lives_outside_state from public.leads where id = %L', pg_temp.g('l1')), $$values ('website', 'visit_planned', null::uuid, true)$$, 'a new buyer is the company''s lead');
select results_eq(format('select status::text, agent_membership_id from public.visits where id = %L', pg_temp.g('v1')), $$values ('confirmed', null::uuid)$$, 'and the visit is confirmed with nobody on it yet');
select is((select count(*)::int from public.consents where visit_id = pg_temp.g('v1')), 1, 'the consent is kept');
select is((select shown_text from public.visit_confirmations where visit_id = pg_temp.g('v1')), 'shown', 'with the words the buyer saw');
select is((select count(*)::int from public.alerts where visit_id = pg_temp.g('v1') and kind = 'website_booking' and membership_id is null), 1, 'and the owner is told');
insert into public.leads (id, tenant_id, name, source, brought_by_membership_id, owner_membership_id, claim_expires_at) values ('70000000-0000-4000-8000-0000000000c1', :T, 'Agent''s Buyer', 'agent', :M_AGENT, :M_AGENT, now() + interval '5 days');
insert into public.lead_contacts (lead_id, tenant_id, phone) values ('70000000-0000-4000-8000-0000000000c1', :T, '+919820000002');
insert into v select 'v2', pg_temp.book('+919820000002', 'token-2');
select results_eq(format('select lead_id, agent_membership_id from public.visits where id = %L', pg_temp.g('v2')), $$values ('70000000-0000-4000-8000-0000000000c1'::uuid, '60000000-0000-4000-8000-000000000013'::uuid)$$, 'a number an agent holds stays with that agent');
select results_eq(format('select kind from public.alerts where visit_id = %L and kind like ''website%%'' order by 1', pg_temp.g('v2')), $$values ('website_booking_kept'), ('website_booking_mine')$$, 'the owner sees why and the agent is told');
select is((select name from public.leads where id = '70000000-0000-4000-8000-0000000000c1'), 'Agent''s Buyer', 'and the form cannot rename the lead');

-- ------------------------------------------------ booking: refusals
select throws_ok($$select pg_temp.book('+919820000003', 'token-3')$$, '23514', 'slot_full', 'the third buyer does not fit in a slot for two');
select is((select count(*)::int from public.lead_contacts where phone = '+919820000003'), 0, 'and a refused booking leaves nothing behind');
select ok((select (s ->> 'full')::boolean from jsonb_array_elements(public.public_slots(:T) -> 'slots') s where s ->> 'id' = pg_temp.g('slot')::text and (s ->> 'date')::date = pg_temp.today() + 1), 'the slot now shows as full');
select lives_ok($$select private.require_open_site('50000000-0000-4000-8000-00000000000a', 'namuna.preview.localhost')$$, 'the free address does');
select throws_ok($$select pg_temp.book('+919820000003', 't', p_slot => pg_temp.g('slot2'), p_host => 'udaharan.localhost')$$, '23514', 'booking_closed', 'nor does another tenant''s address');
select throws_ok($$select pg_temp.book('+919820000003', 't', p_slot => pg_temp.g('slotB'))$$, '23514', 'slot_not_available', 'nor another tenant''s time');
select throws_ok($$select pg_temp.book('+919820000003', 't', p_slot => pg_temp.g('slot2'), p_plot => pg_temp.g('draft'))$$, '23514', 'plot_not_available', 'a draft cannot be booked');
select throws_ok($$select pg_temp.book('+919820000003', 't', p_slot => pg_temp.g('slot2'), p_plot => pg_temp.g('other'))$$, '23514', 'plot_not_available', 'nor another tenant''s plot');
select throws_ok($$select pg_temp.book('+919820000003', 't', p_slot => pg_temp.g('slot2'), p_date => pg_temp.today() - 1)$$, '23514', 'slot_not_available', 'nor yesterday');
select throws_ok($$select pg_temp.book('12345', 't', p_slot => pg_temp.g('slot2'))$$, '22023', 'bad_phone', 'nor a number that is not one');
select pg_temp.book('+919820000001', 'token-1b', p_slot => pg_temp.g('slot2'));
select throws_ok($$select pg_temp.book('+919820000001', 'token-1c', p_slot => pg_temp.g('slot2'), p_date => pg_temp.today() + 2)$$, '23514', 'too_many_visits', 'one number holds two open visits at most');
update public.memberships set status = 'disabled' where id = :M_AGENT;
insert into v select 'v3', pg_temp.book('+919820000002', 'token-3', p_slot => pg_temp.g('slot2'));
select is((select agent_membership_id from public.visits where id = pg_temp.g('v3')), null, 'someone who left the team does not get the visit');
update public.memberships set status = 'active' where id = :M_AGENT;

-- ------------------------------------------------ the buyer's own page
select is(public.my_visit(:T, 'token-1') ->> 'status', 'confirmed', 'the link opens the visit');
select is(public.my_visit(:T, 'token-1') ->> 'agent', null, 'no agent yet');
select is(public.my_visit(:T, 'wrong'), null, 'a wrong link opens nothing');
select is(public.my_visit(:B, 'token-1'), null, 'nor does the right one on another tenant''s site');
select ok(public.my_visit(:T, 'token-1')::text !~ '9820000001|Web Buyer|Secret', 'the page is not sent the phone, the name or the seller');
select pg_temp.login('40000000-0000-4000-8000-000000000012');
select public.assign_lead(:T, (select lead_id from public.visits where tenant_id = :T and agent_membership_id is null and lead_id <> '70000000-0000-4000-8000-0000000000c1' limit 1), :M_AGENT);
reset role;
select is(public.my_visit(:T, 'token-1') ->> 'agent', 'Sample Agent', 'the agent''s name shows once assigned');
select lives_ok($$select public.buyer_reschedule('50000000-0000-4000-8000-00000000000a', 'token-1', pg_temp.today() + 3, pg_temp.g('slot2'))$$, 'the buyer can move it');
select results_eq(format('select status::text, visit_date from public.visits where id = %L', pg_temp.g('v1')), $$values ('confirmed', pg_temp.today() + 3)$$, 'and it stays confirmed');
select is((select count(*)::int from public.alerts where visit_id = pg_temp.g('v1') and kind = 'buyer_moved'), 2, 'the owner and the agent are told');
select lives_ok($$select pg_temp.book('+919820000004', 'token-4')$$, 'and the seat they gave up can be booked');
select throws_ok($$select public.buyer_reschedule('50000000-0000-4000-8000-00000000000a', 'token-1', pg_temp.today() + 1, pg_temp.g('slot'))$$, '23514', 'slot_full', 'they cannot push into a full slot');
select lives_ok($$select public.buyer_cancel('50000000-0000-4000-8000-00000000000a', 'token-1')$$, 'the buyer can cancel');
select throws_ok($$select public.buyer_cancel('50000000-0000-4000-8000-00000000000a', 'token-1')$$, '23514', 'visit_too_late', 'once');
select ok(not (public.my_visit(:T, 'token-1') ->> 'mayChange')::boolean, 'and nothing can be changed after that');

-- ------------------------------------------------ domains
select pg_temp.login('40000000-0000-4000-8000-000000000012');
select throws_ok(format('select public.claim_domain(%L, ''sample-plots.example'')', :T), '42501', null, 'only an owner connects a domain');
reset role;
select pg_temp.login('40000000-0000-4000-8000-000000000011');
select throws_ok(format('select public.claim_domain(%L, ''udaharan.localhost'')', :T), '23505', 'domain_taken', 'another tenant''s domain cannot be taken');
select throws_ok(format('select public.claim_domain(%L, ''no spaces.in'')', :T), '22023', 'domain_invalid', 'a name must be a name');
select lives_ok(format('select public.claim_domain(%L, ''sample-plots.example'')', :T), 'an owner can ask for one');
select throws_ok(format('select public.set_domain_status(%L, ''sample-plots.example'', ''live'', null, ''[]'')', :T), '42501', null, 'but cannot declare it live');
select throws_ok(format('update public.tenant_domains set status = ''live'' where tenant_id = %L', :T), '42501', null, 'by any route');
select throws_ok(format('select public.make_domain_primary(%L, ''sample-plots.example'')', :T), '23514', 'domain_not_live', 'or make it the main one before it works');
reset role;
select is(public.resolve_host('sample-plots.example'), null, 'until then it shows no site');
select public.set_domain_status(:T, 'sample-plots.example', 'live', null, '[]');
select is(public.resolve_host('sample-plots.example') ->> 'tenantId', :T, 'and then it does');
select pg_temp.login('40000000-0000-4000-8000-000000000021');
select throws_ok(format('select public.remove_domain(%L, ''sample-plots.example'')', :B), '22023', 'not_found', 'another owner cannot remove it');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''brand'', %L)', :T || '/logo.webp'), '42501', null, 'or put a logo in its folder');
reset role;
insert into public.tenant_domains (tenant_id, hostname, status, updated_at) values (:B, 'left-behind.example', 'waiting_dns', now() - interval '8 days');
select pg_temp.login('40000000-0000-4000-8000-000000000011');
select lives_ok(format('select public.claim_domain(%L, ''left-behind.example'')', :T), 'a name left unfinished for a week is free again');
reset role;

select * from finish();
rollback;
