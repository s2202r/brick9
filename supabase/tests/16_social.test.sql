-- Only real pages on the known services can be stored, whoever writes them.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
select set_config('request.jwt.claims', '{"sub":"40000000-0000-4000-8000-000000000011","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$update public.tenant_settings set social = '{"instagram":"javascript:alert(1)"}' where tenant_id = '50000000-0000-4000-8000-00000000000a'$$, '23514', null, 'no script');
select throws_ok($$update public.tenant_settings set social = '{"instagram":"https://instagram.com.evil.example/a"}' where tenant_id = '50000000-0000-4000-8000-00000000000a'$$, '23514', null, 'no look-alike');
select throws_ok($$update public.tenant_settings set social = '{"other":"https://x.com/a"}' where tenant_id = '50000000-0000-4000-8000-00000000000a'$$, '23514', null, 'no other service');
select throws_ok($$update public.tenant_settings set social = '{"other":null}' where tenant_id = '50000000-0000-4000-8000-00000000000a'$$, '23514', null, 'nothing empty');
select lives_ok($$update public.tenant_settings set social = '{"instagram":"https://www.instagram.com/sample.plots","linkedin":"https://in.linkedin.com/company/sample","facebook":"https://facebook.com/profile.php?id=1"}' where tenant_id = '50000000-0000-4000-8000-00000000000a'$$, 'the owner''s own pages');
update public.tenant_settings set social = '{"x":"https://x.com/a"}' where tenant_id = '50000000-0000-4000-8000-00000000000b';
reset role;
select is((select social from public.tenant_settings where tenant_id = '50000000-0000-4000-8000-00000000000b'), '{}'::jsonb, 'another business is out of reach');
select is(public.public_site('50000000-0000-4000-8000-00000000000a') -> 'social' ->> 'instagram', 'https://www.instagram.com/sample.plots', 'and the website shows them');
select * from finish();
rollback;
