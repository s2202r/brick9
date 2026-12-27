-- The platform may sell without being registered for GST. Then it must not charge GST, and its bill is a plain bill.
create or replace function public.save_billing_settings(p_price bigint, p_days integer, p_free integer, p_gst_bps integer, p_prefix text, p_seller jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare v_registered boolean := coalesce(btrim(p_seller ->> 'gstin'), '') <> '';
begin
  perform private.require_platform_admin();
  if coalesce(p_price not between 100 and 100000000 or p_days not between 1 and 365 or p_free not between 0 and 100 or p_gst_bps not between 0 and 10000 or p_prefix !~ '^[A-Z0-9]{1,4}$'
     or length(btrim(p_seller ->> 'name')) not between 1 and 160 or length(btrim(p_seller ->> 'address')) not between 5 and 400, true) then
    raise exception 'bad_value' using errcode = '22023';
  end if;
  if v_registered then
    if coalesce(p_seller ->> 'sac' !~ '^\d{4,8}$' or p_seller ->> 'gstin' !~ '^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' or left(p_seller ->> 'gstin', 2) <> p_seller ->> 'stateCode', true)
       or not exists (select 1 from public.gst_states g where g.code = p_seller ->> 'stateCode') then
      raise exception 'bad_value' using errcode = '22023';
    end if;
  elsif p_gst_bps <> 0 then
    raise exception 'gst_needs_number' using errcode = '22023';
  end if;
  insert into public.platform_settings (key, value) values ('listing_price_paise', to_jsonb(p_price)), ('listing_days', to_jsonb(p_days)), ('free_credits', to_jsonb(p_free)), ('gst_bps', to_jsonb(p_gst_bps)),
      ('invoice_prefix', to_jsonb(p_prefix)),
      ('seller', (select jsonb_object_agg(k, btrim(p_seller ->> k)) from unnest(case when v_registered then array['name', 'address', 'gstin', 'stateCode', 'sac', 'email', 'phone'] else array['name', 'address', 'email', 'phone'] end) k where p_seller ->> k is not null)
        || case when v_registered then jsonb_build_object('state', (select g.name_en from public.gst_states g where g.code = p_seller ->> 'stateCode')) else '{}' end)
    on conflict (key) do update set value = excluded.value;
  perform private.audit(null, 'save', 'platform_settings', null, jsonb_build_object('pricePaise', p_price, 'days', p_days, 'free', p_free, 'gstBps', p_gst_bps, 'registered', v_registered));
end $$;

-- The seller as it was when the owner pressed "pay". The tax was worked out for that seller, so the bill must name the same one, even if the settings change before the money comes.
alter table public.payments add column seller jsonb;
create or replace function public.start_payment(p_tenant uuid, p_credits integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_price bigint := (private.setting('listing_price_paise'))::bigint; v_bps integer := (private.setting('gst_bps'))::integer; v_seller jsonb := private.setting('seller');
  b public.billing_details; v_net bigint; v_half bigint := 0; v_whole bigint := 0; v_id uuid;
begin
  perform private.require_role(p_tenant, 'owner');
  if (select t.status from public.tenants t where t.id = p_tenant) = 'suspended' then raise exception 'tenant_suspended' using errcode = '23514'; end if;
  if v_price is null or v_bps is null or v_seller is null or private.setting('invoice_prefix') is null then raise exception 'buying_closed' using errcode = '23514'; end if;
  if p_credits is null or p_credits not between 1 and 500 then raise exception 'bad_value' using errcode = '22023'; end if;
  select * into b from public.billing_details x where x.tenant_id = p_tenant;
  if b.tenant_id is null then raise exception 'billing_details_needed' using errcode = '23514'; end if;
  v_net := v_price * p_credits;
  -- Same state: half to the centre, half to the state. Another state: one integrated tax.
  if b.state_code = v_seller ->> 'stateCode' then v_half := round(v_net * v_bps / 20000.0); else v_whole := round(v_net * v_bps / 10000.0); end if;
  insert into public.payments (tenant_id, credits, unit_price_paise, taxable_paise, gst_bps, cgst_paise, sgst_paise, igst_paise, total_paise, seller, buyer, created_by_membership_id)
    values (p_tenant, p_credits, v_price, v_net, v_bps, v_half, v_half, v_whole, v_net + 2 * v_half + v_whole, v_seller,
      jsonb_build_object('name', b.name, 'address', b.address, 'stateCode', b.state_code, 'state', (select g.name_en from public.gst_states g where g.code = b.state_code), 'gstin', b.gstin),
      private.my_membership(p_tenant)) returning id into v_id;
  return (select jsonb_build_object('id', p.id, 'totalPaise', p.total_paise) from public.payments p where p.id = v_id);
end $$;
create or replace function private.complete_payment(p public.payments, p_provider_payment text) returns void language plpgsql security definer set search_path = '' as $$
declare v_day date; v_year text; v_no integer; v_seller jsonb;
begin
  update public.payments set status = 'paid', paid_at = now(), provider_payment_id = p_provider_payment, last_problem = null where id = p.id;
  insert into public.credit_ledger (tenant_id, kind, delta, payment_id) values (p.tenant_id, 'purchase', p.credits, p.id);
  -- The row lock on the year hands out numbers one at a time, and a failure gives the number back, so there are no gaps.
  v_day := (now() at time zone private.tenant_zone(p.tenant_id))::date;
  v_year := to_char(v_day - interval '3 months', 'YY') || '-' || to_char(v_day + interval '9 months', 'YY');
  insert into public.invoice_counters (year, last_no) values (v_year, 1) on conflict (year) do update set last_no = public.invoice_counters.last_no + 1 returning last_no into v_no;
  v_seller := coalesce(p.seller, private.setting('seller'));
  insert into public.invoices (tenant_id, payment_id, number, issued_on, seller, buyer, sac, credits, unit_price_paise, taxable_paise, gst_bps, cgst_paise, sgst_paise, igst_paise, total_paise)
    values (p.tenant_id, p.id, (private.setting('invoice_prefix') #>> '{}') || '/' || v_year || '/' || lpad(v_no::text, 5, '0'), v_day, v_seller, p.buyer, coalesce(v_seller ->> 'sac', ''), p.credits, p.unit_price_paise, p.taxable_paise, p.gst_bps, p.cgst_paise, p.sgst_paise, p.igst_paise, p.total_paise);
  perform private.alert(p.tenant_id, 'credits_added', p.id::text, p.created_by_membership_id);
end $$;
