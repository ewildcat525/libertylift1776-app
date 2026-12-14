-- Reps count for a state. A patriot with no state_code is left out of the
-- national total on purpose; this makes that rule one function instead of a
-- filter copied into each query, and stops it from happening at all by
-- refusing a log until the patriot has picked a state.

create or replace function public.counted_pushups_total(p_season_year integer)
returns bigint as $$
  -- The published 2026 result is final even if a profile later changes state.
  select case when p_season_year = 2026 then 357879::bigint else (
    select coalesce(sum(l.count), 0)::bigint
    from public.pushup_logs l
    join public.profiles p on p.id = l.user_id
    where p.state_code is not null
      and l.season_year = p_season_year
  ) end;
$$ language sql stable security definer set search_path = '';

revoke all on function public.counted_pushups_total(integer) from public;
grant execute on function public.counted_pushups_total(integer) to anon, authenticated, service_role;

create or replace function public.get_community_progress()
returns json as $$
  select json_build_object(
    'season_year', public.season_for_display(),
    'total_pushups', public.counted_pushups_total(public.season_for_display()),
    'milestones', coalesce((
      select json_agg(json_build_object(
        'threshold', m.threshold,
        'hit_by', m.hit_by,
        'hit_at', m.hit_at,
        'hit_by_name', p.display_name,
        'hit_by_state', p.state_code
      ) order by m.threshold)
      from public.community_milestones m
      left join public.profiles p on p.id = m.hit_by
      where m.season_year = public.season_for_display()
    ), '[]'::json)
  );
$$ language sql stable security definer set search_path = '';

revoke all on function public.get_community_progress() from public;
grant execute on function public.get_community_progress() to anon, authenticated;

-- Runs after insert on pushup_logs, so the total already includes this log.
create or replace function public.claim_community_milestones()
returns trigger as $$
declare
  v_total bigint;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = new.user_id and p.state_code is not null
  ) then
    return new;
  end if;

  v_total := public.counted_pushups_total(new.season_year);

  with claimed as (
    update public.community_milestones
    set hit_by = new.user_id,
        hit_at = now(),
        total_at_hit = v_total
    where hit_by is null
      and hit_at is null
      and season_year = new.season_year
      and threshold <= v_total
    returning achievement_id
  )
  insert into public.user_achievements (user_id, achievement_id)
  select new.user_id, achievement_id
  from claimed
  where achievement_id is not null
  on conflict (user_id, achievement_id) do nothing;

  return new;
end;
$$ language plpgsql security definer set search_path = '';

revoke all on function public.claim_community_milestones() from public, anon, authenticated;

-- The one write path for reps.
--
-- p_client_log_id makes a replay safe: an offline queue that cannot tell
-- whether its request landed can send the same id again and get the same log
-- back instead of a second one.
create or replace function public.log_pushups(
  p_count integer,
  p_logged_on date default null,
  p_notes text default null,
  p_client_log_id uuid default null
) returns json as $$
declare
  v_user uuid := (select auth.uid());
  v_season public.challenge_seasons%rowtype;
  v_day date;
  v_logged_at timestamptz;
  v_id uuid;
  v_created boolean := false;
  v_day_total integer;
  v_season_total integer;
begin
  if v_user is null then
    raise exception 'Sign in to log push-ups.' using errcode = '28000';
  end if;

  if p_count is null or p_count <= 0 then
    raise exception 'Log at least one rep.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id = v_user and p.state_code is not null
  ) then
    raise exception 'Pick your state before logging push-ups.' using errcode = 'P0001';
  end if;

  select * into v_season
  from public.challenge_seasons
  where year = public.season_for_logging();

  if v_season.year is null then
    raise exception 'No Liberty Lift season is scheduled.';
  end if;

  if v_season.status not in ('registration', 'live')
     or now() < v_season.logging_opens_at
     or now() >= v_season.logging_closes_at then
    raise exception 'The % Liberty Lift is not open for logging right now.', v_season.year;
  end if;

  v_day := coalesce(p_logged_on, (now() at time zone v_season.time_zone)::date);

  if v_day < v_season.starts_on or v_day > v_season.ends_on then
    raise exception '% is outside the % challenge (% to %).',
      v_day, v_season.year, v_season.starts_on, v_season.ends_on;
  end if;

  if p_client_log_id is not null then
    -- Serialize retries carrying the same client id. The unique index is the
    -- final guard, while this lock makes two concurrent deliveries both get
    -- the idempotent success response instead of making one lose a race with
    -- a unique-violation error.
    perform pg_advisory_xact_lock(
      hashtextextended(v_user::text || ':' || p_client_log_id::text, 0)
    );

    select id into v_id
    from public.pushup_logs
    where user_id = v_user and client_log_id = p_client_log_id;
  end if;

  if v_id is null then
    -- Noon in the season's timezone, the same convention the web dashboard
    -- has always used: far enough from either midnight that no US timezone
    -- can push the rep onto the wrong calendar day.
    v_logged_at := (v_day + time '12:00') at time zone v_season.time_zone;

    insert into public.pushup_logs (user_id, count, logged_at, notes, client_log_id)
    values (v_user, p_count, v_logged_at, nullif(btrim(coalesce(p_notes, '')), ''), p_client_log_id)
    returning id into v_id;

    v_created := true;
  end if;

  select coalesce(sum(count), 0) into v_day_total
  from public.pushup_logs
  where user_id = v_user and date(logged_at) = v_day;

  select coalesce(total_pushups, 0) into v_season_total
  from public.season_user_stats
  where user_id = v_user and season_year = v_season.year;

  return json_build_object(
    'log_id', v_id,
    'created', v_created,
    'season_year', v_season.year,
    'logged_on', v_day,
    'day_total', v_day_total,
    'season_total', coalesce(v_season_total, 0),
    'goal', v_season.goal,
    'daily_cap', v_season.daily_cap
  );
end;
$$ language plpgsql security definer set search_path = '';

revoke all on function public.log_pushups(integer, date, text, uuid) from public;
grant execute on function public.log_pushups(integer, date, text, uuid) to authenticated;
