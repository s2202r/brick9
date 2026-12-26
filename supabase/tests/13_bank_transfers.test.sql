-- Credits bought by bank transfer: the owner sends proof, only the platform admin's approval adds anything, and it adds once.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
create function pg_temp.bal(t uuid) returns integer language sql security definer as $$ select private.credit_balance(t) $$;
grant execute on function pg_temp.login(uuid), pg_temp.bal(uuid) to authenticated;
\set A '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
\set ADMIN '''40000000-0000-4000-8000-000000000001'''
\set OWNER_A '''40000000-0000-4000-8000-000000000011'''
\set MANAGER_A '''40000000-0000-4000-8000-000000000012'''
\set OWNER_B '''40000000-0000-4000-8000-000000000021'''
create temp table bal as select pg_temp.bal(:B) as b;
grant select on bal to authenticated;
-- Two proofs of B's and one of A's, put there as the app does it.
insert into storage.objects (bucket_id, name) select 'payment-proofs', t || '/a0000000-0000-4000-8000-00000000000' || n || '.pdf' from unnest(array[:A, :B]) t, generate_series(1, 6) n;
create function pg_temp.proof(t uuid, n int) returns text language sql as $$ select t || '/a0000000-0000-4000-8000-00000000000' || n || '.pdf' $$;
grant execute on function pg_temp.proof(uuid, int) to authenticated;

select pg_temp.login(:OWNER_B);
select throws_ok(format('select public.save_bank_details(''Me'', ''123456789'', ''ABCD0123456'', ''My bank'', '''', '''')'), '42501', 'not_allowed', 'an owner cannot change where the money goes');
select throws_ok(format('select public.submit_transfer(%L, 5, 50000, ''UTR0000001'', %L)', :B, pg_temp.proof(:B, 1)), '23514', 'buying_closed', 'nothing can be sent before there is an account');
reset role; select pg_temp.login(:ADMIN);
select throws_ok($$ select public.save_bank_details('Sample', '123456789', 'WRONG', 'Bank', '', '') $$, '22023', 'bad_value', 'a wrong IFSC is refused');
select lives_ok($$ select public.save_bank_details('Sample Platform', '123456789012', 'ABCD0123456', 'Sample Bank', 'sample@bank', 'Note') $$, 'the admin saves the account');
reset role;
select ok(not exists (select 1 from public.audit_log where detail::text like '%123456789012%'), 'the whole number is not in the audit log');

select pg_temp.login(:OWNER_B);
select is(public.bank_details(:B) ->> 'account', '123456789012', 'an owner sees it');
select throws_ok(format('select public.bank_details(%L)', :A), '42501', 'not_allowed', 'but only as their own business');
reset role; select pg_temp.login(:MANAGER_A);
select throws_ok(format('select public.bank_details(%L)', :A), '42501', 'not_allowed', 'a manager does not');
select is((select count(*) from storage.objects where bucket_id = 'payment-proofs'), 0::bigint, 'nor any proof');

-- ------------------------------------------------ no price is set
reset role; select pg_temp.login(:OWNER_B);
select is((select count(*) from storage.objects where bucket_id = 'payment-proofs'), 6::bigint, 'an owner sees the proofs of their own business only');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (''payment-proofs'', %L)', :A || '/b0000000-0000-4000-8000-000000000001.pdf'), '42501', null, 'and cannot put one with another business');
select throws_ok(format('select public.submit_transfer(%L, 5, 50000, ''UTR0000001'', %L)', :B, pg_temp.proof(:A, 1)), '22023', 'bad_value', 'another business''s proof does not count');
select throws_ok(format('select public.submit_transfer(%L, 5, 50000, ''UTR0000001'', %L)', :A, pg_temp.proof(:A, 1)), '42501', 'not_allowed', 'nor can they send for another business');
select throws_ok(format('select public.submit_transfer(%L, 5, 50000, ''UTR0000001'', %L)', :B, :B || '/a0000000-0000-4000-8000-000000000009.pdf'), '22023', 'bad_value', 'the proof has to be there');
select lives_ok(format('select public.submit_transfer(%L, 5, 50000, ''UTR0000001'', %L)', :B, pg_temp.proof(:B, 1)), 'a transfer is sent for checking');
select is(pg_temp.bal(:B), (select b from bal), 'and adds nothing');
select throws_ok(format('select public.submit_transfer(%L, 5, 50000, ''UTR0000001'', %L)', :B, pg_temp.proof(:B, 2)), '23505', 'reference_used', 'the same transfer cannot be sent twice');
select throws_ok($$ select public.answer_transfer((select id from public.bank_transfers), true, '') $$, '42501', 'not_allowed', 'the owner cannot approve it');
select throws_ok($$ update public.bank_transfers set status = 'approved' $$, '42501', null, 'nor write the table');
reset role; select pg_temp.login(:OWNER_A);
select is((select count(*) from public.bank_transfers), 0::bigint, 'another business does not see it');
reset role; select pg_temp.login(:ADMIN);
select throws_ok($$ select public.answer_transfer((select id from public.bank_transfers), false, ' ') $$, '22023', 'reason_needed', 'refusing needs a reason');
select lives_ok($$ select public.answer_transfer((select id from public.bank_transfers), true, '') $$, 'the admin approves');
select is(pg_temp.bal(:B), (select b + 5 from bal), 'the credits are there');
select throws_ok($$ select public.answer_transfer((select id from public.bank_transfers), true, '') $$, '23514', 'transfer_answered', 'and cannot be added again');
select is((select count(*) from public.invoices where tenant_id = :B), 0::bigint, 'there is no bill without a price');
reset role;
select is((select count(*) from public.alerts where tenant_id = :B and kind = 'transfer_added'), 1::bigint, 'the owner is told');

