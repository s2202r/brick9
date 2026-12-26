-- SAMPLE DATA, development only. Two made-up tenants in two states.
do $$
begin
  if current_setting('app.settings.jwt_secret', true) is distinct from 'super-secret-jwt-token-with-at-least-32-characters-long'
     and current_setting('app.allow_sample_data', true) is distinct from 'yes' then
    raise exception 'Sample data is for local development. For a staging project, connect with PGOPTIONS="-c app.allow_sample_data=yes".';
  end if;
end $$;

insert into public.locations (id, level, parent_id, name_en, name_hi, slug) values
  ('10000000-0000-4000-8000-000000000102', 'state', '10000000-0000-4000-8000-000000000001', 'Madhya Pradesh', 'मध्य प्रदेश', 'madhya-pradesh'),
  ('10000000-0000-4000-8000-000000000103', 'district', '10000000-0000-4000-8000-000000000102', 'Indore', 'इंदौर', 'indore'),
  ('10000000-0000-4000-8000-000000000104', 'city', '10000000-0000-4000-8000-000000000103', 'Indore', 'इंदौर', 'indore'),
  ('10000000-0000-4000-8000-000000000111', 'area', '10000000-0000-4000-8000-000000000104', 'Rau', 'राऊ', 'rau'),
  ('10000000-0000-4000-8000-000000000112', 'area', '10000000-0000-4000-8000-000000000104', 'Mangliya', 'मांगलिया', 'mangliya');

-- Test logins. The code for all of them is 123456 (see auth.sms.test_otp in config.jsonc).
insert into auth.users (instance_id, id, aud, role, phone, phone_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change, email_change_token_current, phone_change, phone_change_token, reauthentication_token)
select '00000000-0000-0000-0000-000000000000', id::uuid, 'authenticated', 'authenticated', phone, now(), '{"provider":"phone","providers":["phone"]}', '{}', now(), now(), '', '', '', '', '', '', '', ''
from (values
  ('40000000-0000-4000-8000-000000000001', '919000000001'),  -- platform admin
  ('40000000-0000-4000-8000-000000000011', '919000000011'),  -- A owner
  ('40000000-0000-4000-8000-000000000012', '919000000012'),  -- A manager
  ('40000000-0000-4000-8000-000000000013', '919000000013'),  -- A agent
  ('40000000-0000-4000-8000-000000000021', '919000000021')   -- B owner, and agent in A
) u (id, phone);
insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'phone', jsonb_build_object('sub', id::text, 'phone', phone), now(), now(), now() from auth.users where phone like '9190000000%';

insert into public.platform_admins (user_id) values ('40000000-0000-4000-8000-000000000001');

insert into public.tenants (id, slug, name, accent, scenery, contact_phone, status, is_sample) values
  ('50000000-0000-4000-8000-00000000000a', 'namuna', 'Namuna Plots', '#a53a20', 'hills', '+919000000011', 'active', true),
  ('50000000-0000-4000-8000-00000000000b', 'udaharan', 'Udaharan Bhoomi', '#1f5f8b', 'plains', '+919000000021', 'active', true);

insert into public.tenant_domains (tenant_id, hostname, kind, status, is_primary) values
  ('50000000-0000-4000-8000-00000000000a', 'namuna.localhost', 'custom', 'live', true),
  ('50000000-0000-4000-8000-00000000000a', 'namuna.preview.localhost', 'preview', 'live', false),
  ('50000000-0000-4000-8000-00000000000b', 'udaharan.localhost', 'custom', 'live', true),
  ('50000000-0000-4000-8000-00000000000b', 'udaharan.preview.localhost', 'preview', 'live', false);

insert into public.memberships (id, tenant_id, user_id, role, display_name, phone) values
  ('60000000-0000-4000-8000-000000000011', '50000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000011', 'owner', 'Sample Owner', '+919000000011'),
  ('60000000-0000-4000-8000-000000000012', '50000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000012', 'manager', 'Sample Manager', '+919000000012'),
  ('60000000-0000-4000-8000-000000000013', '50000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000013', 'agent', 'Sample Agent', '+919000000013'),
  ('60000000-0000-4000-8000-000000000014', '50000000-0000-4000-8000-00000000000a', '40000000-0000-4000-8000-000000000021', 'agent', 'Sample Partner', '+919000000021'),
  ('60000000-0000-4000-8000-000000000021', '50000000-0000-4000-8000-00000000000b', '40000000-0000-4000-8000-000000000021', 'owner', 'Sample Partner', '+919000000021');

insert into public.tenant_locations (tenant_id, location_id, is_default, sort_order) values
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000004', true, 0),
  ('50000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000104', true, 0);
