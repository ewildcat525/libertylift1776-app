-- Historical terms never roll into a new donation without confirmation.
alter table public.pledges add column season_year integer references public.challenge_seasons(year);
update public.pledges set season_year = 2026;
alter table public.pledges alter column season_year set not null,
  drop constraint pledges_user_id_key, add unique(user_id,season_year);
create index pledges_by_year on public.pledges(season_year);
revoke delete on public.pledges from anon, authenticated;
revoke insert,update on public.pledges from anon;

-- Store state independently of future profile edits. Keep aggregate results
-- after account removal without keeping a copy of the person's identity.
create table practice_private.annual_scores (
  season_year integer not null references public.challenge_seasons(year),
  user_id uuid references auth.users(id) on delete set null,
  state_code char(2), total_pushups integer not null default 0,
  recruits bigint not null default 0, unique(season_year,user_id)
);
revoke all on practice_private.annual_scores from public,anon,authenticated;
create index annual_scores_owner on practice_private.annual_scores(user_id);
insert into practice_private.annual_scores
select r.season_year,r.user_id,p.state_code,coalesce(s.total_pushups,0),
  (select count(*) from public.profiles x where x.referred_by=p.id)
from public.season_registrations r join public.profiles p on p.id=r.user_id
left join public.season_user_stats s using(season_year,user_id);

create function practice_private.capture_score() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='season_registrations' then
    insert into practice_private.annual_scores(season_year,user_id,state_code)
      select new.season_year,new.user_id,state_code from public.profiles where id=new.user_id
      on conflict do nothing;
  elsif tg_table_name='profiles' then
    update practice_private.annual_scores a set state_code=new.state_code
      from public.challenge_seasons c where c.year=a.season_year and now()<c.logging_closes_at
      and c.status in ('registration','live') and a.user_id=new.id;
  else
    update practice_private.annual_scores a set total_pushups=new.total_pushups
      where a.user_id=new.user_id and a.season_year=new.season_year
      and exists(select from public.challenge_seasons where year=new.season_year and now()<logging_closes_at);
  end if;
  return new;
end $$;
create trigger annual_registration after insert on public.season_registrations for each row execute function practice_private.capture_score();
create trigger annual_state after update of state_code on public.profiles for each row execute function practice_private.capture_score();
create trigger annual_score after insert or update on public.season_user_stats for each row execute function practice_private.capture_score();

create function practice_private.require_registration() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if not exists(select from practice_private.annual_scores where season_year=new.season_year
    and user_id=new.user_id and state_code is not null) then
    raise exception 'Register for this season and choose a state first.';
  end if;
  return new;
end $$;
create trigger verify_registration before insert on public.pushup_logs for each row execute function practice_private.require_registration();

create function practice_private.guard_season() returns trigger language plpgsql security definer set search_path='' as $$
declare y integer; target uuid;
begin
  if tg_table_name='contest_participants' then
    if tg_op='UPDATE' and old.contest_id<>new.contest_id then raise exception 'Cannot move membership'; end if;
    target:=case when tg_op='DELETE' then old.contest_id else new.contest_id end;
    select season_year into y from public.contests where id=target;
    if tg_op='DELETE' and (y is null or not exists(select from public.profiles where id=old.user_id)
      or not exists(select from auth.users where id=old.user_id)) then return old; end if;
  else
    if tg_op='UPDATE' and old.season_year<>new.season_year then raise exception 'Cannot move between seasons'; end if;
    y:=new.season_year;
  end if;
  if not exists(select from public.challenge_seasons where year=y and status in ('registration','live')
    and now()>=registration_opens_at and now()<registration_closes_at) then
    raise exception 'This season is read-only.';
  end if;
  if tg_table_name='pledges' then
    if not exists(select from public.season_registrations where user_id=new.user_id and season_year=y) then
      raise exception 'Register for this season before confirming your pledge.';
    end if;
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
create trigger verify_pledge before insert or update on public.pledges for each row execute function practice_private.guard_season();
create trigger verify_crew before insert or update on public.contests for each row execute function practice_private.guard_season();
create trigger verify_member before insert or update or delete on public.contest_participants for each row execute function practice_private.guard_season();

create or replace view public.season_leaderboard as
with ranked as (
  select a.*,rank() over(partition by season_year order by total_pushups desc) as global_rank
  from practice_private.annual_scores a where total_pushups>0
)
select a.season_year,p.id,p.display_name,a.state_code,p.avatar_url,s.total_pushups,
  case when s.last_log_date >= (now() at time zone 'America/New_York')::date-1 then s.current_streak else 0 end as current_streak,
  s.longest_streak,s.best_day,s.days_logged,a.global_rank,
  case when a.season_year=2026 then a.recruits else (select count(*) from public.profiles r where r.referred_by=p.id) end as recruits,
  p.created_at
