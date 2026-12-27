-- Publishing, leads, visits, deals and commission, called the way a signed-in user can call them.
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
create temp table v (k text primary key, id uuid);
grant all on v to authenticated;
create function pg_temp.g(p text) returns uuid language sql as $$ select id from v where k = p $$;
grant execute on function pg_temp.g(text) to authenticated;
-- The real helpers stay private; these stand-ins let the tests use them while logged in.
create function pg_temp.away(a float8, b float8, c float8, d float8) returns float8 language sql security definer as $$ select private.distance_m(a, b, c, d) $$;
create function pg_temp.today() returns date language sql security definer as $$ select (private.local_now('50000000-0000-4000-8000-00000000000a'))::date $$;
grant execute on function pg_temp.away(float8, float8, float8, float8), pg_temp.today() to authenticated;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set OWNER '''40000000-0000-4000-8000-000000000011'''
\set MANAGER '''40000000-0000-4000-8000-000000000012'''
\set AGENT '''40000000-0000-4000-8000-000000000013'''
\set PARTNER '''40000000-0000-4000-8000-000000000021'''
\set M_AGENT '''60000000-0000-4000-8000-000000000013'''
\set M_PARTNER '''60000000-0000-4000-8000-000000000014'''
\set M_OWNER '''60000000-0000-4000-8000-000000000011'''
\set AREA '''10000000-0000-4000-8000-000000000012'''
insert into v select 'plot', id from public.plots where tenant_id = :T limit 1;
delete from public.plot_checks where tenant_id = :T;

