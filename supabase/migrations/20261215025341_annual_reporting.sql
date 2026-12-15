-- Only the public projections can be read through the API. Never grant
-- underlying log, identity or practice table access to reader roles.
alter table practice_private.annual_scores add column id bigint generated always as identity primary key;
create schema season_reports;
revoke all on schema season_reports from public;
grant usage on schema season_reports to anon,authenticated,service_role;

create view season_reports.season_final_push_board with (security_barrier=true) as
select l.season_year,p.id,p.display_name,a.state_code,sum(l.count)::integer final_day_pushups,
 rank() over(partition by l.season_year order by sum(l.count) desc) final_push_rank
from public.pushup_logs l join public.profiles p on p.id=l.user_id
join public.challenge_seasons c on c.year=l.season_year
join practice_private.annual_scores a on a.user_id=l.user_id and a.season_year=l.season_year
where l.logged_at>=c.final_push_opens_at and l.logged_at<c.final_push_opens_at+interval '24 hours'
 and l.created_at<c.final_push_deadline group by l.season_year,p.id,p.display_name,a.state_code;
revoke all on season_reports.season_final_push_board from public,anon,authenticated;
grant select on season_reports.season_final_push_board to anon,authenticated,service_role;
create or replace view public.season_final_push_board with (security_invoker=true) as select * from season_reports.season_final_push_board;
revoke insert,update,delete on public.season_final_push_board from anon,authenticated;

create view season_reports.season_pledge_leaderboard with (security_barrier=true) as
select b.season_year,b.user_id,coalesce(p.display_name,'Anonymous Patriot') display_name,a.state_code,
 b.charity,b.pledge_type,b.rate_cents,a.total_pushups,(a.total_pushups::numeric*b.rate_cents)/100 pledged_amount
from public.pledges b join public.profiles p on p.id=b.user_id
join practice_private.annual_scores a on a.user_id=b.user_id and a.season_year=b.season_year
where b.is_active;
revoke all on season_reports.season_pledge_leaderboard from public,anon,authenticated;
grant select on season_reports.season_pledge_leaderboard to anon,authenticated,service_role;
create or replace view public.season_pledge_leaderboard with (security_invoker=true) as select * from season_reports.season_pledge_leaderboard;
revoke insert,update,delete on public.season_pledge_leaderboard from anon,authenticated;

create view season_reports.season_leaderboard with (security_barrier=true) as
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
revoke all on season_reports.season_leaderboard from public,anon,authenticated;
grant select on season_reports.season_leaderboard to anon,authenticated,service_role;
create or replace view public.season_leaderboard with (security_invoker=true) as select * from season_reports.season_leaderboard;
revoke insert,update,delete on public.season_leaderboard from anon,authenticated;

create view season_reports.season_state_leaderboard with (security_barrier=true) as
select season_year,state_code,count(*) participants,sum(total_pushups) total_pushups,avg(total_pushups)::integer avg_pushups,
 rank() over(partition by season_year order by sum(total_pushups) desc) state_rank
from practice_private.annual_scores where state_code is not null and total_pushups>0 group by season_year,state_code;
revoke all on season_reports.season_state_leaderboard from public,anon,authenticated;
grant select on season_reports.season_state_leaderboard to anon,authenticated,service_role;
create or replace view public.season_state_leaderboard with (security_invoker=true) as select * from season_reports.season_state_leaderboard;
revoke insert,update,delete on public.season_state_leaderboard from anon,authenticated;

alter view public.leaderboard set (security_invoker=true);
alter view public.state_leaderboard set (security_invoker=true);
alter view public.pledge_leaderboard set (security_invoker=true);

-- Resolve only the year of the supplied invite and published summary fields.
alter function public.invite_season(text) set schema season_reports;
alter function public.season_summary(integer) set schema season_reports;
create function public.invite_season(p_code text) returns integer language sql stable security invoker set search_path='' as $$
  select season_reports.invite_season(p_code)
