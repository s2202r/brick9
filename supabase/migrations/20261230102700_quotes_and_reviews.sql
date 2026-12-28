-- Written quotations a customer answers online, and reviews that only real customers write.

-- ---------------------------------------------------------------- quotations
/* A quotation that was sent never changes. A new price is a new quotation, which takes the old one's place. */
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  number integer not null,
  status text not null default 'draft' check (status in ('draft', 'sent', 'accepted', 'declined', 'withdrawn', 'done')),
  replaces_id uuid,
  enquiry_id uuid references public.enquiries (id) on delete set null,
  customer_name text not null check (length(btrim(customer_name)) between 1 and 80),
  phone text check (phone ~ '^\+[1-9]\d{7,14}$'),
  title text not null check (length(btrim(title)) between 1 and 120),
  place text not null default '' check (length(place) <= 200),
  items jsonb not null check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) between 1 and 60),
  stages jsonb not null default '[]' check (jsonb_typeof(stages) = 'array' and jsonb_array_length(stages) <= 10),
  terms text not null default '' check (length(terms) <= 4000),
  gst_bps integer not null default 0 check (gst_bps between 0 and 4000),
  subtotal_paise bigint not null check (subtotal_paise between 1 and 100000000000),
  gst_paise bigint not null check (gst_paise >= 0),
  total_paise bigint not null check (total_paise = subtotal_paise + gst_paise),
  valid_until date not null,
  sent_at timestamptz, answered_at timestamptz, done_at timestamptz, erased_at timestamptz,
  accepted_text text not null default '',
  -- Evidence, not proof: a yes from the phone of somebody in the team.
  flagged boolean not null default false,
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, id), unique (tenant_id, number),
  check (phone is not null or erased_at is not null),
  foreign key (tenant_id, replaces_id) references public.quotes (tenant_id, id),
  foreign key (tenant_id, created_by_membership_id) references public.memberships (tenant_id, id)
);
create index on public.quotes (tenant_id, status, created_at desc);
create index on public.quotes (enquiry_id) where enquiry_id is not null;
create index on public.quotes (tenant_id, replaces_id) where replaces_id is not null;
create index on public.quotes (tenant_id, created_by_membership_id);

/* Keys to one customer's page: their quotation, or the review of their deal. Only the hash is kept. */
create table public.customer_links (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  quote_id uuid, deal_id uuid,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(quote_id, deal_id) = 1),
  foreign key (tenant_id, quote_id) references public.quotes (tenant_id, id) on delete cascade,
  foreign key (tenant_id, deal_id) references public.deals (tenant_id, id) on delete cascade
);
create index on public.customer_links (tenant_id, quote_id);
create index on public.customer_links (tenant_id, deal_id);

-- ---------------------------------------------------------------- reviews
/* One customer, one review, for something that really happened here. The business can answer it, never change or hide it. */
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants (id) on delete restrict,
  quote_id uuid unique, deal_id uuid unique, care_client_id uuid unique,
  phone text not null check (phone ~ '^\+[1-9]\d{7,14}$'),
  stars integer not null check (stars between 1 and 5),
  body text not null default '' check (length(body) <= 1000),
  shown_name text not null check (length(btrim(shown_name)) between 2 and 60),
  consent text not null check (length(consent) between 1 and 1000),
  reply text not null default '' check (length(reply) <= 1000),
  replied_at timestamptz,
  asked_text text not null default '' check (length(asked_text) <= 500),
  asked_at timestamptz,
  hidden_at timestamptz,
  hidden_reason text not null default '' check (length(hidden_reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(quote_id, deal_id, care_client_id) = 1),
  check (hidden_at is null or btrim(hidden_reason) <> ''),
  unique (tenant_id, phone),
  foreign key (tenant_id, quote_id) references public.quotes (tenant_id, id) on delete restrict,
  foreign key (tenant_id, deal_id) references public.deals (tenant_id, id) on delete restrict,
  foreign key (tenant_id, care_client_id) references public.care_clients (tenant_id, id) on delete restrict
);
create index on public.reviews (tenant_id, created_at desc);

do $$ declare x text; begin
  foreach x in array array['quotes', 'customer_links', 'reviews'] loop
    execute format('alter table public.%I enable row level security', x);
    execute format('revoke all on public.%I from anon, authenticated', x);
    execute format('grant all on public.%I to service_role', x);
    execute format('create trigger refuse_suspended before insert or update or delete on public.%I for each row execute function private.refuse_suspended()', x);
    execute format('create trigger keep_tenant before update on public.%I for each row execute function private.keep_tenant()', x);
    if x <> 'customer_links' then
      execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', x);
      execute format('grant select on public.%I to authenticated', x);
      execute format('create policy "office reads" on public.%I for select to authenticated using (private.has_role(tenant_id, ''owner'', ''manager''))', x);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------- the office writes a quotation
