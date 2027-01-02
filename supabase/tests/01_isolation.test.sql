-- Tenant A can never read or write tenant B, for every table and role.
-- Tables come from the catalogue, so a new table without fixtures or RLS fails this file.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create temp table ids (name text primary key, id uuid not null);
insert into ids values
  ('A', '50000000-0000-4000-8000-00000000000a'), ('B', '50000000-0000-4000-8000-00000000000b');

-- One row in every tenant table, for both tenants.
create function pg_temp.fill(t uuid, owner_user uuid, member uuid, city uuid, area uuid, state uuid) returns void language plpgsql as $$
declare p uuid; l uuid; s uuid; v uuid; m uuid; d uuid; c uuid;
begin
  select id into p from public.plots where tenant_id = t and status = 'draft' limit 1;
  insert into public.invites (tenant_id, phone, display_name, role, token_hash, created_by) values (t, '+919000000099', 'x', 'agent', md5(t::text), owner_user);
  insert into public.membership_locations (tenant_id, membership_id, location_id) values (t, member, city);
  insert into public.tenant_rera_registrations (tenant_id, state_id, number) values (t, state, 'x') on conflict do nothing;
  insert into public.plot_locations (plot_id, tenant_id, lat, lng) values (p, t, 1, 1);
  insert into public.plot_private (plot_id, tenant_id, seller_name) values (p, t, 'x');
  insert into public.plot_checks (tenant_id, plot_id, kind, checked_by, checked_on) values (t, p, 'title', owner_user, current_date);
  insert into public.plot_media (tenant_id, plot_id, kind, path) values (t, p, 'photo', 'x');
  insert into public.plot_videos (tenant_id, plot_id, kind, code) values (t, p, 'reel', 'Sample_reel');
  insert into public.leads (tenant_id, name, source) values (t, 'x', 'website') returning id into l;
  insert into public.lead_contacts (lead_id, tenant_id, phone) values (l, t, '+919000000098');
  insert into public.lead_events (tenant_id, lead_id, kind) values (t, l, 'created');
  insert into public.visit_slots (tenant_id, starts_at, ends_at, capacity) values (t, '10:00', '11:00', 2) returning id into s;
  insert into public.visits (tenant_id, lead_id, slot_id, visit_date) values (t, l, s, current_date) returning id into v;
  insert into public.visit_plots (tenant_id, visit_id, plot_id, position) values (t, v, p, 1);
  insert into public.visit_confirmations (tenant_id, visit_id, token_hash, shown_text, expires_at) values (t, v, md5(t::text || 'c'), 'x', now());
  insert into public.visit_locations (tenant_id, visit_id, membership_id, kind, lat, lng, accuracy_m) values (t, v, member, 'check_in', 1, 1, 5);
  insert into public.audit_log (tenant_id, action, entity) values (t, 'x', 'x');
  insert into public.alerts (tenant_id, kind, dedupe_key) values (t, 'x', 'x');
  insert into public.consents (tenant_id, lead_id, kind, wording_version, wording) values (t, l, 'x', '1', 'x');
  insert into public.deals (tenant_id, plot_id, lead_id, price_paise, created_by_membership_id) values (t, p, l, 100, member) returning id into d;
  insert into public.deal_terms (deal_id, tenant_id, buyer_brokerage_bps, seller_brokerage_bps, buyer_due_paise, seller_due_paise, agent_share_kind) values (d, t, 1, 1, 1, 1, 'none');
  insert into public.deal_receipts (tenant_id, deal_id, side, amount_paise, received_on, recorded_by_membership_id) values (t, d, 'buyer', 1, current_date, member);
  insert into public.commissions (tenant_id, deal_id, membership_id) values (t, d, member) returning id into c;
  insert into public.commission_payments (tenant_id, commission_id, amount_paise) values (t, c, 1);
  insert into public.disputes (tenant_id, lead_id, reason) values (t, l, 'xxx');
  insert into public.tenant_whatsapp (tenant_id, phone_number_id, display_phone) values (t, translate(right(t::text, 6), 'ab', '12') , '+919000000097');
  insert into public.push_subscriptions (tenant_id, membership_id, endpoint, p256dh, auth) values (t, member, 'https://push.example/x', 'x', 'x');
  insert into public.message_outbox (tenant_id, channel, kind, dedupe_key, expires_at) values (t, 'whatsapp', 'x', 'x', now());
  insert into public.privacy_requests (tenant_id, kind, phone) values (t, 'copy', '+919000000098');
  insert into public.site_items (tenant_id, kind, title, body) values (t, 'job', 'xxx', 'xxx');
  insert into public.enquiries (tenant_id, kind, name, phone, consent) values (t, 'requirement', 'xxx', '+919000000098', 'xxx');
  insert into public.payments (tenant_id, credits, unit_price_paise, taxable_paise, gst_bps, total_paise, buyer, created_by_membership_id) values (t, 1, 100, 100, 0, 100, '{}', member) returning id into c;
  insert into public.invoices (tenant_id, payment_id, number, issued_on, seller, buyer, sac, credits, unit_price_paise, taxable_paise, gst_bps, cgst_paise, sgst_paise, igst_paise, total_paise) values (t, c, 'X/' || upper(right(t::text, 6)), current_date, '{}', '{}', 'x', 1, 100, 100, 0, 0, 0, 0, 100);
  insert into public.bank_transfers (tenant_id, credits, amount_paise, reference, proof_path, created_by_membership_id) values (t, 1, 100, 'XX' || upper(right(t::text, 6)), t || '/x', member);
  insert into public.billing_details (tenant_id, name, address, state_code) values (t, 'x', 'xxxxx', '01');
  insert into public.support_grants (tenant_id, reason, granted_by_membership_id, expires_at) values (t, 'xxx', member, now());
  insert into public.abuse_reports (tenant_id, kind, message) values (t, 'other', 'xxx');
  insert into public.tenant_trades (tenant_id, trade_id) select t, id from public.trades where slug = 'painter' returning trade_id into c;
  insert into public.offerings (tenant_id, trade_id, name) values (t, c, 'xxx');
  insert into public.works (tenant_id, trade_id, title, photos, permitted_at) values (t, c, 'xxx', array[t || '/' || gen_random_uuid() || '.webp'], now());
  insert into public.credit_ledger (tenant_id, kind, delta, trade_id) values (t, 'trade', 0, c) returning id into d;
  insert into public.trade_periods (tenant_id, trade_id, ledger_id, starts_at, ends_at) values (t, c, d, now(), now() + interval '1 day');
  insert into public.care_services (tenant_id, kind, name) values (t, 'work', 'xxx');
  insert into public.care_clients (tenant_id, name, phone) values (t, 'x', '+919000000098') returning id into c;
  insert into public.care_links (tenant_id, client_id, token_hash) values (t, c, encode(sha256(t::text::bytea), 'hex'));
  insert into public.care_properties (tenant_id, client_id, label) values (t, c, 'x') returning id into v;
  insert into public.care_papers (tenant_id, property_id, kind, path, created_by_membership_id) values (t, v, 'ownership', t || '/x', member);
  insert into public.care_caretakers (tenant_id, name, phone) values (t, 'x', '+919000000097');
  insert into public.care_plans (tenant_id, property_id, name, months) values (t, v, 'xxx', 1);
  insert into public.care_jobs (tenant_id, property_id, kind, name, status, agent_membership_id) values (t, v, 'work', 'xxx', 'started', member) returning id into d;
  insert into public.care_bills (job_id, tenant_id, price_paise) values (d, t, 100);
  insert into public.care_costs (tenant_id, job_id, name, amount_paise) values (t, d, 'xxx', 100);
  insert into public.care_receipts (tenant_id, job_id, amount_paise, method, received_on, created_by_membership_id) values (t, d, 100, 'cash', current_date, member);
  insert into public.care_answers (tenant_id, job_id, item, answer) values (t, d, 'road', 'ok');
  insert into public.care_photos (tenant_id, job_id, property_id, spot, path) values (t, d, v, 'before', t || '/x');
  insert into public.quotes (tenant_id, number, customer_name, phone, title, items, subtotal_paise, gst_paise, total_paise, valid_until, created_by_membership_id) values (t, 1, 'x', '+919000000098', 'x', '[{}]', 1, 0, 1, current_date, member) returning id into d;
  insert into public.customer_links (tenant_id, quote_id, token_hash) values (t, d, encode(sha256((t || 'q')::bytea), 'hex'));
  insert into public.reviews (tenant_id, quote_id, phone, stars, shown_name, consent) values (t, d, '+919000000098', 5, 'xx', 'x');
