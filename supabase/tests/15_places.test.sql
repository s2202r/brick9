-- The long list of places: added once, what is there stays, and nobody signed in may run it.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
\set LIST '''[["Uttarakhand","Dehradun","Dehradun","dehradun",["Kalyanpur","Sample Nagar","Sample  Nagar"]],["Sample State","Sample District","Sample Town","sample-town",["One","Two"]],["Sample State","Other District","Indore","indore",["Three"]]]'''
select is(private.load_places('india', :LIST::jsonb), 9, 'only what is missing is added');
select is(private.load_places('india', :LIST::jsonb), 0, 'a second time adds nothing');
select is((select id from public.locations where level = 'area' and slug = 'kalyanpur' and parent_id = '10000000-0000-4000-8000-000000000004'), '10000000-0000-4000-8000-000000000011'::uuid, 'an area that was there keeps its id');
select is((select count(*) from public.locations where slug = 'indore' and level = 'city'), 1::bigint, 'a city address stays unique in the country');
select isnt_empty($$select 1 from public.locations where level = 'city' and slug = 'indore-other-district'$$, 'and the second city gets its district in the address');
select is((select count(*) from pg_trigger where tgrelid = 'public.locations'::regclass and tgenabled <> 'O'), 0::bigint, 'the row triggers are back on');
select ok(not has_function_privilege('authenticated', 'private.load_places(text, jsonb)', 'execute') and not has_function_privilege('anon', 'private.load_places(text, jsonb)', 'execute') and not has_function_privilege('service_role', 'private.load_places(text, jsonb)', 'execute'), 'only the database owner may run it');
select * from finish();
rollback;