/* Every amount is worked out here. The screen shows the same sum, but it is never taken from there. */
create function public.save_quote(p_tenant uuid, p_quote uuid, p_replaces uuid, p_enquiry uuid, p_name text, p_phone text, p_title text, p_place text, p_items jsonb, p_gst_bps integer, p_stages jsonb, p_terms text, p_valid date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_items jsonb; v_stages jsonb; v_sub bigint; v_gst bigint; v_total bigint; v_id uuid; q public.quotes; v_today date := (private.local_now(p_tenant))::date;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_typeof(p_stages) is distinct from 'array' or p_valid is null or p_valid < v_today or p_valid > v_today + 366 then raise exception 'bad_value' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) x where length(btrim(coalesce(x ->> 'name', ''))) not between 1 and 200 or length(coalesce(x ->> 'detail', '')) > 500 or coalesce(x ->> 'per', '') not in ('job', 'sqft', 'day', 'visit', 'room', 'month', 'item')
      or coalesce((x ->> 'qty')::numeric, 0) not between 0.01 and 10000000 or (x ->> 'qty')::numeric <> round((x ->> 'qty')::numeric, 2) or coalesce((x ->> 'ratePaise')::bigint, 0) not between 1 and 100000000000)
     or exists (select 1 from jsonb_array_elements(p_stages) x where length(btrim(coalesce(x ->> 'name', ''))) not between 1 and 120 or coalesce((x ->> 'bps')::integer, 0) not between 1 and 10000)
     or (jsonb_array_length(p_stages) > 0 and (select sum((x ->> 'bps')::integer) from jsonb_array_elements(p_stages) x) <> 10000) then raise exception 'bad_value' using errcode = '22023'; end if;
  select jsonb_agg(jsonb_build_object('name', btrim(x ->> 'name'), 'detail', btrim(coalesce(x ->> 'detail', '')), 'per', x ->> 'per', 'qty', (x ->> 'qty')::numeric, 'ratePaise', (x ->> 'ratePaise')::bigint, 'amountPaise', round((x ->> 'qty')::numeric * (x ->> 'ratePaise')::bigint)::bigint) order by n),
    sum(round((x ->> 'qty')::numeric * (x ->> 'ratePaise')::bigint)) into v_items, v_sub from jsonb_array_elements(p_items) with ordinality y (x, n);
  if v_sub is null or v_sub < 1 or v_sub > 100000000000 then raise exception 'bad_value' using errcode = '22023'; end if;
  v_gst := round(v_sub * p_gst_bps / 10000.0); v_total := v_sub + v_gst;
  -- Each part is the difference of two rounded running sums, so the parts always add up to the whole.
  select coalesce(jsonb_agg(jsonb_build_object('name', s.name, 'bps', s.bps, 'amountPaise', (round(v_total * s.upto / 10000.0) - round(v_total * (s.upto - s.bps) / 10000.0))::bigint) order by s.n), '[]') into v_stages
    from (select btrim(x ->> 'name') as name, (x ->> 'bps')::integer as bps, n, sum((x ->> 'bps')::integer) over (order by n) as upto from jsonb_array_elements(p_stages) with ordinality y (x, n)) s;
  if p_enquiry is not null and not exists (select 1 from public.enquiries e where e.id = p_enquiry and e.tenant_id = p_tenant) then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_quote is not null then
    update public.quotes set customer_name = btrim(p_name), phone = p_phone, title = btrim(p_title), place = btrim(p_place), items = v_items, stages = v_stages, terms = btrim(p_terms), gst_bps = p_gst_bps, subtotal_paise = v_sub, gst_paise = v_gst, total_paise = v_total, valid_until = p_valid
      where id = p_quote and tenant_id = p_tenant and status = 'draft' returning id into v_id;
    if v_id is null then raise exception 'quote_sent' using errcode = '23514'; end if;
    return v_id;
  end if;
  if p_replaces is not null then
    select * into q from public.quotes x where x.id = p_replaces and x.tenant_id = p_tenant;
    if q.id is null or q.status not in ('sent', 'declined', 'withdrawn') or q.erased_at is not null then raise exception 'quote_wrong_step' using errcode = '23514'; end if;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('quote:' || p_tenant, 0));
  insert into public.quotes (tenant_id, number, replaces_id, enquiry_id, customer_name, phone, title, place, items, stages, terms, gst_bps, subtotal_paise, gst_paise, total_paise, valid_until, created_by_membership_id)
    values (p_tenant, (select coalesce(max(x.number), 0) + 1 from public.quotes x where x.tenant_id = p_tenant), p_replaces, p_enquiry, btrim(p_name), p_phone, btrim(p_title), btrim(p_place), v_items, v_stages, btrim(p_terms), p_gst_bps, v_sub, v_gst, v_total, p_valid, private.my_membership(p_tenant)) returning id into v_id;
  return v_id;
end $$;