end $$;
select pg_temp.fill('50000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000011', '60000000-0000-4000-8000-000000000013',
  '10000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000002');
select pg_temp.fill('50000000-0000-4000-8000-00000000000b', '40000000-0000-4000-8000-000000000021', '60000000-0000-4000-8000-000000000021',
  '10000000-0000-4000-8000-000000000104', '10000000-0000-4000-8000-000000000111', '10000000-0000-4000-8000-000000000102');

create temp table tenant_tables as
  select c.table_name::text as name, 'tenant_id' as key from information_schema.columns c join pg_tables t on t.schemaname = 'public' and t.tablename = c.table_name
  where c.table_schema = 'public' and c.column_name = 'tenant_id'
  union all select 'tenants', 'id';

-- Tables with no tenant must be named here on purpose.
select is(
  (select array_agg(tablename::text order by tablename) from pg_tables where schemaname = 'public' and tablename not in (select name from tenant_tables)),
  array['gst_states', 'integrations', 'invoice_counters', 'land_units', 'location_redirects', 'locations', 'login_email_codes', 'platform_admins', 'platform_domains', 'platform_settings', 'rate_limits', 'state_rules', 'trades', 'webhook_events'],
  'every table without a tenant_id is a known platform table');
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity), 0,
  'row level security is on for every table');

