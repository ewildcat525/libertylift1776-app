-- Registration RLS already checks both timestamps. The logging RPC independently
-- checks logging_opens_at. Midnight in New York is EST in January, EDT in July.
update public.challenge_seasons set
  status = 'registration',
  registration_opens_at = timestamptz '2027-01-01 05:00:00+00',
  registration_closes_at = timestamptz '2027-08-01 10:00:00+00',
  logging_opens_at = timestamptz '2027-07-01 04:00:00+00'
where year = 2027;

-- Completely separate from pushup_logs and its stats, badge and board triggers.
create table public.practice_sets (
  season_year integer not null,
  user_id uuid not null,
  id uuid not null,
  reps integer not null check (reps between 1 and 500),
  saved_at timestamptz not null default now(),
  primary key (season_year, user_id, id),
  foreign key (season_year, user_id)
    references public.season_registrations(season_year, user_id) on delete cascade
);
alter table public.practice_sets enable row level security;
revoke all on public.practice_sets from public, anon, authenticated;

-- Private account snapshot. Only the server can stamp times or select the owner.
-- A caller-supplied set ID lets a lost response be retried safely.
create schema if not exists practice_private;
revoke all on schema practice_private from public, anon;
grant usage on schema practice_private to authenticated;

create function practice_private.preseason(p_year integer, p_action text default 'read',
  p_id uuid default null, p_reps integer default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  season public.challenge_seasons%rowtype;
  can_join boolean;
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
      insert into public.practice_sets(season_year,user_id,id,reps)
        values (p_year,owner_id,p_id,p_reps) on conflict do nothing;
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
      'id', id, 'count', reps, 'date', saved_at) order by saved_at desc, id)
      from public.practice_sets where season_year = p_year and user_id = owner_id), '[]'::jsonb)
  );
end;
$$;
revoke all on function practice_private.preseason(integer,text,uuid,integer) from public, anon;
grant execute on function practice_private.preseason(integer,text,uuid,integer) to authenticated;

create function public.preseason(p_year integer, p_action text default 'read',
  p_id uuid default null, p_reps integer default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select practice_private.preseason(p_year, p_action, p_id, p_reps);
$$;
revoke all on function public.preseason(integer,text,uuid,integer) from public, anon;
grant execute on function public.preseason(integer,text,uuid,integer) to authenticated;
