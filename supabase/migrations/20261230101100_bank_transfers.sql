-- Buying credits by bank transfer. The owner sends the money, uploads the proof, and the platform admin looks in the bank account before any credit is added.
create table public.bank_transfers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  credits integer not null check (credits between 1 and 500),
  -- With a payment, the amount is ours and a bill follows. Without one (no price is set yet), it is what the owner says they sent.
  amount_paise bigint not null check (amount_paise between 100 and 10000000000),
  payment_id uuid unique,
  reference text not null check (reference ~ '^[A-Z0-9]{6,40}$'),
  proof_path text not null unique,
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'refused')),
  answer text not null default '' check (length(answer) <= 300),
  answered_at timestamptz,
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id),
  foreign key (tenant_id, payment_id) references public.payments (tenant_id, id) on delete restrict,
  foreign key (tenant_id, created_by_membership_id) references public.memberships (tenant_id, id) on delete restrict
);
create index bank_transfers_tenant on public.bank_transfers (tenant_id, created_at desc);
-- One transfer in the bank can be used once.
create unique index bank_transfers_reference on public.bank_transfers (reference) where status <> 'refused';
alter table public.bank_transfers enable row level security;
revoke all on public.bank_transfers from anon, authenticated;
grant select on public.bank_transfers to authenticated;
grant all on public.bank_transfers to service_role;
create trigger touch before update on public.bank_transfers for each row execute function private.touch_updated_at();
create trigger keep_tenant before update on public.bank_transfers for each row execute function private.keep_tenant();
create policy read on public.bank_transfers for select to authenticated using (private.has_role(tenant_id, 'owner') or (select private.is_platform_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('payment-proofs', 'payment-proofs', false, 4194304, '{application/pdf,image/webp}') on conflict (id) do nothing;
create function private.proof_tenant(p_name text) returns uuid language sql immutable set search_path = '' as $$
  select case when p_name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.(pdf|webp)$' then split_part(p_name, '/', 1)::uuid end;
$$;
grant execute on function private.proof_tenant(text) to authenticated;
create policy proofs_read on storage.objects for select to authenticated using (bucket_id = 'payment-proofs' and (private.has_role(private.proof_tenant(name), 'owner') or (select private.is_platform_admin())));
create policy proofs_insert on storage.objects for insert to authenticated with check (bucket_id = 'payment-proofs' and private.has_role(private.proof_tenant(name), 'owner'));

alter table public.credit_ledger add column transfer_id uuid;
alter table public.credit_ledger add foreign key (tenant_id, transfer_id) references public.bank_transfers (tenant_id, id) on delete restrict;
create unique index credit_ledger_transfer_once on public.credit_ledger (transfer_id);
alter table public.credit_ledger drop constraint credit_ledger_kind_check, drop constraint credit_ledger_check;
alter table public.credit_ledger add constraint credit_ledger_kind_check check (kind in ('starter', 'purchase', 'transfer', 'listing', 'exempt', 'opening', 'adjust')),
  add constraint credit_ledger_check check (case kind when 'starter' then delta > 0 when 'purchase' then delta > 0 and payment_id is not null when 'transfer' then delta > 0 and transfer_id is not null
    when 'listing' then delta = -1 and plot_id is not null when 'adjust' then delta <> 0 and note <> '' else delta = 0 and plot_id is not null end);

-- ---------------------------------------------------------------- where the money goes
/* All empty switches bank transfer off. */
create function public.save_bank_details(p_name text, p_account text, p_ifsc text, p_bank text, p_upi text, p_note text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  if btrim(p_account) = '' then
    delete from public.platform_settings where key = 'bank';
  else
    if coalesce(length(btrim(p_name)) not between 1 and 160 or p_account !~ '^\d{6,20}$' or p_ifsc !~ '^[A-Z]{4}0[A-Z0-9]{6}$' or length(btrim(p_bank)) not between 1 and 120
      or p_upi !~ '^([A-Za-z0-9._-]{2,100}@[A-Za-z0-9.-]{2,60})?$' or length(p_note) > 300, true) then raise exception 'bad_value' using errcode = '22023'; end if;
    insert into public.platform_settings (key, value) values ('bank', jsonb_build_object('name', btrim(p_name), 'account', p_account, 'ifsc', p_ifsc, 'bank', btrim(p_bank), 'upi', p_upi, 'note', btrim(p_note)))
      on conflict (key) do update set value = excluded.value;
  end if;
  -- Which account money goes to is worth knowing afterwards. Only its last digits.
  perform private.audit(null, 'save', 'bank_details', null, jsonb_build_object('account', right(btrim(p_account), 4)));
end $$;
create function public.bank_details(p_tenant uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner');
  return private.setting('bank');
end $$;

-- ---------------------------------------------------------------- the transfer
create function public.submit_transfer(p_tenant uuid, p_credits integer, p_amount bigint, p_reference text, p_proof text) returns void language plpgsql security definer set search_path = '' as $$
declare v_payment uuid; v_amount bigint := p_amount;
begin
  perform private.require_role(p_tenant, 'owner');
  -- Two taps at the same moment take turns.
  perform 1 from public.tenants t where t.id = p_tenant for update;
  if (select t.status from public.tenants t where t.id = p_tenant) = 'suspended' then raise exception 'tenant_suspended' using errcode = '23514'; end if;
  if private.setting('bank') is null then raise exception 'buying_closed' using errcode = '23514'; end if;
  if private.proof_tenant(p_proof) is distinct from p_tenant or not exists (select 1 from storage.objects o where o.bucket_id = 'payment-proofs' and o.name = p_proof) then raise exception 'bad_value' using errcode = '22023'; end if;
  if (select count(*) from public.bank_transfers b where b.tenant_id = p_tenant and b.status = 'waiting') >= 3 then raise exception 'transfers_waiting' using errcode = '23514'; end if;
  if (public.platform_terms() ->> 'open')::boolean then
    -- The price, the tax and the total are ours, frozen now, exactly as for any other payment.
    select (x ->> 'id')::uuid, (x ->> 'totalPaise')::bigint into v_payment, v_amount from public.start_payment(p_tenant, p_credits) x;
  end if;
  begin
    insert into public.bank_transfers (tenant_id, credits, amount_paise, payment_id, reference, proof_path, created_by_membership_id)
      values (p_tenant, p_credits, v_amount, v_payment, p_reference, p_proof, private.my_membership(p_tenant));
  exception when unique_violation then raise exception 'reference_used' using errcode = '23505'; end;
  perform private.audit(p_tenant, 'submit', 'bank_transfers', null, jsonb_build_object('credits', p_credits));
end $$;

/* Marks a payment as paid: credits, bill and news in one step. The caller holds the lock and has checked that the money is there. */
create function private.complete_payment(p public.payments, p_provider_payment text) returns void language plpgsql security definer set search_path = '' as $$
declare v_day date; v_year text; v_no integer; v_seller jsonb;
begin
  update public.payments set status = 'paid', paid_at = now(), provider_payment_id = p_provider_payment, last_problem = null where id = p.id;
  insert into public.credit_ledger (tenant_id, kind, delta, payment_id) values (p.tenant_id, 'purchase', p.credits, p.id);
  -- The row lock on the year hands out numbers one at a time, and a failure gives the number back, so there are no gaps.
  v_day := (now() at time zone private.tenant_zone(p.tenant_id))::date;
  v_year := to_char(v_day - interval '3 months', 'YY') || '-' || to_char(v_day + interval '9 months', 'YY');
  insert into public.invoice_counters (year, last_no) values (v_year, 1) on conflict (year) do update set last_no = public.invoice_counters.last_no + 1 returning last_no into v_no;
  v_seller := private.setting('seller');
  insert into public.invoices (tenant_id, payment_id, number, issued_on, seller, buyer, sac, credits, unit_price_paise, taxable_paise, gst_bps, cgst_paise, sgst_paise, igst_paise, total_paise)
    values (p.tenant_id, p.id, (private.setting('invoice_prefix') #>> '{}') || '/' || v_year || '/' || lpad(v_no::text, 5, '0'), v_day, v_seller, p.buyer, v_seller ->> 'sac', p.credits, p.unit_price_paise, p.taxable_paise, p.gst_bps, p.cgst_paise, p.sgst_paise, p.igst_paise, p.total_paise);
  perform private.alert(p.tenant_id, 'credits_added', p.id::text, p.created_by_membership_id);
end $$;

create or replace function public.payment_event(p_event text, p_kind text, p_order text, p_provider_payment text, p_amount bigint, p_currency text) returns text language plpgsql security definer set search_path = '' as $$
declare p public.payments; v_out text;
begin
  insert into public.webhook_events (event_id, kind, order_id, provider_payment_id, outcome) values (p_event, p_kind, p_order, p_provider_payment, 'started') on conflict (event_id) do nothing;
  if not found then return 'repeated'; end if;
  select * into p from public.payments x where x.order_id = p_order for update;

  if p_kind like 'refund.%' then
    -- A refund has to be matched with a correcting entry and a credit note by a person.
    v_out := 'refund';
  elsif p_kind = 'payment.failed' then
    v_out := 'failed';
    -- May arrive after the payment that worked.
    update public.payments set last_problem = 'failed' where id = p.id and status = 'created';
  elsif p_kind not in ('payment.captured', 'order.paid') then v_out := 'ignored';
  elsif p.id is null then v_out := 'unknown_order';
  elsif p.status = 'paid' then v_out := case when p.provider_payment_id = p_provider_payment then 'already' else 'second_payment' end;
  elsif p_amount is distinct from p.total_paise or p_currency is distinct from 'INR' or p_provider_payment is null then
    v_out := 'wrong_amount';
    update public.payments set last_problem = v_out where id = p.id;
  else
    v_out := 'done';
    perform private.complete_payment(p, p_provider_payment);
  end if;
  update public.webhook_events set outcome = v_out, handled_at = case when v_out in ('done', 'already', 'failed', 'ignored') then now() end where event_id = p_event;
  return v_out;
end $$;

/* The admin has looked in the bank account. Approving adds the credits; a bill is made when the price and tax were set. */
create function public.answer_transfer(p_transfer uuid, p_approve boolean, p_answer text) returns void language plpgsql security definer set search_path = '' as $$
declare b public.bank_transfers; p public.payments;
begin
  perform private.require_platform_admin();
  select * into b from public.bank_transfers x where x.id = p_transfer for update;
  if b.id is null then raise exception 'not_found' using errcode = '22023'; end if;
  if b.status <> 'waiting' then raise exception 'transfer_answered' using errcode = '23514'; end if;
  if not p_approve and coalesce(length(btrim(p_answer)), 0) < 3 then raise exception 'reason_needed' using errcode = '22023'; end if;
  update public.bank_transfers set status = case when p_approve then 'approved' else 'refused' end, answer = coalesce(btrim(p_answer), ''), answered_at = now() where id = b.id;
  if not p_approve then
    update public.payments set last_problem = 'refused' where id = b.payment_id;
    perform private.alert(b.tenant_id, 'transfer_refused', b.id::text, b.created_by_membership_id);
  elsif b.payment_id is null then
    insert into public.credit_ledger (tenant_id, kind, delta, transfer_id, note, actor_user_id) values (b.tenant_id, 'transfer', b.credits, b.id, b.reference, (select auth.uid()));
    perform private.alert(b.tenant_id, 'transfer_added', b.id::text, b.created_by_membership_id);
  else
    select * into p from public.payments x where x.id = b.payment_id for update;
    if p.status <> 'created' then raise exception 'transfer_answered' using errcode = '23514'; end if;
    perform private.complete_payment(p, 'bank_' || b.reference);
  end if;
  perform private.audit(b.tenant_id, case when p_approve then 'approve' else 'refuse' end, 'bank_transfers', b.id, jsonb_build_object('credits', b.credits, 'paise', b.amount_paise));
end $$;

revoke all on function public.save_bank_details(text, text, text, text, text, text), public.bank_details(uuid), public.submit_transfer(uuid, integer, bigint, text, text), public.answer_transfer(uuid, boolean, text) from public, anon, authenticated;
revoke all on function private.complete_payment(public.payments, text) from public, anon, authenticated;
grant execute on function public.save_bank_details(text, text, text, text, text, text), public.bank_details(uuid), public.submit_transfer(uuid, integer, bigint, text, text), public.answer_transfer(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------- does this phone ring?
/* A person asks for one notification on their own phones. It takes the same road as every other message. */
create function public.test_push(p_tenant uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner', 'manager', 'agent');
  perform private.push_member(p_tenant, private.my_membership(p_tenant), 'test', gen_random_uuid()::text, now(), now() + interval '10 minutes');
end $$;
revoke all on function public.test_push(uuid) from public, anon, authenticated;
grant execute on function public.test_push(uuid) to authenticated;