from ranked a join public.profiles p on p.id=a.user_id join public.season_user_stats s using(season_year,user_id);
create or replace view public.leaderboard as
select id,display_name,state_code,avatar_url,total_pushups,current_streak,longest_streak,best_day,days_logged,global_rank,recruits,created_at
from public.season_leaderboard where season_year=public.season_for_display() order by total_pushups desc;
create or replace view public.season_state_leaderboard as
select season_year,state_code,count(*) participants,sum(total_pushups) total_pushups,avg(total_pushups)::integer avg_pushups,
 rank() over(partition by season_year order by sum(total_pushups) desc) state_rank
from practice_private.annual_scores where state_code is not null and total_pushups>0 group by season_year,state_code;
create or replace view public.state_leaderboard as
select state_code,participants,total_pushups,avg_pushups,state_rank from public.season_state_leaderboard
where season_year=public.season_for_display() order by state_rank;
create or replace function public.participant_count() returns integer language sql stable security definer set search_path='' as $$
  select count(*)::integer from practice_private.annual_scores where season_year=public.season_for_display()
$$;
create or replace function public.counted_pushups_total(p_season_year integer) returns bigint language sql stable security definer set search_path='' as $$
  -- The milestone trigger runs before the derived stats refresh.
  select case when now() < (select logging_closes_at from public.challenge_seasons where year=p_season_year)
    then (select coalesce(sum(l.count),0)::bigint from public.pushup_logs l join practice_private.annual_scores a
      on a.user_id=l.user_id and a.season_year=l.season_year where a.state_code is not null and l.season_year=p_season_year)
    else (select coalesce(sum(total_pushups),0)::bigint from practice_private.annual_scores where season_year=p_season_year and state_code is not null) end
$$;
create view public.season_final_push_board as
select l.season_year,p.id,p.display_name,a.state_code,sum(l.count)::integer final_day_pushups,
 rank() over(partition by l.season_year order by sum(l.count) desc) final_push_rank
from public.pushup_logs l join public.profiles p on p.id=l.user_id
join public.challenge_seasons c on c.year=l.season_year
join practice_private.annual_scores a on a.user_id=l.user_id and a.season_year=l.season_year
where l.logged_at>=c.final_push_opens_at and l.logged_at<c.final_push_opens_at+interval '24 hours'
 and l.created_at<c.final_push_deadline group by l.season_year,p.id,p.display_name,a.state_code;
create view public.season_pledge_leaderboard as
select b.season_year,b.user_id,coalesce(p.display_name,'Anonymous Patriot') display_name,a.state_code,
 b.charity,b.pledge_type,b.rate_cents,a.total_pushups,(a.total_pushups::numeric*b.rate_cents)/100 pledged_amount
from public.pledges b join public.profiles p on p.id=b.user_id
join practice_private.annual_scores a on a.user_id=b.user_id and a.season_year=b.season_year
where b.is_active;
create or replace view public.pledge_leaderboard as
select user_id,display_name,state_code,charity,pledge_type,rate_cents,total_pushups,pledged_amount
from public.season_pledge_leaderboard where season_year=public.season_for_display();
revoke all on public.season_final_push_board, public.season_pledge_leaderboard from public,anon,authenticated;
grant select on public.season_final_push_board,public.season_pledge_leaderboard to anon,authenticated,service_role;
do $$ begin
 if public.counted_pushups_total(2026)<>357879 or (select count(*) from public.season_leaderboard where season_year=2026)<>175
 or (select sum(pledged_amount) from public.season_pledge_leaderboard where season_year=2026) is distinct from 2039.21
 then raise exception '2026 reconciliation failed'; end if;
end $$;

create function public.invite_season(p_code text) returns integer language sql stable security definer set search_path='' as $$
 select season_year from public.contests where upper(invite_code)=upper(trim(p_code)) limit 1
$$;
revoke all on function public.invite_season(text) from public;
grant execute on function public.invite_season(text) to anon, authenticated;
create function public.season_summary(p_year integer) returns json language sql stable security definer set search_path='' as $$
 select json_build_object('total_pushups',public.counted_pushups_total(p_year),
   'participants',(select count(*) from practice_private.annual_scores where season_year=p_year),
   'milestones',coalesce((select json_agg(json_build_object('threshold',m.threshold,'hit_by',m.hit_by,'hit_at',m.hit_at,
      'hit_by_name',p.display_name,'hit_by_state',a.state_code) order by m.threshold)
      from public.community_milestones m left join public.profiles p on p.id=m.hit_by
      left join practice_private.annual_scores a on a.user_id=m.hit_by and a.season_year=m.season_year
      where m.season_year=p_year),'[]'::json))
$$;
revoke all on function public.season_summary(integer) from public;
grant execute on function public.season_summary(integer) to anon, authenticated;
