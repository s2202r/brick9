-- Messages are never sent twice, reminders, push, privacy requests and reports.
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
grant all on v to authenticated;
grant execute on function pg_temp.g(text) to authenticated;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set OWNER '''40000000-0000-4000-8000-000000000011'''
\set MANAGER '''40000000-0000-4000-8000-000000000012'''
\set AGENT '''40000000-0000-4000-8000-000000000013'''
\set M_OWNER '''60000000-0000-4000-8000-000000000011'''
\set M_AGENT '''60000000-0000-4000-8000-000000000013'''
create function pg_temp.today() returns date language sql security definer as $$ select (private.local_now('50000000-0000-4000-8000-00000000000a'))::date $$;
create function pg_temp.hash(p text) returns text language sql as $$ select encode(extensions.digest(p, 'sha256'), 'hex') $$;
grant execute on function pg_temp.today() to authenticated;
insert into v select 'plot', id from public.plots where tenant_id = :T and status = 'published' order by code limit 1;
insert into public.visit_slots (id, tenant_id, starts_at, ends_at, capacity) values ('71000000-0000-4000-8000-0000000000a1', :T, '10:00', '11:00', 20), ('71000000-0000-4000-8000-0000000000a2', :T, '12:00', '13:00', 20);
create function pg_temp.book(p_phone text, p_token text) returns uuid language sql as $$
  select public.book_visit('50000000-0000-4000-8000-00000000000a', 'namuna.localhost', p_phone, 'Web Buyer', pg_temp.today() + 1, '71000000-0000-4000-8000-0000000000a1', 'on_site', array[pg_temp.g('plot')], null, pg_temp.hash(p_token), 'shown', '1', 'consent', 'device', false);
$$;
create function pg_temp.status(p_visit uuid, p_kind text) returns text language sql as $$ select string_agg(status || coalesce(':' || error_code, ''), ',' order by created_at, status) from public.message_outbox where visit_id = p_visit and kind = p_kind $$;
delete from public.message_outbox;

-- ------------------------------------------------ no number, no messages
insert into v select 'v0', pg_temp.book('+919830000000', 'token-0');
select is((select count(*)::int from public.message_outbox), 0, 'a tenant without a WhatsApp number sends nothing');
select pg_temp.login(:OWNER);
select throws_ok($$select public.set_whatsapp('50000000-0000-4000-8000-00000000000a', '111111', '+919000000011', true)$$, '42501', 'not_allowed', 'an owner cannot pick the number that speaks for them');
reset role;
select pg_temp.login('40000000-0000-4000-8000-000000000001');
select public.set_whatsapp(:T, '111111', '+919000000011', true);
reset role;

-- ------------------------------------------------ one booking, one message
insert into v select 'v1', pg_temp.book('+919830000001', 'token-1');
insert into v select 'l1', lead_id from public.visits where id = pg_temp.g('v1');
select is(pg_temp.status(pg_temp.g('v1'), 'visit_booked'), 'queued', 'a booking queues one message');
update public.visits set status = status where id = pg_temp.g('v1');
select private.message_buyer(x, 'visit_booked', x.id || ':' || x.moves) from public.visits x where id = pg_temp.g('v1');
select is(pg_temp.status(pg_temp.g('v1'), 'visit_booked'), 'queued', 'and doing it again adds nothing');
select ok((select to_jsonb(o)::text !~ '9830000001|Web Buyer|token' from public.message_outbox o where visit_id = pg_temp.g('v1')), 'the row holds no number, name or link');
create temp table got as select public.claim_messages(array['whatsapp'], 10) as j;
select is((select jsonb_array_length(j) from got), 1, 'the sender gets it');
select results_eq($$select j -> 0 ->> 'phone', j -> 0 ->> 'from_id', j -> 0 ->> 'kind', j -> 0 ->> 'host' from got$$, $$values ('+919830000001', '111111', 'visit_booked', 'namuna.localhost')$$, 'with what it needs to send');
insert into v select 'm1', (j -> 0 ->> 'id')::uuid from got;
select is(public.claim_messages(array['whatsapp'], 10), '[]'::jsonb, 'a second sender gets nothing');