-- ------------------------------------------------ publishing
select pg_temp.login(:OWNER);
select throws_ok(format('select public.publish_plot(%L, %L)', :T, pg_temp.g('plot')), '23514', 'plot_not_ready', 'no publishing without checks');
select ok('title' = any (public.plot_missing(:T, pg_temp.g('plot'))) and 'layout_approval' = any (public.plot_missing(:T, pg_temp.g('plot'))), 'the list names the missing papers');
select throws_ok(format('select public.record_plot_check(%L, %L, ''title'', '''', %L, current_date)', :T, pg_temp.g('plot'), :T || '/' || pg_temp.g('plot') || '/nope.pdf'), '23514', 'document_missing', 'a check cannot name a file that was never uploaded');
select lives_ok(format('select public.record_plot_check(%L, %L, ''title'', '''', null, current_date - 1)', :T, pg_temp.g('plot')), 'a check without its document is saved');
select ok('title' = any (public.plot_missing(:T, pg_temp.g('plot'))), 'but does not count for publishing');
reset role;
insert into storage.objects (bucket_id, name) select 'plot-documents', :T || '/' || pg_temp.g('plot') || '/' || f from unnest(array['a.pdf', 'b.pdf']) f;
select pg_temp.login(:MANAGER);
select throws_ok(format('select public.record_plot_check(%L, %L, ''title'', '''', null, current_date)', :T, pg_temp.g('plot')), '42501', null, 'only an owner signs off papers');
select is((select count(*)::int from storage.objects where bucket_id = 'plot-documents'), 2, 'a manager can open documents');
reset role;
select pg_temp.login(:AGENT);
select is((select count(*)::int from storage.objects where bucket_id = 'plot-documents'), 0, 'an agent cannot open documents');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''plot-documents'', %L)', :T || '/' || pg_temp.g('plot') || '/c.pdf'), '42501', null, 'or add them');
reset role;
select pg_temp.login('40000000-0000-4000-8000-0000000000ff');
select is((select count(*)::int from storage.objects), 0, 'an outsider sees no files');
reset role;
select pg_temp.login(:OWNER);
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''plot-media'', %L)', '50000000-0000-4000-8000-00000000000b/' || pg_temp.g('plot') || '/c.webp'), '42501', null, 'an owner cannot put files in another tenant''s folder');
select public.record_plot_check(:T, pg_temp.g('plot'), 'title', 'T1', :T || '/' || pg_temp.g('plot') || '/a.pdf', current_date - 1);
select public.record_plot_check(:T, pg_temp.g('plot'), 'layout_approval', 'L1', :T || '/' || pg_temp.g('plot') || '/b.pdf', current_date - 1);
update public.plots set rera_not_needed_reason = 'sample' where id = pg_temp.g('plot');
select is(public.plot_missing(:T, pg_temp.g('plot')), '{}'::text[], 'nothing is missing now');
insert into public.plot_locations (plot_id, tenant_id, lat, lng) values (pg_temp.g('plot'), :T, 30, 78);
select ok(pg_temp.away(30, 78, approx_lat, approx_lng) between 290 and 810, 'the public point is 300 to 800 m from the real one') from public.plots where id = pg_temp.g('plot');
insert into v select 'approx', md5(approx_lat::text || approx_lng::text)::uuid from public.plots where id = pg_temp.g('plot');
update public.plot_locations set lat = 30.0001 where plot_id = pg_temp.g('plot');
select is((select md5(approx_lat::text || approx_lng::text)::uuid from public.plots where id = pg_temp.g('plot')), pg_temp.g('approx'), 'a small correction does not move the public point');
select lives_ok(format('select public.publish_plot(%L, %L)', :T, pg_temp.g('plot')), 'then it publishes');
select throws_ok(format('update public.plots set size_entered = 999 where id = %L', pg_temp.g('plot')), '23514', 'plot_is_published', 'the land behind checked papers cannot change while live');
reset role;

-- ------------------------------------------------ leads
select pg_temp.login(:AGENT);
select throws_ok(format('select public.register_lead(%L, ''12345'', ''x'', ''agent'', %L)', :T, :AREA), '22023', 'bad_phone', 'a bad number is refused');
insert into v select 'lead', (public.register_lead(:T, '+919800000001', 'Buyer One', 'agent', :AREA) ->> 'lead')::uuid;
select is(public.register_lead(:T, '+919800000001', 'Buyer One', 'agent', :AREA) ->> 'status', 'yours', 'registering your own lead again says so');
select is((select phone_last3 from public.leads where id = pg_temp.g('lead')), '001', 'the last digits are kept for the list');
reset role;
select is((select claim_expires_at::date - now()::date from public.leads where id = pg_temp.g('lead')), (select lead_claim_days from public.tenant_settings where tenant_id = :T), 'the claim lasts the tenant''s number of days');
select pg_temp.login(:PARTNER);
select is(public.register_lead(:T, '+919800000001', 'Other', 'agent', :AREA), '{"status": "already_registered"}'::jsonb, 'the second agent learns nothing but "already registered"');
select throws_ok(format('select public.reveal_phone(%L, %L, ''call'')', :T, pg_temp.g('lead')), '42501', null, 'and cannot get the number');
reset role;
select is((select count(*)::int from public.lead_events where lead_id = pg_temp.g('lead') and kind = 'duplicate_attempt'), 1, 'the attempt is logged');
select is((select count(*)::int from public.alerts where kind = 'duplicate_attempt' and membership_id is null), 1, 'and the owner is told');
select is((select name from public.leads where id = pg_temp.g('lead')), 'Buyer One', 'and the lead is unchanged');

select pg_temp.login(:MANAGER);
select throws_ok(format('select public.assign_lead(%L, %L, %L, ''because'')', :T, pg_temp.g('lead'), :M_PARTNER), '42501', null, 'a manager cannot take a brought lead away');
insert into v select 'company', (public.register_lead(:T, '+919800000002', 'Buyer Two', 'walk_in', :AREA) ->> 'lead')::uuid;
select lives_ok(format('select public.assign_lead(%L, %L, %L)', :T, pg_temp.g('company'), :M_AGENT), 'but can hand out a company lead');
reset role;
select pg_temp.login(:OWNER);
select throws_ok(format('select public.assign_lead(%L, %L, %L)', :T, pg_temp.g('lead'), :M_PARTNER), '22023', 'reason_needed', 'an owner must explain it');
select throws_ok(format('select public.update_lead(%L, %L, ''won'', null, '''')', :T, pg_temp.g('lead')), '23514', 'won_needs_deal', 'a lead is won only by a deal');
select throws_ok(format('select public.move_lead(%L, %L, ''won'')', :T, pg_temp.g('lead')), '23514', 'won_needs_deal', 'not on the board either');
select public.update_lead(:T, pg_temp.g('company'), 'new', '2030-01-01', 'Keep me');
select public.move_lead(:T, pg_temp.g('company'), 'contacted');
select results_eq(format('select stage::text, note, next_follow_up_at from public.leads where id = %L', pg_temp.g('company')), $$values ('contacted', 'Keep me', '2030-01-01'::timestamptz)$$, 'moving a card keeps the note and the follow-up');
select throws_ok(format('select public.move_lead(%L, %L, ''lost'')', '50000000-0000-4000-8000-00000000000b', pg_temp.g('company')), '42501', null, 'and works only in the own business');
select public.update_lead(:T, pg_temp.g('company'), 'new', null, '');
reset role;
select pg_temp.login(:AGENT);
select is((select count(*)::int from public.lead_contacts where lead_id = pg_temp.g('company')), 0, 'C1: the agent''s own token cannot read a company lead''s phone');
select is(public.reveal_phone(:T, pg_temp.g('company'), 'call'), '+919800000002', 'calling reveals it');
reset role;
select is((select count(*)::int from public.audit_log where action = 'reveal_phone' and entity_id = pg_temp.g('company')), 1, 'and is written down');

