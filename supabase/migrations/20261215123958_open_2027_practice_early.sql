-- Open real enrollment and private practice. Keep the official window intact.
do $$
begin
  update public.challenge_seasons
     set registration_opens_at = timestamptz '2026-12-15 05:00:00+00'
   where year = 2027 and status = 'registration'
     and logging_opens_at = timestamptz '2027-07-01 04:00:00+00';
  if not found then raise exception 'Check 2027 registration settings'; end if;
end;
$$;

create or replace function practice_private.preseason(p_year integer, p_action text default 'read',
  p_id uuid default null, p_reps integer default null, p_day date default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  season public.challenge_seasons%rowtype;
  can_join boolean;
  today date;
  day_logged date;
begin
  if owner_id is null then raise exception 'Sign in first'; end if;
  select * into strict season from public.challenge_seasons where year = p_year;
  can_join := season.status in ('registration', 'live')
    and now() >= season.registration_opens_at and now() < season.registration_closes_at;
  if p_action = 'join' then
    if can_join is not true or not exists (
      select 1 from public.profiles where id = owner_id and state_code is not null
    ) then raise exception 'Registration unavailable or missing state'; end if;
    insert into public.season_registrations(season_year,user_id)
      values (p_year, owner_id) on conflict do nothing;
  elsif p_action in ('save','remove') then
    if can_join is not true or season.logging_opens_at is null or now() >= season.logging_opens_at
      then raise exception 'Practice is closed'; end if;
    if p_action = 'save' then
      today := (now() at time zone season.time_zone)::date;
      day_logged := coalesce(p_day, today);
      if day_logged < (season.registration_opens_at at time zone season.time_zone)::date
         or day_logged > today or day_logged >= season.starts_on then
        raise exception 'Choose a date from the start of practice through today';
      end if;
      -- Serialize sets from multiple devices and count retries only once.
      perform pg_advisory_xact_lock(hashtextextended('practice:' || owner_id::text, 0));
      if not exists (select 1 from public.practice_sets
          where season_year = p_year and user_id = owner_id and id = p_id) then
        if (select coalesce(sum(reps),0) from public.practice_sets where season_year = p_year
              and user_id = owner_id and logged_on = day_logged) + p_reps > season.daily_cap then
          raise exception 'Daily practice limit reached';
        end if;
        insert into public.practice_sets(season_year,user_id,id,reps,logged_on)
          values (p_year,owner_id,p_id,p_reps,day_logged);
      end if;
    else
      delete from public.practice_sets where season_year = p_year and user_id = owner_id and id = p_id;
    end if;
  elsif p_action is distinct from 'read' then
    raise exception 'Unknown action';
  end if;

  return jsonb_build_object(
    'registered', exists (select 1 from public.season_registrations
      where season_year = p_year and user_id = owner_id),
    'sets', coalesce((select jsonb_agg(jsonb_build_object(
      'id', id, 'count', reps, 'day', logged_on, 'savedAt', saved_at,
      'date', case when logged_on = (saved_at at time zone season.time_zone)::date then saved_at
        else (logged_on + time '12:00') at time zone season.time_zone end)
      order by logged_on desc, saved_at desc, id)
      from public.practice_sets where season_year = p_year and user_id = owner_id), '[]'::jsonb)
  );
end;
$$;
