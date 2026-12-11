-- Company spaces: a members-only home for a company running the challenge
-- together (the first is a pilot with one employer for July 2027).
--
-- What this adds
--   organizations      one row per company: name, slug, light branding, goal
--   org_domains        verified email domains that join a company automatically
--   org_departments    optional teams for a department battle
--   org_members        who belongs, their role and (optionally) department
--
-- Privacy rules this migration keeps
--   * Nothing personal is stored beyond what the app already stores. Members
--     appear by their public handle only; no name, title or HR data.
--   * Company data is members-only. No table here is readable by anon, and
--     authenticated users only see companies they belong to.
--   * The employer report (get_org_engagement_report) returns aggregates only.
--   * Everyone still counts on the public national and state boards as before.
--
-- Joining
--   claim_org_memberships() is called by the client after sign-in. It joins
--   the caller to any active company whose domain matches their CONFIRMED
--   email (email_confirmed_at is set), so a typed but unverified address can
--   never claim a company seat. Microsoft and Google sign-in, SAML and the
--   email code/link all confirm the address before a session exists.
--
-- Writes go through SECURITY DEFINER RPCs; the tables have no write policies.

begin;

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique
    check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  name text not null check (char_length(btrim(name)) between 2 and 80),
  tagline text check (tagline is null or char_length(tagline) <= 140),
  logo_url text check (logo_url is null or logo_url ~ '^https://'),
  accent_color text check (accent_color is null or accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  -- Per-member goal used for the company goal bar (members x goal).
  goal_per_member integer not null default 1776 check (goal_per_member > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.org_domains (
  domain text primary key check (domain = lower(domain) and domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  org_id uuid not null references public.organizations(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index org_domains_org_idx on public.org_domains (org_id);

create table public.org_departments (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);

create unique index org_departments_name_unique
  on public.org_departments (org_id, lower(btrim(name)));

create table public.org_members (
  org_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('member', 'admin', 'owner')),
  department_id uuid references public.org_departments(id) on delete set null,
  joined_via text not null default 'domain' check (joined_via in ('domain', 'manual')),
  joined_at timestamptz not null default now(),
  primary key (org_id, user_id)
);

create index org_members_user_idx on public.org_members (user_id);
create index org_members_department_idx on public.org_members (department_id);

-- A department must belong to the member's own company.
create or replace function public.enforce_org_member_department()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.department_id is not null and not exists (
    select 1 from public.org_departments d
    where d.id = new.department_id and d.org_id = new.org_id
  ) then
    raise exception 'Department does not belong to this company';
  end if;
  return new;
end;
$$;

create trigger org_members_department_check
before insert or update of department_id, org_id on public.org_members
for each row execute function public.enforce_org_member_department();

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.org_role(p_org_id uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select m.role
  from public.org_members m
  join public.organizations o on o.id = m.org_id
  where m.org_id = p_org_id
    and m.user_id = auth.uid()
    and o.is_active;
$$;

-- Resolve a slug the caller belongs to, or fail. Admin-only callers pass
-- p_require_admin.
create or replace function public.org_for_member(p_slug text, p_require_admin boolean default false)
returns public.organizations
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
  v_role text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select * into v_org
  from public.organizations
  where slug = lower(btrim(p_slug)) and is_active;

  if v_org.id is null then
    raise exception 'Company not found';
  end if;

  v_role := public.org_role(v_org.id);
  if v_role is null then
    raise exception 'Company not found';
  end if;

  if p_require_admin and v_role not in ('admin', 'owner') then
    raise exception 'Company admins only';
  end if;

  return v_org;
end;
$$;

create or replace function public.org_season(p_season_year integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(p_season_year, public.season_for_logging(), public.season_for_display());
$$;

-- ---------------------------------------------------------------------------
-- Row level security: members can read their own companies. No writes.
-- ---------------------------------------------------------------------------

alter table public.organizations enable row level security;
alter table public.org_domains enable row level security;
alter table public.org_departments enable row level security;
alter table public.org_members enable row level security;

create policy "Members read their companies" on public.organizations
  for select to authenticated
  using (public.org_role(id) is not null);

create policy "Members read their company departments" on public.org_departments
  for select to authenticated
  using (public.org_role(org_id) is not null);

create policy "Members read fellow members" on public.org_members
  for select to authenticated
  using (public.org_role(org_id) is not null);

-- org_domains: no policies. Only RPCs read it.

revoke all on table public.organizations, public.org_domains, public.org_departments, public.org_members from anon;
revoke all on table public.organizations, public.org_domains, public.org_departments, public.org_members from authenticated;
grant select on table public.organizations, public.org_departments, public.org_members to authenticated;

-- ---------------------------------------------------------------------------
-- Member RPCs
-- ---------------------------------------------------------------------------

-- Join every active company whose domain matches the caller's confirmed email.
-- Safe to call on every page load; returns the caller's companies.
create or replace function public.claim_org_memberships()
returns table (slug text, name text, role text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_confirmed timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  select lower(u.email), u.email_confirmed_at
    into v_email, v_confirmed
  from auth.users u
  where u.id = auth.uid();

  if v_email is not null and v_confirmed is not null
     and exists (select 1 from public.profiles p where p.id = auth.uid()) then
    insert into public.org_members (org_id, user_id, joined_via)
    select d.org_id, auth.uid(), 'domain'
    from public.org_domains d
    join public.organizations o on o.id = d.org_id and o.is_active
    where d.domain = split_part(v_email, '@', 2)
    on conflict (org_id, user_id) do nothing;
  end if;

  return query
  select o.slug, o.name, m.role
  from public.org_members m
  join public.organizations o on o.id = m.org_id and o.is_active
  where m.user_id = auth.uid()
  order by o.name;
end;
$$;

-- The company page header: branding, goal, my role and department, totals.
create or replace function public.get_org_overview(p_slug text, p_season_year integer default null)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
  v_season integer;
  v_result json;
begin
  v_org := public.org_for_member(p_slug);
  v_season := public.org_season(p_season_year);

  select json_build_object(
    'slug', v_org.slug,
    'name', v_org.name,
    'tagline', v_org.tagline,
    'logo_url', v_org.logo_url,
    'accent_color', v_org.accent_color,
    'goal_per_member', v_org.goal_per_member,
    'season_year', v_season,
    'my_role', public.org_role(v_org.id),
    'my_department_id', (
      select m.department_id from public.org_members m
      where m.org_id = v_org.id and m.user_id = auth.uid()
    ),
    'member_count', (select count(*) from public.org_members m where m.org_id = v_org.id),
    'active_count', (
      select count(*) from public.org_members m
      join public.season_user_stats s on s.user_id = m.user_id and s.season_year = v_season
      where m.org_id = v_org.id and s.total_pushups > 0
    ),
    'total_pushups', (
      select coalesce(sum(s.total_pushups), 0) from public.org_members m
      join public.season_user_stats s on s.user_id = m.user_id and s.season_year = v_season
      where m.org_id = v_org.id
    ),
    'departments', coalesce((
      select json_agg(json_build_object('id', d.id, 'name', d.name) order by d.name)
      from public.org_departments d where d.org_id = v_org.id
    ), '[]'::json)
  ) into v_result;

  return v_result;
end;
$$;

-- Company leaderboard, by public handle only.
create or replace function public.get_org_leaderboard(p_slug text, p_season_year integer default null)
returns table (
  user_id uuid,
  display_name text,
  state_code text,
  department text,
  total_pushups integer,
  current_streak integer,
  best_day integer,
  days_logged integer,
  company_rank bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
  v_season integer;
begin
  v_org := public.org_for_member(p_slug);
  v_season := public.org_season(p_season_year);

  return query
  select
    m.user_id,
    p.display_name,
    p.state_code::text,
    d.name,
    coalesce(s.total_pushups, 0),
    case
      when s.last_log_date >= (now() at time zone 'America/New_York')::date - 1 then s.current_streak
      else 0
    end,
    coalesce(s.best_day, 0),
    coalesce(s.days_logged, 0),
    rank() over (order by coalesce(s.total_pushups, 0) desc)
  from public.org_members m
  join public.profiles p on p.id = m.user_id
  left join public.org_departments d on d.id = m.department_id
  left join public.season_user_stats s on s.user_id = m.user_id and s.season_year = v_season
  where m.org_id = v_org.id
  order by coalesce(s.total_pushups, 0) desc, p.display_name;
end;
$$;

-- Department battle: totals plus a per-member average so small teams can win.
create or replace function public.get_org_department_board(p_slug text, p_season_year integer default null)
returns table (
  department_id uuid,
  department text,
  members bigint,
  active_members bigint,
  total_pushups bigint,
  avg_per_member numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
  v_season integer;
begin
  v_org := public.org_for_member(p_slug);
  v_season := public.org_season(p_season_year);

  return query
  select
    d.id,
    d.name,
    count(m.user_id),
    count(m.user_id) filter (where s.total_pushups > 0),
    coalesce(sum(s.total_pushups), 0)::bigint,
    case when count(m.user_id) = 0 then 0
         else round(coalesce(sum(s.total_pushups), 0)::numeric / count(m.user_id), 1)
    end
  from public.org_departments d
  left join public.org_members m on m.department_id = d.id
  left join public.season_user_stats s on s.user_id = m.user_id and s.season_year = v_season
  where d.org_id = v_org.id
  group by d.id, d.name
  order by 6 desc, d.name;
end;
$$;

create or replace function public.set_my_org_department(p_slug text, p_department_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
begin
  v_org := public.org_for_member(p_slug);

  update public.org_members
  set department_id = p_department_id
  where org_id = v_org.id and user_id = auth.uid();
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin RPCs
-- ---------------------------------------------------------------------------

-- Engagement report: aggregates only, never individual rows.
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
      where l.season_year = v_season and l.logged_at >= now() - interval '7 days'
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

create or replace function public.add_org_department(p_slug text, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
  v_id uuid;
begin
  v_org := public.org_for_member(p_slug, true);

  insert into public.org_departments (org_id, name)
  values (v_org.id, btrim(p_name))
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.remove_org_department(p_slug text, p_department_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org public.organizations;
begin
  v_org := public.org_for_member(p_slug, true);

  delete from public.org_departments
  where id = p_department_id and org_id = v_org.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants: helpers are internal; RPCs are for signed-in users only.
-- ---------------------------------------------------------------------------

revoke all on function public.enforce_org_member_department() from public, anon, authenticated;
revoke all on function public.org_for_member(text, boolean) from public, anon, authenticated;
revoke all on function public.org_season(integer) from public, anon, authenticated;
revoke all on function public.org_role(uuid) from public, anon;
grant execute on function public.org_role(uuid) to authenticated;

revoke all on function public.claim_org_memberships() from public, anon;
revoke all on function public.get_org_overview(text, integer) from public, anon;
revoke all on function public.get_org_leaderboard(text, integer) from public, anon;
revoke all on function public.get_org_department_board(text, integer) from public, anon;
revoke all on function public.set_my_org_department(text, uuid) from public, anon;
revoke all on function public.get_org_engagement_report(text, integer) from public, anon;
revoke all on function public.add_org_department(text, text) from public, anon;
revoke all on function public.remove_org_department(text, uuid) from public, anon;

grant execute on function public.claim_org_memberships() to authenticated;
grant execute on function public.get_org_overview(text, integer) to authenticated;
grant execute on function public.get_org_leaderboard(text, integer) to authenticated;
grant execute on function public.get_org_department_board(text, integer) to authenticated;
grant execute on function public.set_my_org_department(text, uuid) to authenticated;
grant execute on function public.get_org_engagement_report(text, integer) to authenticated;
grant execute on function public.add_org_department(text, text) to authenticated;
grant execute on function public.remove_org_department(text, uuid) to authenticated;

commit;