update public.tenant_settings set max_leads_per_agent_day = 1 where tenant_id = :T;
select pg_temp.login(:AGENT);
select is(public.register_lead(:T, '+919800000009', 'x', 'agent', :AREA) ->> 'status', 'limit', 'the daily limit holds');
reset role;
update public.tenant_settings set max_leads_per_agent_day = 30 where tenant_id = :T;

-- a claim that ran out
select pg_temp.login(:AGENT);
insert into v select 'old', (public.register_lead(:T, '+919800000003', 'Old', 'agent', :AREA) ->> 'lead')::uuid;
reset role;
update public.leads set claim_expires_at = now() - interval '1 minute' where id = pg_temp.g('old');
select is(private.lapse_claims(), 1, 'an expired claim lapses');
select is(private.lapse_claims(), 0, 'once');
select is((select owner_membership_id from public.leads where id = pg_temp.g('old')), null, 'and the lead goes to the company');
select pg_temp.login(:PARTNER);
select is(public.register_lead(:T, '+919800000003', 'Again', 'agent', :AREA) ->> 'status', 'registered', 'another agent may then bring it');
reset role;

-- ------------------------------------------------ visits
select results_eq($$select f::text || '>' || t::text || ':' || m::text from unnest(enum_range(null::public.visit_status)) f, unnest(enum_range(null::public.visit_status)) t, unnest(enum_range(null::public.visit_mode)) m
    where private.visit_can_move(f, t, m) and f::text || '>' || t::text not in ('requested>awaiting_buyer','requested>confirmed','requested>cancelled','awaiting_buyer>confirmed','awaiting_buyer>requested','awaiting_buyer>cancelled',
      'confirmed>started','confirmed>requested','confirmed>cancelled','confirmed>no_show','started>no_show','started>cancelled','checked_in>completed') order by 1$$,
  array['started>checked_in:on_site', 'started>completed:video'], 'no other visit move is allowed');