-- ------------------------------------------------ the link in the message
select ok(public.message_link(pg_temp.g('m1'), pg_temp.hash('sent-link')), 'the sender makes the link');
select is(public.my_visit(:T, 'sent-link') ->> 'status', 'confirmed', 'it opens the visit');
select is(public.my_visit(:T, 'token-1') ->> 'status', 'confirmed', 'and the buyer''s first link still works');
select is(public.my_visit(:B, 'sent-link'), null, 'but not on another tenant''s site');
select public.remember_lang(:T, 'token-1', 'hi');
select is((select lang from public.leads where id = pg_temp.g('l1')), 'hi', 'the buyer''s language is kept');

-- ------------------------------------------------ refused, lost and late answers
select public.finish_message(pg_temp.g('m1'), 'retry', null, '130429');
select results_eq(format('select status, attempts, send_after > now() from public.message_outbox where id = %L', pg_temp.g('m1')), $$values ('queued', 1, true)$$, 'when nothing was sent, it waits and tries again');
select is(public.claim_messages(array['whatsapp'], 10), '[]'::jsonb, 'not at once');
update public.message_outbox set send_after = now() where id = pg_temp.g('m1');
select is(jsonb_array_length(public.claim_messages(array['whatsapp'], 10)), 1, 'but later');
select public.finish_message(pg_temp.g('m1'), 'unsure', null, 'timeout');
select is(pg_temp.status(pg_temp.g('v1'), 'visit_booked'), 'unsure:timeout', 'a lost answer is marked for a person');
select is((select count(*)::int from public.alerts where kind = 'message_problem' and visit_id = pg_temp.g('v1') and membership_id is null), 1, 'who is told once');
update public.message_outbox set send_after = now() - interval '1 day', claimed_at = now() - interval '1 day' where id = pg_temp.g('m1');
select is(public.claim_messages(array['whatsapp'], 10), '[]'::jsonb, 'and it is never sent again by itself');
select public.finish_message(pg_temp.g('m1'), 'retry', null, 'late');
select is(pg_temp.status(pg_temp.g('v1'), 'visit_booked'), 'unsure:timeout', 'a late "try again" does not revive it');
select public.message_status('222222', pg_temp.g('m1'), 'wamid.1', 'delivered', null);
select is(pg_temp.status(pg_temp.g('v1'), 'visit_booked'), 'unsure:timeout', 'a report from another number changes nothing');
select public.message_status('111111', pg_temp.g('m1'), 'wamid.1', 'delivered', null);
select is(pg_temp.status(pg_temp.g('v1'), 'visit_booked'), 'delivered', 'the delivery report settles it');
select public.message_status('111111', pg_temp.g('m1'), 'wamid.1', 'sent', null);
select public.message_status('111111', null, 'wamid.1', 'failed', '131026');
select is(pg_temp.status(pg_temp.g('v1'), 'visit_booked'), 'delivered', 'reports out of order do not step back');
select public.message_status('111111', null, 'wamid.1', 'read', null);
select is(pg_temp.status(pg_temp.g('v1'), 'visit_booked'), 'read', 'only forward');

-- A sender that died half way.
insert into v select 'v2', pg_temp.book('+919830000002', 'token-2');
select is(jsonb_array_length(public.claim_messages(array['whatsapp'], 10)), 1, 'a message is taken');
update public.message_outbox set claimed_at = now() - interval '11 minutes' where visit_id = pg_temp.g('v2');
select is(public.claim_messages(array['whatsapp'], 10), '[]'::jsonb, 'if its sender dies, nobody else sends it');
select is(pg_temp.status(pg_temp.g('v2'), 'visit_booked'), 'unsure:no_answer', 'it waits for a person');

-- ------------------------------------------------ a person decides
insert into v select 'm2', id from public.message_outbox where visit_id = pg_temp.g('v2');
select pg_temp.login(:AGENT);
select throws_ok(format('select public.settle_message(''50000000-0000-4000-8000-00000000000a'', %L, true)', pg_temp.g('m2')), '42501', 'not_allowed', 'not an agent');
select is((select count(*)::int from public.message_outbox), 0, 'who cannot see messages either');
reset role;
select pg_temp.login('40000000-0000-4000-8000-000000000021');
select public.settle_message(:B, pg_temp.g('m2'), true);
reset role;
select is((select handled_at from public.message_outbox where id = pg_temp.g('m2')), null, 'nor another tenant');
select pg_temp.login(:MANAGER);
select public.settle_message(:T, pg_temp.g('m2'), true);
select public.settle_message(:T, pg_temp.g('m2'), true);
reset role;
select is(pg_temp.status(pg_temp.g('v2'), 'visit_booked'), 'queued,unsure:no_answer', 'two taps on "send again" make one new message');