/* Sends a draft, or makes another link for one already sent. Gives the phone the message goes to. */
create function public.send_quote(p_tenant uuid, p_quote uuid, p_hash text) returns text language plpgsql security definer set search_path = '' as $$
declare q public.quotes;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into q from public.quotes x where x.id = p_quote and x.tenant_id = p_tenant for update;
  if q.id is null or q.erased_at is not null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if q.status not in ('draft', 'sent', 'accepted', 'done') then raise exception 'quote_wrong_step' using errcode = '23514'; end if;
  if q.status = 'draft' then
    if q.valid_until < (private.local_now(p_tenant))::date then raise exception 'quote_expired' using errcode = '23514'; end if;
    if q.replaces_id is not null then
      update public.quotes set status = 'withdrawn' where id = q.replaces_id and status = 'sent';
      -- The customer said yes to the old one in the meantime: that stands.
      if exists (select 1 from public.quotes x where x.id = q.replaces_id and x.status in ('accepted', 'done')) then raise exception 'quote_wrong_step' using errcode = '23514'; end if;
    end if;
    update public.quotes set status = 'sent', sent_at = now() where id = q.id;
    update public.enquiries set status = 'done', handled_at = now(), handled_by_membership_id = private.my_membership(p_tenant) where id = q.enquiry_id and tenant_id = p_tenant and status = 'open';
  end if;
  insert into public.customer_links (tenant_id, quote_id, token_hash) values (p_tenant, q.id, p_hash);
  perform private.audit(p_tenant, 'send', 'quotes', q.id);
  return q.phone;
end $$;

create function public.move_quote(p_tenant uuid, p_quote uuid, p_to text) returns void language plpgsql security definer set search_path = '' as $$
declare q public.quotes;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select * into q from public.quotes x where x.id = p_quote and x.tenant_id = p_tenant for update;
  if q.id is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if p_to = 'withdrawn' and q.status = 'sent' then update public.quotes set status = 'withdrawn' where id = q.id;
  elsif p_to = 'done' and q.status = 'accepted' then update public.quotes set status = 'done', done_at = now() where id = q.id;
  elsif p_to = 'deleted' and q.status = 'draft' then delete from public.quotes where id = q.id;
  else raise exception 'quote_wrong_step' using errcode = '23514'; end if;
  perform private.audit(p_tenant, p_to, 'quotes', q.id);
end $$;

-- ---------------------------------------------------------------- the customer's side
create function private.customer_link(p_tenant uuid, p_token text) returns public.customer_links language sql stable security definer set search_path = '' as $$
  select l.* from public.customer_links l where l.tenant_id = p_tenant and l.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex') and l.revoked_at is null;
$$;