insert into public.visit_slots (id, tenant_id, starts_at, ends_at, capacity) values ('71000000-0000-4000-8000-000000000001', :T, '00:00', '23:59:59', 1);
select pg_temp.login(:AGENT);
insert into v select 'visit', public.create_visit(:T, pg_temp.g('lead'), pg_temp.today(), '71000000-0000-4000-8000-000000000001', 'on_site', array[pg_temp.g('plot')]);
select throws_ok(format('select public.create_visit(%L, %L, %L, ''71000000-0000-4000-8000-000000000001'', ''on_site'', array[%L]::uuid[])', :T, pg_temp.g('lead'), pg_temp.today(), pg_temp.g('plot')), '23514', 'slot_full', 'a full slot refuses');
select throws_ok(format('select public.start_visit(%L, %L)', :T, pg_temp.g('visit')), '23514', 'visit_wrong_step', 'a visit cannot start before the buyer agrees');
select is((select count(*)::int from public.plot_locations), 0, 'no exact location before the buyer agrees');
select public.issue_visit_link(:T, pg_temp.g('visit'), encode(extensions.digest('tok', 'sha256'), 'hex'), 'dev1');
select is((select count(*)::int from public.plot_locations), 0, 'nor while waiting');
select throws_ok(format('select public.buyer_confirm(%L, ''tok'', ''x'', ''1'', ''x'', ''d'', false)', :T), '42501', null, 'staff cannot call the buyer''s confirmation');
select throws_ok('select token_hash from public.visit_confirmations', '42501', null, 'nor read the link''s hash');
reset role;
select is(public.buyer_visit(:T, 'wrong', 'd'), null, 'a wrong link shows nothing');
select is(public.buyer_visit('50000000-0000-4000-8000-00000000000b', 'tok', 'd'), null, 'nor does the link on another tenant''s site');
select ok(public.buyer_visit(:T, 'tok', 'dev1')::text !~ '"(lat|lng|seller|phone)', 'the buyer''s page carries no exact place, seller or phone');
select is(public.buyer_confirm(:T, 'tok', 'shown words', '1', 'consent words', 'dev1', false), 'confirmed', 'the buyer agrees');
select is(public.buyer_confirm(:T, 'tok', 'other words', '1', 'x', 'dev1', false), 'confirmed', 'a second tap changes nothing');
select results_eq('select shown_text, flagged from public.visit_confirmations', $$values ('shown words', true)$$, 'the exact words are kept, and the same phone is flagged');
select is((select count(*)::int from public.consents), 1, 'consent is stored once');
select is((select count(*)::int from public.alerts where kind = 'suspicious_confirm'), 1, 'and the owner is warned');

select pg_temp.login(:AGENT);
select is((select count(*)::int from public.plot_locations), 1, 'now the agent has the exact location');
select public.start_visit(:T, pg_temp.g('visit'));
select throws_ok(format('select public.complete_visit(%L, %L)', :T, pg_temp.g('visit')), '23514', 'visit_wrong_step', 'a site visit cannot finish without a check-in');
select is(public.check_in(:T, pg_temp.g('visit'), pg_temp.g('plot'), 30.0001 + 150 / 111195.0, 78, 10) ->> 'why', 'too_far', '150 m is refused');
select is(public.check_in(:T, pg_temp.g('visit'), pg_temp.g('plot'), 30.0001, 78, 51) ->> 'why', 'weak_gps', 'weak GPS is refused');
select throws_ok(format('select public.override_check_in(%L, %L, %L, ''no signal'')', :T, pg_temp.g('visit'), pg_temp.g('plot')), '42501', null, 'an agent cannot override');
select is(public.check_in(:T, pg_temp.g('visit'), pg_temp.g('plot'), 30.0001 + 50 / 111195.0, 78, 10) ->> 'ok', 'true', '50 m is accepted');
select public.save_live_point(:T, pg_temp.g('visit'), 30, 78, 10);
select public.save_live_point(:T, pg_temp.g('visit'), 30, 78, 10);
select public.complete_visit(:T, pg_temp.g('visit'));
select throws_ok(format('select public.save_live_point(%L, %L, 30, 78, 10)', :T, pg_temp.g('visit')), '23514', 'visit_wrong_step', 'no location is taken after the visit');
select is((select count(*)::int from public.plot_locations), 0, 'the agent loses the exact location when the visit ends');
reset role;
select is((select count(*)::int from public.visit_locations where kind = 'live'), 1, 'live points are thinned out');
select is((select count(*)::int from public.visit_locations where kind = 'refused'), 2, 'refused check-ins are kept');