-- ------------------------------------------------ old news is dropped
update public.visits set slot_id = '71000000-0000-4000-8000-0000000000a2' where id = pg_temp.g('v2');
select is((select count(*)::int from public.message_outbox where visit_id = pg_temp.g('v2') and kind = 'visit_booked' and status = 'queued'), 2, 'a new time is a new message');
select is(jsonb_array_length(public.claim_messages(array['whatsapp'], 10)), 1, 'and only the new one goes out');
select ok(pg_temp.status(pg_temp.g('v2'), 'visit_booked') like '%cancelled:changed%', 'the old one is dropped');
insert into v select 'v3', pg_temp.book('+919830000003', 'token-3');
update public.visits set status = 'cancelled' where id = pg_temp.g('v3');
select is((select jsonb_agg(m ->> 'kind') from jsonb_array_elements(public.claim_messages(array['whatsapp'], 10)) m), '["visit_cancelled"]'::jsonb, 'booked and cancelled at once: only the cancellation goes out');

-- ------------------------------------------------ reminders
insert into v select 'v4', pg_temp.book('+919830000004', 'token-4');
update public.message_outbox set status = 'sent', created_at = now() - interval '4 hours' where visit_id = pg_temp.g('v4');
-- Whatever the clock says now, this visit starts in 50 minutes.
insert into public.visit_slots (id, tenant_id, starts_at, ends_at, capacity)
  select '71000000-0000-4000-8000-0000000000a3', :T, least(((private.local_now(:T)) + interval '50 minutes')::time, '23:50'), '23:59', 20;
