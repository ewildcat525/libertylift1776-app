-- Preserve when the set was entered while giving it an Eastern calendar day.
alter table public.practice_sets add column logged_on date;
update public.practice_sets set logged_on = (saved_at at time zone 'America/New_York')::date;
alter table public.practice_sets alter column logged_on set not null;

-- Replace the four-argument signature atomically. Older clients omit p_day.
drop function public.preseason(integer,text,uuid,integer);
drop function practice_private.preseason(integer,text,uuid,integer);

create function practice_private.preseason(p_year integer, p_action text default 'read',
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
        raise exception 'Choose a practice date from January 1 through today';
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
revoke all on function practice_private.preseason(integer,text,uuid,integer,date) from public, anon;
grant execute on function practice_private.preseason(integer,text,uuid,integer,date) to authenticated;

create function public.preseason(p_year integer, p_action text default 'read',
  p_id uuid default null, p_reps integer default null, p_day date default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select practice_private.preseason(p_year, p_action, p_id, p_reps, p_day);
$$;
revoke all on function public.preseason(integer,text,uuid,integer,date) from public, anon;
grant execute on function public.preseason(integer,text,uuid,integer,date) to authenticated;