-- "already seen it": only an owner or manager may continue
select pg_temp.login(:OWNER);
insert into v select 'visit2', public.create_visit(:T, pg_temp.g('company'), pg_temp.today() + 1, '71000000-0000-4000-8000-000000000001', 'on_site', array[pg_temp.g('plot')]);
select public.issue_visit_link(:T, pg_temp.g('visit2'), encode(extensions.digest('tok2', 'sha256'), 'hex'), 'dev1');
reset role;
select is(public.buyer_seen_before(:T, 'tok2', array[pg_temp.g('plot')]), 'seen', 'the buyer says they saw it before');
select is(public.buyer_confirm(:T, 'tok2', 'x', '1', 'x', 'd', false), 'seen', 'which stops the confirmation');
select pg_temp.login(:AGENT);
select throws_ok(format('select public.issue_visit_link(%L, %L, ''h'', ''d'')', :T, pg_temp.g('visit2')), '42501', 'owner_must_decide', 'the agent cannot send a new link over it');
select throws_ok(format('select public.reschedule_visit(%L, %L, %L, ''71000000-0000-4000-8000-000000000001'', array[%L]::uuid[])', :T, pg_temp.g('visit2'), pg_temp.today() + 2, pg_temp.g('plot')), '42501', 'owner_must_decide', 'or clear it by rescheduling');
reset role;

-- ------------------------------------------------ deals and commission
update public.tenant_rates set buyer_brokerage_bps = 100, seller_brokerage_bps = 200, agent_share_own_bps = 5000, agent_share_company_bps = null where tenant_id = :T;
create function pg_temp.plots(n int) returns void language sql as $$
  with x as (insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise, status)
    select '50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000012', 10, '20000000-0000-4000-8000-000000000001', 100, 'published' from generate_series(1, n) returning id)
  insert into v select 'p' || row_number() over (), id from x $$;
select pg_temp.plots(3);
insert into public.plot_private (plot_id, tenant_id, seller_agreement_signed) values (pg_temp.g('p1'), :T, true);

select pg_temp.login(:MANAGER);
insert into v select 'deal', public.create_deal(:T, pg_temp.g('lead'), pg_temp.g('plot'), 185000050);
select throws_ok(format('select public.create_deal(%L, %L, %L, 100)', :T, pg_temp.g('lead'), pg_temp.g('plot')), '23514', 'plot_not_available', 'a sold plot cannot be sold again');
select throws_ok(format('select public.record_receipt(%L, %L, ''buyer'', 1, current_date)', :T, pg_temp.g('deal')), '42501', null, 'a manager cannot record money');
select is((select count(*)::int from public.deal_terms), 0, 'or see the rates');
reset role;
select results_eq(format('select buyer_due_paise, seller_due_paise, agent_share_kind from public.deal_terms where deal_id = %L', pg_temp.g('deal')), $$values (1850001::bigint, 0::bigint, 'own')$$, 'no seller agreement, no seller dealer fee');
select results_eq(format('select total_paise, payable_paise, status from public.commissions where deal_id = %L', pg_temp.g('deal')), $$values (925000::bigint, 0::bigint, 'waiting')$$, 'commission is half the buyer dealer fee, rounded down, and waits for money');

select pg_temp.login(:OWNER);
select public.record_receipt(:T, pg_temp.g('deal'), 'buyer', 1000000, current_date - 1);
select results_eq(format('select payable_paise, status from public.commissions where deal_id = %L', pg_temp.g('deal')), $$values (499999::bigint, 'payable')$$, 'a part payment makes the same part payable');
select throws_ok(format('select public.pay_commission(%L, (select id from public.commissions where deal_id = %L), 5)', :T, pg_temp.g('deal')), '23514', 'amount_changed', 'a stale amount is refused');
select public.pay_commission(:T, (select id from public.commissions where deal_id = pg_temp.g('deal')), 499999);
select is((select status from public.commissions where deal_id = pg_temp.g('deal')), 'part_paid', 'part paid');
select throws_ok(format('select public.record_receipt(%L, %L, ''buyer'', -2, current_date - 1)', :T, pg_temp.g('deal')), '23514', 'commission_already_paid', 'a correction cannot go below what the agent was paid for');
select throws_ok(format('select public.record_receipt(%L, %L, ''buyer'', 850002, current_date - 1)', :T, pg_temp.g('deal')), '23514', 'more_than_due', 'nor above what is due');
update public.tenant_rates set agent_share_own_bps = 1000 where tenant_id = :T;
select public.record_receipt(:T, pg_temp.g('deal'), 'buyer', 850001, current_date - 1);
select public.pay_commission(:T, (select id from public.commissions where deal_id = pg_temp.g('deal')), 425001);
select results_eq(format('select total_paise, paid_paise, status from public.commissions where deal_id = %L', pg_temp.g('deal')), $$values (925000::bigint, 925000::bigint, 'paid')$$, 'paid to the last paisa, at the rate of the day the deal was made');
select throws_ok(format('select public.pay_commission(%L, (select id from public.commissions where deal_id = %L), 0)', :T, pg_temp.g('deal')), '23514', 'nothing_payable', 'and not twice');
select throws_ok(format('select public.cancel_deal(%L, %L, ''mistake'')', :T, pg_temp.g('deal')), '23514', 'deal_has_money', 'a deal with money in it cannot be cancelled');

