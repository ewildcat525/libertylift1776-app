// Run from the repo root with @electric-sql/pglite 0.6.3 installed.
// Uses an isolated, in-memory Postgres database. No live credentials.
import {PGlite} from '@electric-sql/pglite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const db=new PGlite()
const sql=s=>fs.readFileSync('supabase/migrations/'+fs.readdirSync('supabase/migrations').find(x=>x.endsWith(s+'.sql')),'utf8')
const val=async q=>Object.values((await db.query('select '+q)).rows[0])[0]
try {
const schema=fs.readFileSync('supabase-schema.sql','utf8'), base=sql('season_model'), annual=sql('annual_results')
await db.exec(`
create role anon; create role authenticated; create role service_role;
create schema auth; create schema season_reports; create schema practice_private;
grant usage on schema auth,season_reports to anon,authenticated;
create function auth.uid() returns uuid language sql as 'select current_setting(''test.uid'')::uuid';
create table auth.users(id uuid);
create table profiles(id uuid primary key,display_name text);
create table challenge_seasons(year int primary key,status text,registration_opens_at timestamptz,registration_closes_at timestamptz,starts_on date,ends_on date);
insert into challenge_seasons values (2026,'closed',null,null,'2026-07-01','2026-07-31'),(2027,'registration',now()-interval '1 day',now()+interval '1 day','2027-07-01','2027-07-31');
create function public.season_for_logging() returns integer language sql as 'select 2027';
create function public.can_use_public_contests() returns boolean language sql as 'select false';
create table season_user_stats(user_id uuid,season_year int,total_pushups int,best_day int,longest_streak int);
${schema.slice(schema.indexOf('create table public.contests'),schema.indexOf('-- Achievements/badges')).replaceAll('uuid_generate_v4','gen_random_uuid')}
alter table contests add season_year int;
insert into profiles select gen_random_uuid(),n from unnest(array['A','B','C','D']) n;
insert into contests(name,creator_id,invite_code,start_date,end_date,season_year) select 'Crew',id,'HELLO','2026-07-01','2026-07-31',2026 from profiles where display_name='A';
insert into contest_participants(contest_id,user_id) select c.id,p.id from contests c,profiles p where display_name in ('A','B');
insert into season_user_stats select id,2026,2000,500,7 from profiles where display_name='A';
${base.slice(base.indexOf('create or replace function public.enforce_contest_season()'),base.indexOf('revoke all on function public.enforce_contest_season()'))}
${annual.slice(annual.indexOf('create function practice_private.guard_season()'),annual.indexOf('create trigger verify_pledge'))}
create trigger verify_crew before insert or update on public.contests for each row execute function practice_private.guard_season();
create trigger verify_member before insert or update or delete on public.contest_participants for each row execute function practice_private.guard_season();
${sql('join_private_contest_by_invite_code').split('create or replace view')[0]}
${sql('contest_invite_preview')}
alter table contest_participants enable row level security;
create policy roster on contest_participants for select using(true);
grant all on contests,contest_participants to authenticated;
${sql('crew_renewal')}
`)
const login=async name=>db.exec("reset role;select set_config('test.uid',(select id::text from profiles where display_name='"+name+"'),false);set role authenticated")
const hist=()=>val('crew_history(2027)')
const join=()=>val("(enter_crew(2027,' hello ')).id")
await login('B')
assert.equal((await hist())[0].total,2000)
assert.equal(await val("participant_count from get_contest_invite_preview('HELLO')"),0)
await assert.rejects(val("enter_crew(2026,'HELLO')"),/closed/)
await assert.rejects(val("enter_crew(2027,'invalid')"),/Invalid/)
await assert.rejects(db.exec("delete from contest_participants"),/permission/)
const id=await join()
assert.equal(await join(),id)
await login('C')
assert.deepEqual(await hist(),[])
assert.equal(await val('count(*) from contest_participants'),0)
assert.equal(await join(),id)
assert.equal((await hist())[0].previous,null)
assert.equal(await val('count(*) from contest_participants'),2)
await login('A')
assert.equal((await hist())[0].roster.filter(x=>x.back).length,1)
assert.equal(await join(),id)
assert.equal((await hist())[0].ranking,null)
assert.equal(await val("participant_count from get_contest_invite_preview('hello')"),3)
await val("enter_crew(2027,null,'New crew')")
await db.exec("reset role;insert into season_user_stats select id,2027,3000,1000,8 from profiles where display_name='A';set role authenticated")
const crew=(await hist()).find(c=>c.code==='HELLO')
assert.equal(crew.leaders[0].reps,5000)
assert.equal(crew.ranking.total_rank,1)
assert.equal(crew.ranking.teams,2)
assert.equal((await val('crew_history(2026)'))[0].leaders[0].reps,2000)
await db.exec("reset role;delete from profiles where display_name='A'")
assert.equal(await val("count(*) from contests where invite_code='HELLO'"),2)
console.log('passed')
} catch(e){console.log(e.message,e.where,e.position,e.query?.slice(e.position-80,+e.position+100));process.exitCode=1}