create function public.quote_page(p_tenant uuid, p_token text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('number', q.number, 'status', q.status, 'expired', q.status = 'sent' and q.valid_until < (private.local_now(p_tenant))::date, 'name', q.customer_name, 'title', q.title, 'place', q.place, 'items', q.items, 'stages', q.stages, 'terms', q.terms,
    'gstBps', q.gst_bps, 'subtotalPaise', q.subtotal_paise, 'gstPaise', q.gst_paise, 'totalPaise', q.total_paise, 'validUntil', q.valid_until, 'sent', q.sent_at, 'answered', q.answered_at, 'zone', private.tenant_zone(p_tenant), 'reviewed', exists (select 1 from public.reviews r where r.tenant_id = p_tenant and r.phone = q.phone))
  from public.quotes q where q.id = (private.customer_link(p_tenant, p_token)).quote_id and q.tenant_id = p_tenant and q.erased_at is null and q.status <> 'draft';
$$;

/* The total the customer saw comes back with the yes, so they never agree to another number. */
create function public.answer_quote(p_tenant uuid, p_token text, p_yes boolean, p_total bigint, p_text text, p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare q public.quotes; v_team boolean;
begin
  select * into q from public.quotes x where x.id = (private.customer_link(p_tenant, p_token)).quote_id and x.tenant_id = p_tenant for update;
  if q.id is null or q.erased_at is not null then raise exception 'not_allowed' using errcode = '42501'; end if;
  if q.status = 'accepted' and p_yes then return; end if;
  if q.status <> 'sent' then raise exception 'quote_wrong_step' using errcode = '23514'; end if;
  if q.valid_until < (private.local_now(p_tenant))::date then raise exception 'quote_expired' using errcode = '23514'; end if;
  if p_yes and (p_total is distinct from q.total_paise or btrim(coalesce(p_text, '')) = '') then raise exception 'bad_value' using errcode = '22023'; end if;
  v_team := exists (select 1 from public.memberships m where m.tenant_id = p_tenant and m.user_id = p_user);
  update public.quotes set status = case when p_yes then 'accepted' else 'declined' end, answered_at = now(), accepted_text = case when p_yes then p_text else '' end, flagged = v_team where id = q.id;
  perform private.alert(p_tenant, case when p_yes then 'quote_yes' else 'quote_no' end, q.id::text);
end $$;

-- ---------------------------------------------------------------- reviews
/* What a key gives the right to review. Three kinds of keys, one page. */
create function private.review_source(p_tenant uuid, p_token text, out quote uuid, out deal uuid, out client uuid, out phone text, out name text) language plpgsql stable security definer set search_path = '' as $$
declare k public.customer_links := private.customer_link(p_tenant, p_token);
begin
  if k.quote_id is not null then
    select q.id, q.phone, q.customer_name into quote, phone, name from public.quotes q where q.id = k.quote_id and q.status in ('accepted', 'done') and q.erased_at is null;
  elsif k.deal_id is not null then
    select d.id, c.phone, l.name into deal, phone, name from public.deals d join public.leads l on l.id = d.lead_id join public.lead_contacts c on c.lead_id = l.id where d.id = k.deal_id and d.status = 'active';
  else
    select c.id, c.phone, c.name into client, phone, name from public.care_clients c where c.id = private.care_client_by(p_tenant, p_token) and c.erased_at is null
      and exists (select 1 from public.care_jobs j join public.care_properties p on p.id = j.property_id where p.client_id = c.id and j.status = 'sent');
  end if;
end $$;

create function public.review_page(p_tenant uuid, p_token text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', s.name, 'review', (select jsonb_build_object('stars', r.stars, 'body', r.body, 'name', r.shown_name, 'reply', r.reply, 'hidden', r.hidden_at is not null, 'reason', r.hidden_reason) from public.reviews r where r.tenant_id = p_tenant and r.phone = s.phone))
  from private.review_source(p_tenant, p_token) s where s.phone is not null;
$$;

create function public.save_review(p_tenant uuid, p_token text, p_stars integer, p_body text, p_name text, p_consent text, p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
declare s record; v_id uuid;
begin
  select * into s from private.review_source(p_tenant, p_token);
  if s.phone is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  -- Nobody reviews their own business: not from a phone that is logged in, not with a number from the team.
  if exists (select 1 from public.memberships m left join auth.users u on u.id = m.user_id where m.tenant_id = p_tenant and (m.user_id = p_user or '+' || ltrim(u.phone, '+') = s.phone)) then raise exception 'review_own' using errcode = '23514'; end if;
  if p_stars is null then
    delete from public.reviews r where r.tenant_id = p_tenant and r.phone = s.phone;
    return;
  end if;
  -- One person has one voice, however many deals they made. An answer to words that changed no longer fits.
  insert into public.reviews (tenant_id, quote_id, deal_id, care_client_id, phone, stars, body, shown_name, consent) values (p_tenant, s.quote, s.deal, s.client, s.phone, p_stars, btrim(p_body), btrim(p_name), p_consent)
    on conflict (tenant_id, phone) do update set stars = excluded.stars, body = excluded.body, shown_name = excluded.shown_name, consent = excluded.consent,
      reply = case when reviews.body = excluded.body and reviews.stars = excluded.stars then reviews.reply else '' end, replied_at = case when reviews.body = excluded.body and reviews.stars = excluded.stars then reviews.replied_at end
    returning id into v_id;
  perform private.alert(p_tenant, 'review_new', v_id::text);
end $$;

create function public.issue_review_link(p_tenant uuid, p_deal uuid, p_hash text) returns text language plpgsql security definer set search_path = '' as $$
declare v text;
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  select c.phone into v from public.deals d join public.lead_contacts c on c.lead_id = d.lead_id where d.id = p_deal and d.tenant_id = p_tenant and d.status = 'active';
  if v is null then raise exception 'not_allowed' using errcode = '42501'; end if;
  insert into public.customer_links (tenant_id, deal_id, token_hash) values (p_tenant, p_deal, p_hash);
  perform private.audit(p_tenant, 'issue_review_link', 'deals', p_deal);
  return v;
end $$;

/* All the business can do with a review: answer it, or ask the platform to look at it. */
create function public.answer_review(p_tenant uuid, p_review uuid, p_reply text, p_ask text) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_role(p_tenant, 'owner', 'manager');
  if p_ask is not null then update public.reviews set asked_text = btrim(p_ask), asked_at = now() where id = p_review and tenant_id = p_tenant and btrim(p_ask) <> '';
  else update public.reviews set reply = btrim(coalesce(p_reply, '')), replied_at = case when btrim(coalesce(p_reply, '')) <> '' then now() end where id = p_review and tenant_id = p_tenant; end if;
  if not found then raise exception 'not_allowed' using errcode = '42501'; end if;
end $$;

/* For the platform: the words that are public anyway, never the phone or what was bought. */
create function public.admin_reviews() returns table (id uuid, tenant text, stars integer, body text, shown_name text, reply text, asked_text text, hidden_reason text, created_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_platform_admin();
  return query select r.id, t.name, r.stars, r.body, r.shown_name, r.reply, r.asked_text, r.hidden_reason, r.created_at from public.reviews r join public.tenants t on t.id = r.tenant_id
    order by (r.asked_at is not null and r.hidden_at is null) desc, r.updated_at desc limit 300;
end $$;

create function public.hide_review(p_review uuid, p_reason text) returns void language plpgsql security definer set search_path = '' as $$
declare v_tenant uuid; v_reason text := btrim(coalesce(p_reason, ''));
begin
  perform private.require_platform_admin();
  update public.reviews set hidden_at = case when v_reason <> '' then now() end, hidden_reason = v_reason, asked_at = null, asked_text = '' where id = p_review returning tenant_id into v_tenant;
  if v_tenant is null then raise exception 'not_found' using errcode = '22023'; end if;
  perform private.audit(v_tenant, case when v_reason <> '' then 'hide' else 'show' end, 'reviews', p_review, jsonb_build_object('reason', v_reason));
end $$;

create function private.rating(p_tenant uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select case when count(*) > 0 then jsonb_build_object('n', count(*), 'stars', round(avg(r.stars), 1)) end from public.reviews r where r.tenant_id = p_tenant and r.hidden_at is null;
$$;

-- ---------------------------------------------------------------- where they are shown
create or replace function public.public_site(p_tenant uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'about', s.about, 'legalName', s.legal_name, 'address', s.address, 'email', t.contact_email, 'whatsapp', t.whatsapp_phone, 'hasLogo', t.logo_path is not null, 'hasIcon', t.icon_path is not null, 'slides', case when t.scenery = 'photo' then cardinality(t.hero_paths) else 0 end,
    'pages', to_jsonb(s.site_pages), 'social', s.social,
    'testimonials', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'place', i.place, 'body', i.body) order by i.created_at desc), '[]') from public.site_items i where i.tenant_id = p_tenant and i.kind = 'testimonial'),
    'jobs', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'place', i.place, 'body', i.body) order by i.created_at desc), '[]') from public.site_items i where i.tenant_id = p_tenant and i.kind = 'job'),
    'units', (select coalesce(jsonb_agg(jsonb_build_object('name_en', u.name_en, 'name_hi', u.name_hi, 'factor', u.sqm_factor) order by u.is_default desc, u.sqm_factor, u.name_en), '[]') from public.units_for_location(coalesce(
      (select tl.location_id from public.tenant_locations tl join public.locations c on c.id = tl.location_id where tl.tenant_id = p_tenant and c.level = 'city' order by tl.is_default desc, tl.sort_order limit 1),
      (select c.id from public.locations c where c.level = 'country' and c.is_active order by c.created_at limit 1))) u),
    'scene', jsonb_build_object('home', jsonb_build_object('land', t.hero_land, 'weather', t.hero_weather), 'head', case when t.head_land is not null then jsonb_build_object('land', t.head_land, 'weather', t.head_weather) end),
    'rating', private.rating(p_tenant),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'stars', r.stars, 'body', r.body, 'name', r.shown_name, 'reply', r.reply, 'on', (r.created_at at time zone private.tenant_zone(p_tenant))::date, 'about', case when r.quote_id is not null then 'quote' when r.deal_id is not null then 'deal' else 'care' end) order by r.created_at desc), '[]')
      from (select * from public.reviews x where x.tenant_id = p_tenant and x.hidden_at is null order by x.created_at desc limit 60) r),
    'services', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'name', c.name, 'detail', c.detail, 'pricePaise', c.price_paise, 'months', c.months) order by array_position(array['check', 'care', 'caretaker', 'work'], c.kind), c.price_paise nulls last, c.created_at), '[]') from public.care_services c where c.tenant_id = p_tenant and c.is_active),
    'trades', private.public_trades(p_tenant), 'works', private.public_works(p_tenant), 'heroModel', t.hero_model, 'heroPlots', to_jsonb(t.hero_plots), 'assetVersion', extract(epoch from t.updated_at)::bigint, 'areaTitle', s.area_title_template,
    'rera', (select coalesce(jsonb_agg(jsonb_build_object('number', r.number, 'name_en', l.name_en, 'name_hi', l.name_hi) order by l.name_en), '[]')
      from public.tenant_rera_registrations r join public.locations l on l.id = r.state_id
      where r.tenant_id = p_tenant and (r.valid_until is null or r.valid_until >= (private.local_now(p_tenant))::date)),
    'cities', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name_en', c.name_en, 'name_hi', c.name_hi, 'slug', c.slug, 'isDefault', tl.is_default,
        'unit', (select jsonb_build_object('name_en', u.name_en, 'name_hi', u.name_hi, 'factor', u.sqm_factor) from public.units_for_location(c.id) u where u.is_default limit 1),
        'areas', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'name_en', a.name_en, 'name_hi', a.name_hi, 'slug', a.slug) order by ta.sort_order, a.name_en), '[]')
          from public.tenant_locations ta join public.locations a on a.id = ta.location_id where ta.tenant_id = p_tenant and a.parent_id = c.id and private.location_usable(a.id, p_tenant)))
        order by tl.is_default desc, tl.sort_order, c.name_en), '[]')
      from public.tenant_locations tl join public.locations c on c.id = tl.location_id where tl.tenant_id = p_tenant and c.level = 'city' and private.location_usable(c.id, p_tenant)))
  from public.tenants t join public.tenant_settings s on s.tenant_id = t.id where t.id = p_tenant;