create function pg_temp.b_rows(t text, k text) returns bigint language plpgsql as $$
declare n bigint;
begin execute format('select count(*) from public.%I where %I = %L', t, k, '50000000-0000-4000-8000-00000000000b') into n; return n; end $$;
select cmp_ok(pg_temp.b_rows(name, key), '>', 0::bigint, name || ' has a tenant B row to attack') from tenant_tables;

-- Runs one statement as a user. Returns 'denied', or the number of rows it touched, or the error.
create function pg_temp.attempt(role_name text, uid uuid, stmt text) returns text language plpgsql as $$
declare n bigint;
begin
  begin
    perform set_config('request.jwt.claims', case when uid is null then '' else json_build_object('sub', uid, 'role', role_name)::text end, true);
    execute format('set local role %I', role_name);
    execute stmt;
    get diagnostics n = row_count;
    raise exception 'done' using errcode = 'P0098', detail = n::text;
  exception
    when sqlstate 'P0098' then
      get stacked diagnostics stmt = pg_exception_detail;
      return stmt;
    when insufficient_privilege then return 'denied';
    when others then return sqlstate || ' ' || sqlerrm;
  end;
end $$;

create temp table actors (name text, role_name text, uid uuid);
insert into actors values
  ('anonymous', 'anon', null),
  ('signed in, no membership', 'authenticated', '40000000-0000-4000-8000-0000000000ff'),
  ('platform admin', 'authenticated', '40000000-0000-4000-8000-000000000001'),
  ('A owner', 'authenticated', '40000000-0000-4000-8000-000000000011'),
  ('A manager', 'authenticated', '40000000-0000-4000-8000-000000000012'),
  ('A agent', 'authenticated', '40000000-0000-4000-8000-000000000013');

