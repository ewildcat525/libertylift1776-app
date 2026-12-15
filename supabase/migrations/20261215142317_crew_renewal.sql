-- Existing rows remain the first edition. Each subsequent edition references
-- that same root, even when a crew skips a year.
alter table public.contests add column original_id uuid references public.contests(id),
  add column crew_id uuid generated always as (coalesce(original_id,id)) stored,
  drop constraint contests_invite_code_key,
  drop constraint contests_creator_id_fkey,
  alter column creator_id drop not null,
  add foreign key (creator_id) references public.profiles(id) on delete set null;
create unique index crew_code on public.contests(upper(trim(invite_code))) where original_id is null;
create unique index crew_year on public.contests(crew_id,season_year);
create index crew_original on public.contests(original_id);
-- Account deletion clears attribution without deleting a crew or reopening a season.
drop trigger verify_crew on public.contests;
create trigger verify_crew before insert on public.contests
  for each row execute function practice_private.guard_season();
create trigger verify_crew_update before update on public.contests
  for each row when (new.creator_id is not null or old.creator_id is null
    or (old.id,old.name,old.description,old.invite_code,old.is_public,old.original_id,old.start_date,old.end_date,old.created_at,old.season_year)
    is distinct from (new.id,new.name,new.description,new.invite_code,new.is_public,new.original_id,new.start_date,new.end_date,new.created_at,new.season_year)) execute function practice_private.guard_season();

-- All membership changes go through an explicit, year-checked operation.
revoke insert,update,delete,truncate on public.contests,public.contest_participants from public,anon,authenticated;
revoke execute on function public.join_contest_by_invite_code(text) from public,anon,authenticated;
create function season_reports.crew_visible(p_id uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.contest_participants where contest_id=p_id and user_id=auth.uid())
    or exists(select from public.contests where id=p_id and is_public and public.can_use_public_contests())
$$;
create policy crew_roster_privacy on public.contest_participants as restrictive for select to anon,authenticated
 using (season_reports.crew_visible(contest_id));

create function season_reports.enter_crew(p_year int,p_code text,p_name text,p_description text,p_public boolean)
returns public.contests language plpgsql security definer set search_path='' as $$
declare
  person uuid := auth.uid();
  root public.contests;
  edition public.contests;
begin
  if person is null or p_year is distinct from public.season_for_logging() or not exists (
    select from public.challenge_seasons where year=p_year and status in ('registration','live')
    and now()>=registration_opens_at and now()<registration_closes_at
  ) then raise exception 'Crew enrollment is closed'; end if;

  if p_code is null then
    if nullif(trim(p_name),'') is null or length(p_name)>100 or length(p_description)>1000
      or (p_public and not coalesce(public.can_use_public_contests(),false))
      then raise exception 'Invalid crew details'; end if;
    insert into public.contests(name,description,creator_id,invite_code,is_public,season_year)
    values(trim(p_name),nullif(trim(p_description),''),person,upper(left(replace(gen_random_uuid()::text,'-',''),16)),
      coalesce(p_public,false),p_year) returning * into edition;
  else
    select * into root from public.contests where original_id is null and season_year<=p_year
      and upper(trim(invite_code))=upper(trim(p_code)) and trim(p_code)<>'';
    if not found then raise exception 'Invalid invite code'; end if;
    if root.season_year<p_year then
      insert into public.contests(original_id,name,description,creator_id,invite_code,is_public,season_year)
      values(root.id,root.name,root.description,person,root.invite_code,root.is_public,p_year)
      on conflict (crew_id,season_year) do nothing;
    end if;
    select * into strict edition from public.contests where crew_id=root.id and season_year=p_year;
  end if;
  insert into public.contest_participants(contest_id,user_id) values(edition.id,person)
    on conflict (contest_id,user_id) do nothing;
  return edition;
end $$;

create function public.enter_crew(p_year int,p_code text default null,p_name text default null,
 p_description text default null,p_public boolean default false)
returns public.contests language sql security invoker set search_path='' as $$
 select season_reports.enter_crew(p_year,p_code,p_name,p_description,p_public)
$$;

