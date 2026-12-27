-- Videos on a plot: who may add them, what is kept, and what the public sees.
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();
create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
end $$;
\set T '''50000000-0000-4000-8000-00000000000a'''
\set B '''50000000-0000-4000-8000-00000000000b'''
select id as live, code as live_code from public.plots where tenant_id = :T and status = 'published' order by code limit 1 \gset
select id as draft, code as draft_code from public.plots where tenant_id = :T and status = 'draft' limit 1 \gset
select id as other from public.plots where tenant_id = :B and status = 'published' limit 1 \gset
create function pg_temp.put(t uuid, p uuid, k text, c text) returns text language sql as $$ select format('insert into public.plot_videos (tenant_id, plot_id, kind, code) values (%L, %L, %L, %L)', t, p, k, c) $$;
grant execute on all functions in schema pg_temp to authenticated;

select is((select count(*)::int from pg_proc where oid in ('private.plot_video_list(uuid)'::regprocedure, 'private.limit_plot_videos()'::regprocedure) and (has_function_privilege('anon', oid, 'execute') or has_function_privilege('authenticated', oid, 'execute'))), 0, 'the helpers cannot be called from outside');

select pg_temp.login('40000000-0000-4000-8000-000000000012');
select lives_ok(pg_temp.put(:T, :'live', 'reel', 'Cabc_-12345'), 'a manager adds a reel to a live plot');
select lives_ok(pg_temp.put(:T, :'live', 'short', 'abcdefghij1'), 'and a short');
select lives_ok(pg_temp.put(:T, :'draft', 'youtube', 'abcdefghij1'), 'and a video to a draft');
select throws_ok(pg_temp.put(:T, :'live', 'youtube', 'abcdefghij1'), '23505', null, 'the same video twice is refused');
select throws_ok(pg_temp.put(:T, :'live', 'youtube', 'https://evil.example/x'), '23514', null, 'a web address is refused');
select throws_ok(pg_temp.put(:T, :'live', 'reel', 'abc/../../x'), '23514', null, 'and a path');
select throws_ok(pg_temp.put(:T, :'live', 'other', 'abcdefghij1'), '23514', null, 'and another website');
select throws_ok(pg_temp.put(:T, :'other', 'reel', 'Cabc_-99999'), '23503', null, 'another dealer''s plot under my own name is refused');
select throws_ok(pg_temp.put(:B, :'other', 'reel', 'Cabc_-99999'), '42501', null, 'and under theirs');
select throws_ok('update public.plot_videos set code = ''abcdefghij2''', '42501', null, 'a video cannot be changed, only removed');
select pg_temp.put(:T, :'live', 'youtube', 'abcdefghi' || lpad(n::text, 2, '0')) as q from generate_series(1, 4) n \gexec
select throws_ok(pg_temp.put(:T, :'live', 'youtube', 'zzzzzzzzzzz'), 'P0001', 'too_many_videos', 'six is the most');
reset role;

select pg_temp.login('40000000-0000-4000-8000-000000000013');
select throws_ok(pg_temp.put(:T, :'live', 'reel', 'Cabc_-77777'), '42501', null, 'an agent cannot add one');
delete from public.plot_videos;
select is((select count(*)::int from public.plot_videos where plot_id = :'live'), 6, 'or remove one, but sees those of a live plot');
select is((select count(*)::int from public.plot_videos where plot_id = :'draft'), 0, 'and none of a draft');
reset role;

select is((public.public_plot(:T, :'live_code') -> 'videos' -> 0), '{"kind": "reel", "code": "Cabc_-12345"}'::jsonb, 'the public sees only the kind and code, oldest first');
select is(public.public_plot(:T, :'draft_code'), null, 'and nothing of a draft');

update public.tenants set status = 'suspended' where id = :T;
select pg_temp.login('40000000-0000-4000-8000-000000000011');
select throws_ok(format('delete from public.plot_videos where plot_id = %L', :'live'), '23514', 'tenant_suspended', 'a suspended dealer changes nothing');
reset role;
select * from finish();
rollback;