-- company lead with no share set
insert into v select 'deal2', public.create_deal(:T, pg_temp.g('company'), pg_temp.g('p1'), 100000000);
select results_eq(format('select t.seller_due_paise, t.agent_share_kind, c.status from public.deal_terms t join public.commissions c using (deal_id) where deal_id = %L', pg_temp.g('deal2')), $$values (2000000::bigint, 'company', 'rate_needed')$$, 'signed agreement earns seller dealer fee; a missing share is asked for, not guessed');
select public.set_deal_share(:T, pg_temp.g('deal2'), 3000);
select is((select total_paise from public.commissions where deal_id = pg_temp.g('deal2')), 300000::bigint, 'then it is worked out');
select throws_ok(format('select public.set_deal_share(%L, %L, 1)', :T, pg_temp.g('deal2')), '23514', 'share_already_set', 'and fixed');
select lives_ok(format('select public.cancel_deal(%L, %L, ''buyer left'')', :T, pg_temp.g('deal2')), 'a deal without money can be cancelled');
select is((select status::text from public.plots where id = pg_temp.g('p1')), 'paused', 'and frees the plot');

-- the owner handled this one
insert into v select 'mine', (public.register_lead(:T, '+919800000005', 'Direct', 'walk_in', :AREA) ->> 'lead')::uuid;
select public.assign_lead(:T, pg_temp.g('mine'), :M_OWNER);
insert into v select 'deal3', public.create_deal(:T, pg_temp.g('mine'), pg_temp.g('p2'), 100000000);
select is((select count(*)::int from public.commissions where deal_id = pg_temp.g('deal3')), 0, 'an owner-handled lead pays no agent');
reset role;
select pg_temp.login(:AGENT);
select is((select count(*)::int from public.commissions), 2, 'an agent sees only their own commission');
reset role;
select pg_temp.login(:PARTNER);
select is((select count(*)::int from public.commissions where tenant_id = :T), 0, 'and not another agent''s');
reset role;
select throws_ok('update public.deal_receipts set amount_paise = 1', '42501', null, 'receipts cannot be edited');

-- summaries and clean-up
select pg_temp.login(:MANAGER);
select is((select max(owed_paise) from public.team_summary(:T)), null, 'a manager sees agents'' work but not money');
select throws_ok(format('select public.money_summary(%L)', :T), '42501', null, 'nor the money summary');
reset role;
select pg_temp.login(:AGENT);
select throws_ok(format('select public.team_summary(%L)', :T), '42501', null, 'an agent cannot compare agents');
select is((select count(*)::int from public.commissions c join public.plots p on p.id = c.plot_id), 2, 'an agent can tell which plot a commission is for');
reset role;
update public.visit_locations set recorded_at = now() - interval '181 days' where kind <> 'live';
insert into public.disputes (id, tenant_id, lead_id, reason) values ('73000000-0000-4000-8000-000000000001', :T, pg_temp.g('lead'), 'open');
select is(private.delete_old_locations(), 0, 'old points stay while a dispute is open');
update public.disputes set resolved_at = now();
select is(private.delete_old_locations(), 3, 'and go once it is settled');
select is((select count(*)::int from public.visit_locations), 1, 'recent points stay');

select * from finish();
rollback;