$$;

create or replace function public.public_directory(p_path text[], p_samples boolean) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_place uuid; v_slug text;
begin
  select l.id into v_place from public.locations l where l.level = 'country' and l.is_active order by l.created_at limit 1;
  foreach v_slug in array p_path loop
    select l.id into v_place from public.locations l where l.parent_id = v_place and l.slug = v_slug and l.approval = 'approved' and l.is_active;
    if v_place is null then return null; end if;
  end loop;
  return (with recursive served as materialized (select * from private.dealer_places(p_samples)),
    shown as materialized (select x.id from private.location_path(v_place) x where x.level <> 'country' or cardinality(p_path) = 0 order by exists (select 1 from served s where s.location_id = x.id) desc, x.depth limit 1),
    dealers as materialized (select t.* from private.listed_tenants(p_samples) t join served s on s.tenant_id = t.id where s.location_id = (select id from shown)),
    live as materialized (select p.* from public.plots p join dealers d on d.id = p.tenant_id where p.status = 'published'),
    up as (select distinct v.location_id as start, v.location_id as id from live v union select up.start, (select l.parent_id from public.locations l where l.id = up.id) from up where up.id is not null),
    here as materialized (select v.id from live v join up on up.start = v.location_id and up.id = (select id from shown))
    select jsonb_build_object('path', private.place_chain(v_place), 'shown', private.place_chain((select id from shown)),
      'children', (select coalesce(jsonb_agg(jsonb_build_object('name_en', l.name_en, 'name_hi', l.name_hi, 'slug', l.slug, 'dealers', c.n) order by l.name_en), '[]')
        from (select s.location_id, count(*) as n from served s group by 1) c join public.locations l on l.id = c.location_id where l.parent_id = v_place),
      'dealers', (select coalesce(jsonb_agg(x.j order by x.verified desc, x.n desc, x.name), '[]') from (
        select d.name, cardinality(private.live_checks(d)) > 0 as verified, n.n, jsonb_build_object('name', d.name, 'role', d.property_role, 'host', h.host, 'logo', d.logo_path is not null, 'version', extract(epoch from d.updated_at)::bigint, 'accent', d.accent, 'live', n.n, 'rating', private.rating(d.id),
          'verifiedOn', d.verified_on, 'checks', to_jsonb(private.live_checks(d)),
          'places', (select coalesce(jsonb_agg(jsonb_build_object('name_en', q.name_en, 'name_hi', q.name_hi) order by q.level, q.name_en), '[]') from (
            select l.name_en, l.name_hi, l.level from public.tenant_locations tl join public.locations l on l.id = tl.location_id where tl.tenant_id = d.id and l.level = 'city' and l.approval = 'approved' order by l.name_en limit 4) q)) as j
        from dealers d
          join lateral (select m.hostname as host from public.tenant_domains m where m.tenant_id = d.id and m.status = 'live' and m.moved_to is null order by m.error_code is null desc, m.is_primary desc, m.kind desc limit 1) h on true
          cross join lateral (select count(*) as n from live v join here on here.id = v.id where v.tenant_id = d.id) n
        order by verified desc, n.n desc, d.name limit 200) x),
      'plots', (select coalesce(jsonb_agg(x.j order by x.published_at desc), '[]') from (
        select p.published_at, private.public_plot(p) - 'lat' - 'lng' || jsonb_build_object('dealer', jsonb_build_object('name', d.name, 'host', h.host, 'verified', cardinality(private.live_checks(d)) > 0)) as j
        from public.plots p join here on here.id = p.id join dealers d on d.id = p.tenant_id
          join lateral (select m.hostname as host from public.tenant_domains m where m.tenant_id = d.id and m.status = 'live' and m.moved_to is null order by m.error_code is null desc, m.is_primary desc, m.kind desc limit 1) h on true
        order by p.published_at desc limit 300) x)));