create temp table soon as select private.local_now(:T) + interval '50 minutes' as at;
update public.visits set visit_date = (select at::date from soon), slot_id = '71000000-0000-4000-8000-0000000000a3', agent_membership_id = :M_AGENT where id = pg_temp.g('v4');
update public.message_outbox set created_at = now() - interval '4 hours' where visit_id = pg_temp.g('v4');
insert into public.push_subscriptions (tenant_id, membership_id, endpoint, p256dh, auth) values (:T, :M_AGENT, 'https://push.example/agent', 'k', 'a');
select private.queue_reminders();
select private.queue_reminders();
select is((select count(*)::int from public.message_outbox where visit_id = pg_temp.g('v4') and kind = 'visit_soon'), 1, 'the agent is reminded once, however often the job runs');
select ok((select count(*) from public.message_outbox where visit_id = pg_temp.g('v4') and kind = 'visit_reminder') = case when extract(hour from private.local_now(:T)) >= 7 then 1 else 0 end, 'so is the buyer, but not at night');
select ok((select extract(hour from private.decent_time(:T, (d + time '02:00') at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata') = 8 from (select pg_temp.today() as d) x), 'what can wait waits for 8 in the morning');
select is(private.decent_time(:T, (pg_temp.today() + time '22:00') at time zone 'Asia/Kolkata'), (pg_temp.today() + 1 + time '08:00') at time zone 'Asia/Kolkata', 'the next one, after 9 in the evening');
insert into public.leads (id, tenant_id, name, source, brought_by_membership_id, owner_membership_id, next_follow_up_at) values ('70000000-0000-4000-8000-0000000000d1', :T, 'Call Me', 'agent', :M_AGENT, :M_AGENT, now() - interval '5 minutes');
select private.queue_reminders();
select private.queue_reminders();
select is((select count(*)::int from public.message_outbox where kind = 'follow_up_due'), 1, 'a follow-up is announced once');
update public.leads set next_follow_up_at = now() + interval '1 day' where id = '70000000-0000-4000-8000-0000000000d1';
update public.message_outbox set send_after = now() where kind = 'follow_up_due';
select public.claim_messages(array['push'], 100);
select is((select error_code from public.message_outbox where kind = 'follow_up_due'), 'changed', 'and dropped when it was moved');

-- ------------------------------------------------ push
select pg_temp.login(:OWNER);
select public.save_push(:T, 'https://push.example/phone', 'k', 'a', 'en');
select public.save_push(:T, 'https://push.example/phone', 'k2', 'a', 'en');
select is((select count(*)::int from public.push_subscriptions), 1, 'one phone is kept once, and a person sees only their own');
reset role;
insert into public.alerts (tenant_id, kind, dedupe_key, lead_id) values (:T, 'website_booking', 'p1', pg_temp.g('l1')), (:B, 'website_booking', 'p1', null);
select is((select count(*)::int from public.message_outbox o join public.push_subscriptions s on s.id = o.subscription_id where o.kind = 'website_booking' and s.endpoint = 'https://push.example/phone'
  and o.alert_id = (select id from public.alerts where dedupe_key = 'p1' and tenant_id = :T)), 1, 'news for the owner goes to the owner''s phone');
select is((select count(*)::int from public.message_outbox where alert_id in (select id from public.alerts where tenant_id = :T and dedupe_key = 'p1') and subscription_id in (select id from public.push_subscriptions where membership_id = :M_AGENT)), 0, 'not the agent''s');
select ok((select public.claim_messages(array['push'], 100)::text !~ '98300000|919000'), 'a notification carries no phone number');
select pg_temp.login(:AGENT);
select public.save_push(:T, 'https://push.example/phone', 'k', 'a', 'en');
reset role;
select is((select array_agg(membership_id) from public.push_subscriptions where endpoint = 'https://push.example/phone'), array[:M_AGENT::uuid], 'a shared phone belongs to whoever logged in last');
insert into public.alerts (tenant_id, kind, dedupe_key, membership_id) values (:T, 'lead_assigned', 'p2', :M_AGENT);
update public.memberships set status = 'disabled' where id = :M_AGENT;
select is(public.claim_messages(array['push'], 100), '[]'::jsonb, 'someone who left gets nothing more');
update public.memberships set status = 'active' where id = :M_AGENT;
insert into public.alerts (tenant_id, kind, dedupe_key, membership_id) values (:T, 'lead_assigned', 'p3', :M_AGENT);
update public.alerts set read_at = now() where dedupe_key = 'p3';
select is(public.claim_messages(array['push'], 100), '[]'::jsonb, 'nor is news that was already read announced');
select pg_temp.login(:AGENT);
select public.drop_push(:T, 'https://push.example/phone');
select is((select count(*)::int from public.push_subscriptions where endpoint like '%phone'), 0, 'logging out forgets the phone');
reset role;

-- ------------------------------------------------ staff send the confirmation link
insert into public.leads (id, tenant_id, name, source, brought_by_membership_id, owner_membership_id) values ('70000000-0000-4000-8000-0000000000d2', :T, 'Ask Me', 'agent', :M_AGENT, :M_AGENT);
insert into public.lead_contacts (lead_id, tenant_id, phone) values ('70000000-0000-4000-8000-0000000000d2', :T, '+919830000009');
select pg_temp.login(:AGENT);
insert into v select 'v5', public.create_visit(:T, '70000000-0000-4000-8000-0000000000d2', pg_temp.today() + 2, '71000000-0000-4000-8000-0000000000a1', 'on_site', array[pg_temp.g('plot')]);
select is(public.send_visit_link(:T, pg_temp.g('v5'), 'device'), 'queued', 'an agent sends the link');
select is(public.send_visit_link(:T, pg_temp.g('v5'), 'device'), 'already', 'tapping again does not send it twice');
reset role;
create temp table asked as select m from jsonb_array_elements(public.claim_messages(array['whatsapp'], 100)) m where m ->> 'kind' = 'visit_confirm';
select is((select count(*)::int from asked), 1, 'the buyer is asked');
select ok(public.message_link((select (m ->> 'id')::uuid from asked), pg_temp.hash('ask-link')), 'with a fresh link');
select is(public.my_visit(:T, 'ask-link'), null, 'which cannot change the visit before the buyer confirms');
select pg_temp.login('40000000-0000-4000-8000-000000000021');
select throws_ok(format('select public.send_visit_link(''50000000-0000-4000-8000-00000000000a'', %L, ''d'')', pg_temp.g('v5')), '42501', 'not_allowed', 'another agent cannot send it');
reset role;

-- ------------------------------------------------ stop
select public.buyer_wrote('222222', '+919830000004', 'stop');
select is((select count(*)::int from public.leads where messages_stopped_at is not null), 0, 'a reply to an unknown number stops nothing');
select public.buyer_wrote('111111', '+919830000004', 'stop');
select is((select count(*)::int from public.leads where messages_stopped_at is not null), 1, 'a buyer can stop messages by replying');
update public.visits set status = 'cancelled' where id = pg_temp.g('v4');
select is(pg_temp.status(pg_temp.g('v4'), 'visit_cancelled'), null, 'and then gets none');

-- ------------------------------------------------ privacy requests
select throws_ok($$select public.ask_privacy('50000000-0000-4000-8000-00000000000a', 'udaharan.localhost', 'erase', 'x', '+919830000001', '')$$, '42501', 'not_allowed', 'a request belongs to the site it was made on');
select public.ask_privacy(:T, 'namuna.localhost', 'erase', 'Web Buyer', '+919830000001', 'please');
select public.ask_privacy(:T, 'namuna.localhost', 'erase', 'Web Buyer', '+919830000001', 'please');
select is((select count(*)::int from public.privacy_requests where tenant_id = :T), 1, 'asking twice is one request');
insert into v select 'r1', id from public.privacy_requests where tenant_id = :T;
select is((select count(*)::int from public.alerts where kind = 'privacy_request' and membership_id = :M_OWNER), 1, 'the owner is told');
select pg_temp.login(:MANAGER);
select is((select count(*)::int from public.privacy_requests), 0, 'a manager does not see requests');
select throws_ok(format('select public.erase_buyer(''50000000-0000-4000-8000-00000000000a'', %L)', pg_temp.g('r1')), '42501', 'not_allowed', 'or delete anyone');
reset role;
select pg_temp.login(:OWNER);
select is(public.export_buyer(:T, pg_temp.g('r1')) ->> 'name', 'Web Buyer', 'the owner can export what is held');
select is(jsonb_array_length(public.export_buyer(:T, pg_temp.g('r1')) -> 'consents'), 1, 'with the consent given');
select throws_ok(format('select public.close_privacy(''50000000-0000-4000-8000-00000000000a'', %L, ''done'', '''')', pg_temp.g('r1')), '23514', 'erase_first', 'a deletion cannot be called done without deleting');
reset role;
insert into public.disputes (tenant_id, lead_id, reason) values (:T, pg_temp.g('l1'), 'Web Buyer says no');
select pg_temp.login(:OWNER);
select throws_ok(format('select public.erase_buyer(''50000000-0000-4000-8000-00000000000a'', %L)', pg_temp.g('r1')), '23514', 'buyer_has_open_money', 'not while a dispute is open');
reset role;
update public.disputes set resolved_at = now(), resolution = 'Web Buyer agreed' where lead_id = pg_temp.g('l1');
create temp table before as select (select count(*) from public.lead_events where lead_id = pg_temp.g('l1')) as events, (select count(*) from public.consents where lead_id = pg_temp.g('l1')) as consents, (select count(*) from public.message_outbox where kind = 'visit_cancelled') as messages;
select pg_temp.login(:OWNER);
select ok(public.erase_buyer(:T, pg_temp.g('r1')), 'then the buyer is deleted');
reset role;
select results_eq(format('select name, note, phone_last3::text, lang, erased_at is not null from public.leads where id = %L', pg_temp.g('l1')), $$values ('—', '', '', null::text, true)$$, 'the name, note and number are gone');
select is((select count(*)::int from public.lead_contacts where lead_id = pg_temp.g('l1')), 0, 'the contact row too');
select is((select status::text from public.visits where id = pg_temp.g('v1')), 'cancelled', 'the coming visit is cancelled');
select is((select count(*) from public.message_outbox where kind = 'visit_cancelled'), (select messages from before), 'without a message');
select ok((select count(*) from public.lead_events where lead_id = pg_temp.g('l1')) > (select events from before) and (select count(*) from public.consents where lead_id = pg_temp.g('l1')) = (select consents from before), 'and the history is still there');
select results_eq(format('select status, phone, name, message from public.privacy_requests where id = %L', pg_temp.g('r1')), $$values ('done', null::text, null::text, '')$$, 'the request itself keeps no details');
select is(public.my_visit(:T, 'token-1'), null, 'the old links are dead');
-- Nothing anywhere still names this buyer.
create function pg_temp.traces(p text) returns text[] language plpgsql as $$
declare r record; n bigint; found_in text[] := '{}';
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('select count(*) from public.%I x where to_jsonb(x)::text like %L', r.tablename, '%' || p || '%') into n;
    if n > 0 then found_in := found_in || r.tablename::text; end if;
  end loop;
  return found_in;
end $$;
select is(pg_temp.traces('9830000001'), '{}'::text[], 'no table still holds the number');
insert into v select 'v6', pg_temp.book('+919830000001', 'token-6');
select isnt((select lead_id from public.visits where id = pg_temp.g('v6')), pg_temp.g('l1'), 'coming back later makes a new lead');
select public.ask_privacy(:T, 'namuna.localhost', 'stop', '', '+919830000001', '');
insert into v select 'r2', id from public.privacy_requests where tenant_id = :T and status = 'open';
select pg_temp.login(:OWNER);
select public.close_privacy(:T, pg_temp.g('r2'), 'done', '');
select ok((select messages_stopped_at is not null from public.leads l join public.visits x on x.lead_id = l.id where x.id = pg_temp.g('v6')), '"stop messages" stops them');
select throws_ok(format('select public.close_privacy(''50000000-0000-4000-8000-00000000000a'', %L, ''refused'', ''late'')', pg_temp.g('r2')), '23514', 'request_closed', 'a closed request stays closed');
reset role;

-- ------------------------------------------------ reports
select pg_temp.login(:OWNER);
select ok((public.report(:T, 30) ->> 'leads')::int >= 5, 'the owner sees the month');
select ok(public.report(:T, 30) ? 'receivedPaise' and public.report(:T, 30) ->> 'receivedPaise' is not null, 'with the money');
select is((public.report(:T, 30, '10000000-0000-4000-8000-000000000111') ->> 'leads')::int, 0, 'another tenant''s area has nothing in it');
select ok((public.report(:T, 30) ->> 'leads')::int >= (public.report(:T, 30, (select location_id from public.plots where id = pg_temp.g('plot'))) ->> 'leads')::int, 'an area is part of the whole');
reset role;
select pg_temp.login(:MANAGER);
select is(public.report(:T, 30) ->> 'receivedPaise', null, 'a manager does not see the money');
reset role;
select pg_temp.login(:AGENT);
select throws_ok($$select public.report('50000000-0000-4000-8000-00000000000a', 30)$$, '42501', 'not_allowed', 'an agent has no report');
reset role;
select is((select array_agg(p.proname::text order by p.proname) from pg_proc p where p.pronamespace = 'public'::regnamespace
  and p.proname in ('claim_messages', 'message_link', 'finish_message', 'forget_push', 'message_status', 'buyer_wrote', 'remember_lang', 'ask_privacy')
  and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))), null, 'the sender''s functions are callable only by the server');

-- ------------------------------------------------ the agent on the visit, and messages that are too late
delete from public.message_outbox;
insert into v select 'v9', pg_temp.book('+919830000099', 'token-9');
update public.visits set agent_membership_id = :M_AGENT where id = pg_temp.g('v9');
insert into v select 'v10', pg_temp.book('+919830000098', 'token-10');
insert into v select 'm9', (public.claim_messages(array['whatsapp'], 1) -> 0 ->> 'id')::uuid;
insert into v select 'm9v', visit_id from public.message_outbox where id = pg_temp.g('m9');
update public.visits set agent_membership_id = :M_AGENT where id = pg_temp.g('m9v');
update public.visits set agent_membership_id = null where id in (pg_temp.g('v9'), pg_temp.g('v10')) and id <> pg_temp.g('m9v');
select public.finish_message(pg_temp.g('m9'), 'refused', null, '131026');
select is((select count(*)::int from public.alerts where kind = 'message_problem_mine' and visit_id = pg_temp.g('m9v') and membership_id = :M_AGENT), 1, 'the agent of the visit is told too');
select pg_temp.login(:AGENT);
select results_eq('select distinct visit_id from public.message_outbox', $$select id from v where k = 'm9v'$$, 'and sees the messages of their own visits only');
reset role;
update public.message_outbox set expires_at = now() - interval '1 second' where status = 'queued';
select is(public.claim_messages(array['whatsapp'], 10), '[]'::jsonb, 'a message that is too late is not sent');
select is((select count(*)::int from public.message_outbox where channel = 'whatsapp' and status = 'cancelled' and error_code = 'too_late'), 1, 'and says why');

select * from finish();
rollback;