insert into public.tenant_locations (tenant_id, location_id, sort_order) values
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000011', 1),
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000012', 2),
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000013', 3),
  ('50000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000111', 1),
  ('50000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000112', 2);
insert into public.tenant_rera_registrations (tenant_id, state_id, number) values
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000002', 'SAMPLE-0000-A');

insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise, road_width_m, front_m, depth_m, facing, land_use, inside_municipal, description) values
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000012', 100, '20000000-0000-4000-8000-000000000001', 1850000, 6.10, 9.14, 9.14, 'east', 'residential', false, 'SAMPLE: asli plot nahi hai.'),
  ('50000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000111', 1000, '20000000-0000-4000-8000-000000000002', 210000, 9.14, 7.62, 12.19, 'north', 'residential', true, 'SAMPLE: asli plot nahi hai.');

insert into public.visit_slots (tenant_id, starts_at, ends_at, capacity) values
  ('50000000-0000-4000-8000-00000000000a', '10:00', '12:00', 3), ('50000000-0000-4000-8000-00000000000a', '16:00', '18:00', 3),
  ('50000000-0000-4000-8000-00000000000b', '10:00', '12:00', 2);

-- Live plots, so the sample websites have something to show. The papers do not exist.
insert into public.plots (tenant_id, location_id, size_entered, size_unit_id, rate_paise, road_width_m, front_m, depth_m, facing, land_use, inside_municipal, rera_not_needed_reason, description, approx_lat, approx_lng) values
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000012', 100, '20000000-0000-4000-8000-000000000001', 1850000, 6.10, 9.14, 9.14, 'east', 'residential', false, 'SAMPLE', 'SAMPLE: asli plot nahi hai.', 30.371, 77.931),
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000011', 120, '20000000-0000-4000-8000-000000000001', 1750000, 6.10, 9.14, 10.97, 'north', 'residential', true, 'SAMPLE', 'SAMPLE: asli plot nahi hai.', 30.352, 77.945),
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000012', 150, '20000000-0000-4000-8000-000000000001', 1700000, 7.62, 9.14, 13.72, 'south_east', 'residential', false, 'SAMPLE', 'SAMPLE: asli plot nahi hai.', 30.378, 77.922),
  ('50000000-0000-4000-8000-00000000000a', '10000000-0000-4000-8000-000000000013', 200, '20000000-0000-4000-8000-000000000001', 1600000, 9.14, 12.19, 13.72, 'west', 'residential', false, 'SAMPLE', 'SAMPLE: asli plot nahi hai.', 30.391, 77.968),
  ('50000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000111', 1000, '20000000-0000-4000-8000-000000000002', 210000, 9.14, 7.62, 12.19, 'north', 'residential', true, 'SAMPLE', 'SAMPLE: asli plot nahi hai.', 22.641, 75.812),
  ('50000000-0000-4000-8000-00000000000b', '10000000-0000-4000-8000-000000000112', 1500, '20000000-0000-4000-8000-000000000002', 185000, 12.19, 9.14, 15.24, 'east', 'residential', true, 'SAMPLE', 'SAMPLE: asli plot nahi hai.', 22.802, 75.921);
insert into public.plot_checks (tenant_id, plot_id, kind, reference, document_path, checked_by, checked_on)
  select p.tenant_id, p.id, k, 'SAMPLE', 'sample', '40000000-0000-4000-8000-000000000011', current_date - 10 from public.plots p, unnest(array['layout_approval', 'title']) k where p.rera_not_needed_reason = 'SAMPLE';
update public.plots set status = 'published', published_at = now() - make_interval(hours => right(code, 1)::int) where rera_not_needed_reason = 'SAMPLE';

-- Paid time for the live sample plots, so the timer does not take them down, and credits to try publishing with.
with entries as (
  insert into public.credit_ledger (tenant_id, kind, delta, plot_id, note) select tenant_id, 'opening', 0, id, 'SAMPLE' from public.plots where status = 'published' returning id, tenant_id, plot_id
)
insert into public.listing_periods (tenant_id, plot_id, ledger_id, starts_at, ends_at, location_id, size_sqm)
  select e.tenant_id, e.plot_id, e.id, now(), now() + interval '30 days', p.location_id, p.size_sqm from entries e join public.plots p on p.id = e.plot_id;
-- Like the first tenant: not billed, on the same code path.
update public.tenants set billing_exempt = true where id = '50000000-0000-4000-8000-00000000000a';
insert into public.credit_ledger (tenant_id, kind, delta) values ('50000000-0000-4000-8000-00000000000b', 'starter', 3);
