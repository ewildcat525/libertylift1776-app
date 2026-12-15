# Running a season

`public.challenge_seasons` is the source of truth for everything about a given
July: the goal, the caps, the logging window, the Final Push window and the
closing bell. The app reads it, the database enforces it, and any client — web
or native — gets it from the `current_season()` RPC.

## Deploying the season model

The database migration must land before the web commit that starts calling
`log_pushups()` and `clear_pushups_for_day()`. The migration preserves existing
reads through a compatibility `user_stats` view, but the new write RPCs do not
exist until the SQL has run.

1. Run `supabase db push --dry-run --linked` and inspect the plan.
2. If local and remote migration history differ, stop. Do not blindly mark
   migrations applied or reverted: first confirm which SQL is already present
   in the remote schema.
3. Apply `supabase/migrations/20260817120000_season_model.sql` to staging and
   run the verification queries below.
4. Apply the same migration to production, verify it, and only then deploy the
   web commit.

The migration has an explicit transaction so a failure rolls back the table
rename, trigger replacement and data backfills together.

```sql
-- Check the season configuration.
select year, status, goal, daily_cap, logging_opens_at, logging_closes_at
from public.challenge_seasons
order by year;

-- The compatibility RPC and both season choices resolve.
select public.current_season();

-- The 2026 backfill preserved the national total.
select
  (select coalesce(sum(count), 0)
   from public.pushup_logs
   where season_year = 2026) as log_total,
  (select coalesce(sum(total_pushups), 0)
   from public.season_user_stats
   where season_year = 2026) as stats_total;

-- Internal privileged helpers are not callable through the Data API roles.
select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as arguments,
  has_function_privilege('anon', p.oid, 'execute') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'execute') as authenticated_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'achievement_earned_at',
    'recalculate_user_stats',
    'reconcile_achievements',
    'refresh_season_stats'
  )
order by p.proname;
```

`log_total` and `stats_total` must match, both privilege columns must be
`false`. The scheduled 2027 opening is described below.

## The two questions

There are two different "current seasons" and mixing them up breaks the
offseason:

| Function | Answers | Today (August 2026) |
| --- | --- | --- |
| `season_for_logging()` | which season a rep written now belongs to | 2027 |
| `season_for_display()` | which season the boards show | 2026 |

Display stays on the finished season until the next one's `starts_on` arrives,
so the Hall of Honor, the leaderboards and the records keep standing all
offseason. `seasonForDisplay()` / `seasonForLogging()` in `src/lib/seasons.ts`
mirror these exactly.

## Opening 2027

Migration `20261214191527_preseason.sql` sets the season to `registration`.
The timestamp checks schedule both transitions. No manual status flip or reset
is needed.

| Eastern time | What changes |
| --- | --- |
| December 15, 2026 at midnight | New and returning users can register and save private practice sets. |
| July 1, 2027 at midnight | Practice becomes read-only. The official dashboard starts at zero and reads July logs. |
| August 1, 2027 at 6 am | Registration closes at the national closing bell. |

Both modes allow 5,000 reps per day in sets of up to 1,000.
The web dashboard and iPhone app call `preseason(2027, action, id, reps, day)`.
The optional day defaults to today in Eastern time. Practice dates run from
January 1 through today, ending June 30.
A signed-in user can read their own history, join after choosing a state,
save a set with a stable UUID, or remove a set during practice. Retry a save
with the same UUID. The separate `practice_sets` table has no public grants.
It never feeds the official log, badge, or leaderboard calculations. Keep
its rows after July. Deleting the account cascades through registrations.

The reminder list remains separate. A reminder subscription never enrolls
someone in a season. The existing July email cron does not send a January
registration announcement.

## Year-specific reads and writes

Use the annual views with an explicit season_year for results, including rank,
state, pledge and Final Push. The menu uses ?year=YYYY. Account settings,
chat and registration remain current. Historical links never grant write access.
The 2026 baseline is 219 registrations, 175 scoring accounts, 95 finishers and
357,879 state-credited reps. Four entrants logged another 4,041 without a state.
Keep raw and state-credited totals distinct.

Registration creates a private annual score row. Official stats refresh it
through grace. State updates affect open seasons only. Account removal
clears the identity on the score row so aggregate state totals remain intact.
The API exposes selected columns through season_reports. Keep that schema
outside the list of exposed Data API schemas.

Pledges are unique by user and year. The web form suggests the previous
rate. Only confirmation writes an annual pledge. The board and reminders
use the same year. The season guard also closes crew invites at the bell.

## Closing a season

```sql
update public.challenge_seasons set status = 'closed' where year = 2027;
```

Past `logging_closes_at` the window has already closed on its own; setting
`closed` makes it permanent and explicit. This is what keeps 2026 frozen — the
old hardcoded freeze trigger was replaced by the same check reading this row.

## Adding 2028

```sql
insert into public.challenge_seasons (
  year, name, starts_on, ends_on, status,
  goal, daily_cap, per_log_cap, time_zone,
  registration_opens_at, registration_closes_at,
  logging_opens_at, logging_closes_at,
  final_push_on, final_push_opens_at, final_push_deadline
) values (
  2028, 'Liberty Lift 1776 — 2028', date '2028-07-01', date '2028-07-31', 'interest',
  1776, 5000, 1000, 'America/New_York',
  timestamptz '2028-01-01 05:00:00+00', timestamptz '2028-08-01 10:00:00+00',
  timestamptz '2028-07-01 04:00:00+00', timestamptz '2028-08-02 10:00:00+00',
  date '2028-07-31', timestamptz '2028-07-31 04:00:00+00', timestamptz '2028-08-01 10:00:00+00'
);
```

After the prior freeze, publish the matching entry in `src/lib/seasons.ts`
and update the iPhone ChallengeCalendar, campaign copy, images and email
templates. Review the annual terms and set the row to registration before
January. The registration and logging timestamps enforce the actual opening.
Verify that the latest public board stays on 2027 until July 1, 2028 and that
both older editions remain selectable.

Logging windows must not overlap — a deferred constraint trigger enforces it,
because `season_for_log_date()` has to resolve exactly one season per rep.

## Milestones

`community_milestones` is per season now. 2027 opens with no milestone rows, so
the nationwide bells do not ring until you decide what they are and insert them
with `season_year = 2027`.

## Writing reps

Clients call `log_pushups(p_count, p_logged_on, p_notes, p_client_log_id)`
rather than inserting into `pushup_logs`. The RPC stamps the timestamp at noon
in the season's timezone, enforces the daily and per-entry caps, rejects a day
outside the season, and treats a repeated `p_client_log_id` as the same rep —
which is what makes an offline queue on the phone safe to replay.

`clear_pushups_for_day(p_day)` is the matching delete.

## Migration discipline

Production schema changes must start as a local migration:

```bash
supabase migration new describe_the_change
supabase db push --linked --dry-run
supabase db push --linked
```

Use the hosted SQL editor for read-only verification, not for applying DDL.
Before and after a deployment, `supabase migration list --linked` must show the
same timestamp in both the Local and Remote columns for every row. A final
`supabase db push --linked --dry-run` must report that the remote database is
up to date. This keeps fresh environments and Supabase branches reproducible
from the files committed here.