-- ------------------------------------------------ with a price
select pg_temp.login(:ADMIN);
select lives_ok($$ select public.save_billing_settings(10000, 30, 3, 1800, 'SMP', '{"name": "Sample", "address": "Sample road", "gstin": "27AAPFU0939F1ZV", "stateCode": "27", "sac": "998439"}') $$, 'a price is set');
reset role; select pg_temp.login(:OWNER_B);
select throws_ok(format('select public.submit_transfer(%L, 2, 1, ''UTR0000002'', %L)', :B, pg_temp.proof(:B, 2)), '23514', 'billing_details_needed', 'now a bill needs a name and address');
select public.save_billing_details(:B, 'Buyer', 'Sample road', '05', '');
select lives_ok(format('select public.submit_transfer(%L, 2, 1, ''UTR0000002'', %L)', :B, pg_temp.proof(:B, 2)), 'sent, with a made-up amount');
select is((select amount_paise from public.bank_transfers where reference = 'UTR0000002'), 23600::bigint, 'which is not used: the amount is ours');
reset role; select pg_temp.login(:ADMIN);
select lives_ok($$ select public.answer_transfer((select id from public.bank_transfers where reference = 'UTR0000002'), true, '') $$, 'approved');
select is(pg_temp.bal(:B), (select b + 7 from bal), 'the credits are there');
select is((select total_paise from public.invoices where tenant_id = :B), 23600::bigint, 'with a bill');
reset role; select pg_temp.login(:OWNER_B);
select public.submit_transfer(:B, 1, 1, 'UTR0000003', pg_temp.proof(:B, 3));
reset role; select pg_temp.login(:ADMIN);
select lives_ok($$ select public.answer_transfer((select id from public.bank_transfers where reference = 'UTR0000003'), false, 'Not in our account') $$, 'refused');
select is(pg_temp.bal(:B), (select b + 7 from bal), 'which adds nothing');
reset role; select pg_temp.login(:OWNER_B);
select is((select answer from public.bank_transfers where reference = 'UTR0000003'), 'Not in our account', 'the owner reads why');
select lives_ok(format('select public.submit_transfer(%L, 1, 1, ''UTR0000003'', %L)', :B, pg_temp.proof(:B, 4)), 'and may send a refused one again');
select public.submit_transfer(:B, 1, 1, 'UTR0000004', pg_temp.proof(:B, 5));
reset role;
insert into public.bank_transfers (tenant_id, credits, amount_paise, reference, proof_path, created_by_membership_id) select :B, 1, 100, 'UTR0000005', 'x', id from public.memberships where tenant_id = :B and role = 'owner' limit 1;
select pg_temp.login(:OWNER_B);
select throws_ok(format('select public.submit_transfer(%L, 1, 1, ''UTR0000006'', %L)', :B, pg_temp.proof(:B, 6)), '23514', 'transfers_waiting', 'three may wait at a time');
reset role; select pg_temp.login(:ADMIN);
select lives_ok($$ select public.save_bank_details('', '', '', '', '', '') $$, 'an empty account switches it off');
select is((select count(*) from public.platform_settings where key = 'bank'), 0::bigint, 'and is gone');

-- ------------------------------------------------ the test notification
reset role;
insert into public.push_subscriptions (tenant_id, membership_id, endpoint, p256dh, auth) select tenant_id, id, 'https://push.example/' || id, 'x', 'x' from public.memberships where tenant_id in (:A, :B);
select pg_temp.login(:OWNER_B);
select lives_ok(format('select public.test_push(%L)', :B), 'a person tests their phone');
reset role;
select is((select count(*) from public.message_outbox where kind = 'test'), 1::bigint, 'only their own phone rings');
select * from finish();
rollback;