create temp table attacks as
select a.name as actor, a.role_name, a.uid, t.name as tbl, op,
  case op
    -- plain "select id-column" so tables with column grants are attacked too
    when 'select' then format('select %I from public.%I where %I = %L', t.key, t.name, t.key, '50000000-0000-4000-8000-00000000000b')
    when 'update' then format('update public.%I set %I = %I where %I = %L', t.name, u.col, u.col, t.key, '50000000-0000-4000-8000-00000000000b')
    when 'delete' then format('delete from public.%I where %I = %L', t.name, t.key, '50000000-0000-4000-8000-00000000000b')
    when 'insert' then format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, %L)', t.name, i.cols, i.cols, t.name, i.data)
  end as stmt
from actors a cross join tenant_tables t cross join unnest(array['select', 'insert', 'update', 'delete']) op
-- update a column the role is allowed to update where there is one, so the policy is what stops it
cross join lateral (select coalesce(
    (select c.column_name from information_schema.columns c where c.table_schema = 'public' and c.table_name = t.name
       and has_column_privilege('authenticated', format('public.%I', t.name), c.column_name, 'update') and c.column_name not in ('tenant_id') limit 1), 'created_at') as col) u
cross join lateral (
  select string_agg(quote_ident(c.column_name), ', ') as cols, null::jsonb as data from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = t.name and c.is_generated = 'NEVER'
    and (not has_any_column_privilege('authenticated', format('public.%I', t.name), 'insert')
         or has_column_privilege('authenticated', format('public.%I', t.name), c.column_name, 'insert'))) i;

-- The row to insert is a copy of a real tenant B row, so only the policy can object to it.
do $$
declare r record; d jsonb;
begin
  for r in select distinct tbl from attacks loop
    execute format('select to_jsonb(x) from public.%I x where %I = %L limit 1', r.tbl, case r.tbl when 'tenants' then 'id' else 'tenant_id' end, '50000000-0000-4000-8000-00000000000b') into d;
    update attacks set stmt = replace(stmt, 'NULL)', quote_literal(d) || '::jsonb)') where tbl = r.tbl and op = 'insert';
  end loop;
end $$;

-- The platform admin may see tenants, billing, domain health, the WhatsApp number, support grants and reports about a tenant. Nothing else.
select is(pg_temp.attempt(role_name, uid, stmt),
    case when actor = 'platform admin' and op = 'select' and tbl in ('tenants', 'tenant_domains', 'tenant_whatsapp', 'payments', 'bank_transfers', 'credit_ledger', 'invoices', 'billing_details', 'support_grants', 'abuse_reports') then pg_temp.b_rows(tbl, case tbl when 'tenants' then 'id' else 'tenant_id' end)::text
         when op = 'insert' then 'denied' else '0' end,
    actor || ' cannot ' || op || ' B''s ' || tbl)
from attacks
where pg_temp.attempt(role_name, uid, stmt) <> 'denied' or op = 'insert';

select cmp_ok(count(*)::int, '=', (select count(*)::int * 6 * 4 from tenant_tables), 'every actor, table and operation was attempted') from attacks;

-- The same attack must succeed for B's own owner, or the checks above prove nothing.
select cmp_ok(pg_temp.attempt('authenticated', '40000000-0000-4000-8000-000000000021', format('select %I from public.%I where %I = %L', key, name, key, '50000000-0000-4000-8000-00000000000b')), case name when 'abuse_reports' then '=' else '<>' end, '0', case name when 'abuse_reports' then 'B owner is never told of ' else 'B owner can read their own ' end || name)
from tenant_tables;
select isnt(pg_temp.attempt('authenticated', '40000000-0000-4000-8000-000000000021', format('select %I from public.%I where %I = %L', key, name, key, '50000000-0000-4000-8000-00000000000b')), 'denied', 'B owner is allowed on their own ' || name)
from tenant_tables where name not in ('care_links', 'customer_links');
-- The hash of a land owner's link is for the server only.
select ok(not has_any_column_privilege('authenticated', 'public.' || x, 'select'), 'nobody reads ' || x) from unnest(array['care_links', 'customer_links']) x;

select * from finish();
rollback;
