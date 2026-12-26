-- Reference data: safe for production. Safe to run more than once.
-- The launch city lives here and nowhere else in the code.
insert into public.locations (id, level, parent_id, name_en, name_hi, slug, currency, phone_prefix, phone_pattern, time_zone, center_lat, center_lng) values
  ('10000000-0000-4000-8000-000000000001', 'country', null, 'India', 'भारत', 'india', 'INR', '+91', '[6-9]\d{9}', 'Asia/Kolkata', 22.0, 79.0)
on conflict (id) do nothing;
insert into public.locations (id, level, parent_id, name_en, name_hi, slug, center_lat, center_lng) values
  ('10000000-0000-4000-8000-000000000002', 'state', '10000000-0000-4000-8000-000000000001', 'Uttarakhand', 'उत्तराखंड', 'uttarakhand', 30.07, 79.02)
on conflict (id) do nothing;
insert into public.locations (id, level, parent_id, name_en, name_hi, slug, center_lat, center_lng) values
  ('10000000-0000-4000-8000-000000000003', 'district', '10000000-0000-4000-8000-000000000002', 'Dehradun', 'देहरादून', 'dehradun', 30.32, 78.03)
on conflict (id) do nothing;
insert into public.locations (id, level, parent_id, name_en, name_hi, slug, center_lat, center_lng) values
  ('10000000-0000-4000-8000-000000000004', 'city', '10000000-0000-4000-8000-000000000003', 'Dehradun', 'देहरादून', 'dehradun', 30.32, 78.03)
on conflict (id) do nothing;
insert into public.locations (id, level, parent_id, name_en, name_hi, slug, sort_order) values
  ('10000000-0000-4000-8000-000000000011', 'area', '10000000-0000-4000-8000-000000000004', 'Kalyanpur', 'कल्याणपुर', 'kalyanpur', 1),
  ('10000000-0000-4000-8000-000000000012', 'area', '10000000-0000-4000-8000-000000000004', 'Bhauwala', 'भाऊवाला', 'bhauwala', 2),
  ('10000000-0000-4000-8000-000000000013', 'area', '10000000-0000-4000-8000-000000000004', 'Dhaulas', 'धौलास', 'dhaulas', 3),
  ('10000000-0000-4000-8000-000000000014', 'area', '10000000-0000-4000-8000-000000000004', 'Sahaspur', 'सहसपुर', 'sahaspur', 4)
on conflict (id) do nothing;

-- National units. A state or district adds its own (such as bigha) from the admin panel, once the local factor is confirmed.
insert into public.land_units (id, location_id, code, name_en, name_hi, sqm_factor, is_default, sort_order) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'gaj', 'gaj', 'गज', 0.83612736, true, 1),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'sqft', 'sq ft', 'वर्ग फुट', 0.09290304, false, 2),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'sqm', 'sq m', 'वर्ग मीटर', 1, false, 3)
on conflict (id) do nothing;

-- Not shown to anyone but the platform admin until "last checked" is filled in.
insert into public.state_rules (id, location_id, rule_type, buyer_scope, land_uses, municipal, max_sqm, wording, wording_en, internal_note) values
  ('30000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'buyer_limit', 'outside_state', '{residential}', 'outside', 250,
   'Rajya ke bahar ke buyers ke liye nagar seema ke bahar rihaishi zameen ki seema 250 sq m hai. Kharidne se pehle vakil ki salah zaroor lein.',
   'Buyers from outside the state may buy up to 250 sq m of residential land outside municipal limits. Take legal advice before you buy.',
   'TO BE VERIFIED BY A LAWYER. Press reports on the 2025 amendment also describe a ban on agricultural and horticultural purchases by outsiders in 11 of 13 districts, and an affidavit.')
on conflict (id) do nothing;

-- States and union territories with their GST codes, for invoices.
insert into public.gst_states (code, name_en) values
  ('01', 'Jammu and Kashmir'),
  ('02', 'Himachal Pradesh'),
  ('03', 'Punjab'),
  ('04', 'Chandigarh'),
  ('05', 'Uttarakhand'),
  ('06', 'Haryana'),
  ('07', 'Delhi'),
  ('08', 'Rajasthan'),
  ('09', 'Uttar Pradesh'),
  ('10', 'Bihar'),
  ('11', 'Sikkim'),
  ('12', 'Arunachal Pradesh'),
  ('13', 'Nagaland'),
  ('14', 'Manipur'),
  ('15', 'Mizoram'),
  ('16', 'Tripura'),
  ('17', 'Meghalaya'),
  ('18', 'Assam'),
  ('19', 'West Bengal'),
  ('20', 'Jharkhand'),
  ('21', 'Odisha'),
  ('22', 'Chhattisgarh'),
  ('23', 'Madhya Pradesh'),
  ('24', 'Gujarat'),
  ('26', 'Dadra and Nagar Haveli and Daman and Diu'),
  ('27', 'Maharashtra'),
  ('29', 'Karnataka'),
  ('30', 'Goa'),
  ('31', 'Lakshadweep'),
  ('32', 'Kerala'),
  ('33', 'Tamil Nadu'),
  ('34', 'Puducherry'),
  ('35', 'Andaman and Nicobar Islands'),
  ('36', 'Telangana'),
  ('37', 'Andhra Pradesh'),
  ('38', 'Ladakh')
on conflict (code) do nothing;