end $$;

create or replace function public.public_professionals(p_trade text, p_path text[], p_samples boolean) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_place uuid; v_slug text; v_trade public.trades;
begin
  if p_trade is not null then
    select * into v_trade from public.trades d where d.slug = p_trade and d.is_active;
    if v_trade.id is null then return null; end if;
  end if;
  select l.id into v_place from public.locations l where l.level = 'country' and l.is_active order by l.created_at limit 1;
  foreach v_slug in array p_path loop
    select l.id into v_place from public.locations l where l.parent_id = v_place and l.slug = v_slug and l.approval = 'approved' and l.is_active;
    if v_place is null then return null; end if;
  end loop;
  return (with live as materialized (select * from private.listed_trades(p_samples)),
    everywhere as materialized (select * from private.trade_places(p_samples, null)),
    served as materialized (select e.* from everywhere e where v_trade.id is null or exists (select 1 from live x where x.tenant_id = e.tenant_id and x.trade_id = v_trade.id)),
    shown as materialized (select x.id from private.location_path(v_place) x where x.level <> 'country' or cardinality(p_path) = 0 order by exists (select 1 from served s where s.location_id = x.id) desc, x.depth limit 1),
    here as materialized (select t.* from public.tenants t join served s on s.tenant_id = t.id where s.location_id = (select id from shown))
    select jsonb_build_object('trade', case when v_trade.id is not null then jsonb_build_object('slug', v_trade.slug, 'name_en', v_trade.name_en, 'name_hi', v_trade.name_hi) end,
      'path', private.place_chain(v_place), 'shown', private.place_chain((select id from shown)),
      'trades', (select coalesce(jsonb_agg(jsonb_build_object('slug', d.slug, 'name_en', d.name_en, 'name_hi', d.name_hi, 'n', (select count(*) from live x join everywhere e on e.tenant_id = x.tenant_id and e.location_id = v_place where x.trade_id = d.id)) order by d.sort_order, d.name_en), '[]') from public.trades d where d.is_active),
      'children', (select coalesce(jsonb_agg(jsonb_build_object('name_en', l.name_en, 'name_hi', l.name_hi, 'slug', l.slug, 'n', c.n) order by l.name_en), '[]')
        from (select s.location_id, count(*) as n from served s group by 1) c join public.locations l on l.id = c.location_id where l.parent_id = v_place),
      'people', (select coalesce(jsonb_agg(x.j order by x.verified desc, x.works desc, x.name), '[]') from (
        select h.name, cardinality(private.live_checks(h)) > 0 as verified, w.n as works, jsonb_build_object('name', h.name, 'host', private.tenant_host(h.id), 'logo', h.logo_path is not null, 'version', extract(epoch from h.updated_at)::bigint, 'accent', h.accent,
          'verifiedOn', h.verified_on, 'checks', to_jsonb(private.live_checks(h)), 'works', w.n, 'rating', private.rating(h.id),
          'trades', (select jsonb_agg(jsonb_build_object('name_en', d.name_en, 'name_hi', d.name_hi) order by d.sort_order) from live x join public.trades d on d.id = x.trade_id where x.tenant_id = h.id),
          'offerings', (select coalesce(jsonb_agg(jsonb_build_object('name', f.name, 'pricePaise', f.price_paise, 'per', f.price_unit) order by f.created_at), '[]') from (select f.* from public.offerings f join live x on x.tenant_id = f.tenant_id and x.trade_id = f.trade_id
            where f.tenant_id = h.id and f.is_active and (v_trade.id is null or f.trade_id = v_trade.id) order by f.created_at limit 3) f),
          'places', (select coalesce(jsonb_agg(jsonb_build_object('name_en', q.name_en, 'name_hi', q.name_hi) order by q.name_en), '[]') from (
            select l.name_en, l.name_hi from public.tenant_locations tl join public.locations l on l.id = tl.location_id where tl.tenant_id = h.id and l.level = 'city' and l.approval = 'approved' order by l.name_en limit 4) q)) as j
        from here h cross join lateral (select count(*) as n from public.works w join live x on x.tenant_id = w.tenant_id and x.trade_id = w.trade_id where w.tenant_id = h.id and (v_trade.id is null or w.trade_id = v_trade.id)) w
        where private.tenant_host(h.id) is not null order by verified desc, works desc, h.name limit 200) x)));