create or replace function season_reports.invite_season(p_code text) returns integer
language sql stable security definer set search_path='' as $$
 select public.season_for_logging() from public.contests where original_id is null
   and upper(trim(invite_code))=upper(trim(p_code))
$$;
create or replace function public.get_contest_invite_preview(p_invite_code text)
returns table(name text, participant_count bigint) language sql stable security definer set search_path='' as $$
 select r.name,(select count(*) from public.contest_participants where contest_id=c.id)
 from public.contests r left join public.contests c on c.crew_id=r.id and c.season_year=public.season_for_logging()
 where r.original_id is null and upper(trim(r.invite_code))=upper(trim(p_invite_code))
$$;

-- Only the caller's most recent prior roster is visible. A new invitee
-- cannot enumerate old private crews. Scores come exclusively from July.
create function season_reports.crew_history(p_year int) returns jsonb
language sql stable security definer set search_path='' as $$
 with mine as (
   select c.* from public.contests c join public.contest_participants m on m.contest_id=c.id
   where m.user_id=auth.uid() and c.season_year<=p_year
 ), prior as (
   select distinct on (crew_id) * from mine where season_year<p_year order by crew_id,season_year desc
 ), scores as (
   select c.crew_id,c.season_year,c.id,m.user_id,coalesce(p.display_name,'Patriot') as member,
     coalesce(s.total_pushups,0) as reps,coalesce(s.best_day,0) as best_day,coalesce(s.longest_streak,0) as streak
   from mine c join public.contest_participants m on m.contest_id=c.id
   join public.profiles p on p.id=m.user_id
   left join public.season_user_stats s on s.user_id=m.user_id and s.season_year=c.season_year
 ), lifetime as (
   select crew_id,user_id,member,sum(reps) as reps,max(best_day) as day,max(reps) as month,max(streak) as streak
   from scores group by crew_id,user_id,member
 ), ranks as (
   select c.id, rank() over(order by sum(s.total_pushups) desc) as total_rank,
     rank() over(order by avg(s.total_pushups) desc) as average_rank,count(*) over() as teams
   from public.contests c join public.contest_participants m on m.contest_id=c.id
   join public.season_user_stats s on s.user_id=m.user_id and s.season_year=c.season_year
   where c.season_year=p_year and s.total_pushups>0 group by c.id
 )
 select coalesce(jsonb_agg(jsonb_build_object(
   'name',c.name,'code',c.invite_code,'current',cur.id,'previous',prev.id,'year',prev.season_year,
   'total',(select sum(reps) from scores where id=prev.id),
   'roster',(select jsonb_agg(jsonb_build_object('name',s.member,'reps',s.reps,'me',s.user_id=auth.uid(),
     'back',exists(select from public.contest_participants where contest_id=edition.id and user_id=s.user_id))
     order by s.reps desc,s.member) from scores s where s.id=prev.id),
   'leaders',(select jsonb_agg(to_jsonb(l)-'crew_id'-'user_id' order by l.reps desc,l.member)
     from lifetime l where l.crew_id=c.crew_id and l.reps>0),
   'ranking',to_jsonb(r)-'id'
 ) order by c.name),'[]'::jsonb)
 from (select distinct crew_id from mine) k join public.contests c on c.id=k.crew_id left join prior prev on prev.crew_id=k.crew_id
 left join public.contests edition on edition.crew_id=k.crew_id and edition.season_year=p_year left join mine cur on cur.id=edition.id left join ranks r on r.id=cur.id
 where p_year<=public.season_for_logging()
$$;
create function public.crew_history(p_year int) returns jsonb language sql stable security invoker set search_path='' as $$
 select season_reports.crew_history(p_year)
$$;
revoke all on function season_reports.crew_visible(uuid),season_reports.enter_crew(int,text,text,text,boolean),
 public.enter_crew(int,text,text,text,boolean),season_reports.crew_history(int),public.crew_history(int) from public,anon,authenticated;
grant execute on function season_reports.crew_visible(uuid) to anon,authenticated;
grant execute on function season_reports.enter_crew(int,text,text,text,boolean),public.enter_crew(int,text,text,text,boolean),
 season_reports.crew_history(int),public.crew_history(int) to authenticated;