$$;
create function public.season_summary(p_year integer) returns json language sql stable security invoker set search_path='' as $$
  select season_reports.season_summary(p_year)
$$;
revoke all on function public.invite_season(text),public.season_summary(integer) from public;
grant execute on function public.invite_season(text),public.season_summary(integer),season_reports.invite_season(text),season_reports.season_summary(integer) to anon,authenticated,service_role;

-- Use the final seven calendar days for a completed company report.
create or replace function public.get_org_engagement_report(p_slug text, p_season_year integer default null)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
  v_season integer;
  v_goal integer;
  v_result json;
begin
  v_org := public.org_for_member(p_slug, true);
  v_season := public.org_season(p_season_year);
  select coalesce(goal, 1776) into v_goal from public.challenge_seasons where year = v_season;
  v_goal := coalesce(v_goal, 1776);

  with members as (
    select m.user_id, m.department_id, m.joined_at,
           coalesce(s.total_pushups, 0) as total,
           coalesce(s.days_logged, 0) as days
    from public.org_members m
    left join public.season_user_stats s on s.user_id = m.user_id and s.season_year = v_season
    where m.org_id = v_org.id
  ),
  daily as (
    select (l.logged_at at time zone 'America/New_York')::date as day,
           count(distinct l.user_id) as active_members,
           sum(l.count) as pushups
    from public.pushup_logs l
    join public.org_members m on m.user_id = l.user_id and m.org_id = v_org.id
    where l.season_year = v_season
    group by 1
  )
  select json_build_object(
    'season_year', v_season,
    'season_goal', v_goal,
    'members', (select count(*) from members),
    'members_logged', (select count(*) from members where total > 0),
    'finishers', (select count(*) from members where total >= v_goal),
    'active_last_7_days', (
      select count(distinct l.user_id)
      from public.pushup_logs l
      join public.org_members m on m.user_id = l.user_id and m.org_id = v_org.id
      where l.season_year = v_season and l.logged_at >= least(now(), (
        select (ends_on + 1)::timestamp at time zone time_zone from public.challenge_seasons where year=v_season
      )) - interval '7 days'
    ),
    'total_pushups', (select coalesce(sum(total), 0) from members),
    'avg_per_active_member', (
      select case when count(*) = 0 then 0 else round(avg(total), 1) end
      from members where total > 0
    ),
    'avg_days_logged', (
      select case when count(*) = 0 then 0 else round(avg(days), 1) end
      from members where total > 0
    ),
    'joined_by_week', coalesce((
      select json_agg(json_build_object('week', w, 'joined', n) order by w)
      from (
        select date_trunc('week', joined_at)::date as w, count(*) as n
        from members group by 1
      ) j
    ), '[]'::json),
    'daily', coalesce((
      select json_agg(json_build_object('day', day, 'active_members', active_members, 'pushups', pushups) order by day)
      from daily
    ), '[]'::json),
    'departments', coalesce((
      select json_agg(json_build_object(
        'name', coalesce(d.name, 'No department'),
        'members', x.members,
        'members_logged', x.members_logged,
        'total_pushups', x.total
      ) order by x.total desc)
      from (
        select department_id,
               count(*) as members,
               count(*) filter (where total > 0) as members_logged,
               sum(total) as total
        from members group by department_id
      ) x
      left join public.org_departments d on d.id = x.department_id
    ), '[]'::json)
  ) into v_result;

  return v_result;
end;
$$;


set local role anon;
do $$ begin
 if (select sum(total_pushups) from public.season_state_leaderboard where season_year=2026) is distinct from 357879
 or (select count(*) from public.season_leaderboard where season_year=2026) <> 175
 or (select count(*) from public.season_final_push_board where season_year=2026)<>72
 or (select sum(pledged_amount) from public.season_pledge_leaderboard where season_year=2026) is distinct from 2039.21
 or (public.season_summary(2026)->>'total_pushups')::integer<>357879
 then raise exception 'Archived public boards unavailable'; end if;
end $$;
reset role;