end $$;

-- ---------------------------------------------------------------- a person's own details
create or replace function public.erase_buyer(p_tenant uuid, p_request uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare v boolean; v_phone text; n integer; v_client uuid;
begin
  -- Read before the request itself is emptied. private.erase_buyer checks who is asking.
  select q.phone into v_phone from public.privacy_requests q where q.id = p_request and q.tenant_id = p_tenant;
  perform set_config('app.erasing', 'on', true);
  v := private.erase_buyer(p_tenant, p_request);
  if exists (select 1 from public.quotes q where q.tenant_id = p_tenant and q.phone = v_phone and q.status = 'accepted') then raise exception 'quote_open' using errcode = '23514'; end if;
  delete from public.enquiries e where e.tenant_id = p_tenant and e.phone = v_phone;
  get diagnostics n = row_count;
  delete from public.reviews r where r.tenant_id = p_tenant and r.phone = v_phone;
  if found then n := n + 1; end if;
  update public.customer_links k set revoked_at = coalesce(k.revoked_at, now()) from public.quotes q where q.id = k.quote_id and q.tenant_id = p_tenant and q.phone = v_phone;
  -- The numbers stay for the books. Nothing in them says who it was.
  update public.quotes q set status = case when q.status in ('draft', 'sent') then 'withdrawn' else q.status end, customer_name = '—', phone = null, title = '—', place = '', terms = '', accepted_text = '', erased_at = now(),
    items = (select jsonb_agg(x || '{"name": "—", "detail": ""}'::jsonb order by i) from jsonb_array_elements(q.items) with ordinality y (x, i)) where q.tenant_id = p_tenant and q.phone = v_phone;
  if found then n := n + 1; end if;
  select c.id into v_client from public.care_clients c where c.tenant_id = p_tenant and c.phone = v_phone for update;
  if v_client is not null then
    if exists (select 1 from public.care_jobs j join public.care_properties p on p.id = j.property_id where p.client_id = v_client and (j.status in ('assigned', 'started', 'submitted') or private.care_due(j.id) <> 0)) then raise exception 'care_open' using errcode = '23514'; end if;
    update public.care_plans x set status = 'ended', accepted_text = '' from public.care_properties p where p.id = x.property_id and p.client_id = v_client;
    update public.care_jobs j set status = case when j.status = 'sent' then 'sent' else 'cancelled' end, note = '', summary = '', back_note = '', cancel_reason = '', place_reason = case when j.place_reason is not null then '———' end, arrived_lat = null, arrived_lng = null from public.care_properties p where p.id = j.property_id and p.client_id = v_client;
    update public.care_bills b set accepted_text = '', words = '' from public.care_jobs j join public.care_properties p on p.id = j.property_id where j.id = b.job_id and p.client_id = v_client;
    update public.care_costs c set path = null from public.care_jobs j join public.care_properties p on p.id = j.property_id where j.id = c.job_id and p.client_id = v_client;
    update public.care_answers a set note = '' from public.care_jobs j join public.care_properties p on p.id = j.property_id where j.id = a.job_id and p.client_id = v_client;
    delete from public.care_photos f using public.care_properties p where p.id = f.property_id and p.client_id = v_client;
    delete from public.care_papers f using public.care_properties p where p.id = f.property_id and p.client_id = v_client;
    update public.care_properties set label = '—', details = '', lat = null, lng = null, consent = '' where client_id = v_client;
    update public.care_links set revoked_at = coalesce(revoked_at, now()) where client_id = v_client;
    update public.care_clients set name = '—', phone = null, erased_at = now() where id = v_client;
    n := n + 1;
  end if;
  perform set_config('app.erasing', '', true);
  return v or n > 0;
end $$;

create or replace function public.export_buyer(p_tenant uuid, p_request uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v jsonb := private.export_buyer(p_tenant, p_request); v_phone text; v_sent jsonb; v_care jsonb;
begin
  select q.phone into v_phone from public.privacy_requests q where q.id = p_request and q.tenant_id = p_tenant;
  select jsonb_agg(jsonb_build_object('kind', e.kind, 'name', e.name, 'propertyType', e.property_type, 'area', (select l.name_en from public.locations l where l.id = e.location_id),
    'amountPaise', e.amount_paise, 'job', e.job_title, 'message', e.message, 'agreed', e.consent, 'date', e.created_at) order by e.created_at) into v_sent from public.enquiries e where e.tenant_id = p_tenant and e.phone = v_phone;
  select jsonb_agg(jsonb_build_object('name', c.name, 'property', p.label, 'propertyType', p.property_type, 'details', p.details, 'agreed', p.consent, 'papers', (select coalesce(jsonb_agg(x.kind), '[]') from public.care_papers x where x.property_id = p.id),
    'visitsAndWork', (select coalesce(jsonb_agg(jsonb_build_object('name', j.name, 'status', j.status, 'date', j.created_at, 'report', j.summary) order by j.created_at), '[]') from public.care_jobs j where j.property_id = p.id)) order by p.created_at)
    into v_care from public.care_clients c join public.care_properties p on p.client_id = c.id where c.tenant_id = p_tenant and c.phone = v_phone;
  if v_sent is not null then v := coalesce(v, jsonb_build_object('phone', v_phone)) || jsonb_build_object('sentFromWebsite', v_sent); end if;
  if v_care is not null then v := coalesce(v, jsonb_build_object('phone', v_phone)) || jsonb_build_object('propertyCare', v_care); end if;
  select jsonb_agg(jsonb_build_object('number', q.number, 'name', q.customer_name, 'work', q.title, 'place', q.place, 'totalPaise', q.total_paise, 'status', q.status, 'agreed', q.accepted_text, 'date', q.created_at) order by q.number) into v_sent from public.quotes q where q.tenant_id = p_tenant and q.phone = v_phone;
  if v_sent is not null then v := coalesce(v, jsonb_build_object('phone', v_phone)) || jsonb_build_object('quotations', v_sent); end if;
  select jsonb_build_object('stars', r.stars, 'text', r.body, 'shownName', r.shown_name, 'agreed', r.consent, 'date', r.created_at) into v_sent from public.reviews r where r.tenant_id = p_tenant and r.phone = v_phone;
  if v_sent is not null then v := coalesce(v, jsonb_build_object('phone', v_phone)) || jsonb_build_object('review', v_sent); end if;
  return v;
end $$;

-- ---------------------------------------------------------------- who may call what
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'public' and p.proname in ('save_quote', 'send_quote', 'move_quote', 'quote_page', 'answer_quote', 'review_page', 'save_review', 'issue_review_link', 'answer_review', 'admin_reviews', 'hide_review'))
       or (n.nspname = 'private' and p.proname in ('customer_link', 'review_source', 'rating')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    execute format('grant execute on function %s to %s', f.sig, case when f.nspname = 'private' or f.proname in ('quote_page', 'answer_quote', 'review_page', 'save_review') then 'service_role' else 'authenticated' end);
  end loop;
end $$;
