alter table public.challenge_seasons alter column daily_cap set default 5000;

-- Match the official per-entry limit. A day can contain multiple sets.
alter table public.practice_sets
  drop constraint practice_sets_reps_check,
  add constraint practice_sets_reps_check check (reps between 1 and 1000);

-- Both loggers enforce the season's daily cap. Keep the 2026 archive closed.
update public.challenge_seasons set
  daily_cap = 5000
where year = 2027;
